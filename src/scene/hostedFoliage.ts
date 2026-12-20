import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { registerSafeGlbTexturePlugin } from './gltfTexturePlugin';
import { fetchAssetBufferSmart } from '../utils/offlineAssetCache';
import { FoliagePlacement, SquadFoliageLayout } from './squadFoliageLayout';

export const PALM_GLB_PRIMARY_URL =
  'https://raw.githubusercontent.com/ahmedAlidine/game-assets/main/palm_tree_realistic.glb';
export const PALM_GLB_FALLBACK_URL =
  'https://cdn.jsdelivr.net/gh/ahmedAlidine/game-assets@main/palm_tree_realistic.glb';

export const TREE_LOWPOLY_GLB_PRIMARY_URL =
  'https://raw.githubusercontent.com/ahmedAlidine/game-assets/main/tree_low_poly_lowpoly.glb';
export const TREE_LOWPOLY_GLB_FALLBACK_URL =
  'https://cdn.jsdelivr.net/gh/ahmedAlidine/game-assets@main/tree_low_poly_lowpoly.glb';

const PALM_LOCAL_PATH = './assets/models/palm_tree_realistic.glb';
const TREE_LOWPOLY_LOCAL_PATH = './assets/models/tree_low_poly_lowpoly.glb';

interface ExtractedSpeciesAsset {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
}

const PALM_TINTS = [
  new THREE.Color('#c8ccb4'),
  new THREE.Color('#bfc4aa'),
  new THREE.Color('#b6bc9f'),
  new THREE.Color('#cbc7b0'),
] as const;

const TREE_TINTS = [
  new THREE.Color('#c5c8ad'),
  new THREE.Color('#b8bd9f'),
  new THREE.Color('#adb395'),
  new THREE.Color('#c7c4ad'),
] as const;

const _dummy = new THREE.Object3D();

let cachedPalmAssetPromise: Promise<ExtractedSpeciesAsset | null> | null = null;
let cachedLowPolyTreesPromise: Promise<{
  tree1: ExtractedSpeciesAsset | null;
  tree2: ExtractedSpeciesAsset | null;
} | null> | null = null;

function parseGlbNoDraco(buffer: ArrayBuffer): Promise<THREE.Group | null> {
  return new Promise((resolve) => {
    try {
      const loader = registerSafeGlbTexturePlugin(new GLTFLoader());
      loader.parse(
        buffer,
        '',
        (gltf) => resolve(gltf?.scene ?? null),
        () => resolve(null)
      );
    } catch {
      resolve(null);
    }
  });
}

/**
 * Extracts a mesh's BufferGeometry in root-space, normalizes uniform scale so
 * total height == 1.0, grounds min.y == 0, and centers X/Z on the lower trunk
 * (bottom 15% of vertices) so asymmetrical palm crowns never drift off the trunk.
 */
function normalizeTreeGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry.clone();
  g.applyMatrix4(mesh.matrixWorld);
  g.computeBoundingBox();

  const box = g.boundingBox!;
  const height = Math.max(0.001, box.max.y - box.min.y);
  const trunkTopY = box.min.y + height * 0.15;

  const pos = g.getAttribute('position');
  let sumX = 0;
  let sumZ = 0;
  let trunkCount = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y <= trunkTopY) {
      sumX += pos.getX(i);
      sumZ += pos.getZ(i);
      trunkCount++;
    }
  }
  const centerX = trunkCount > 0 ? sumX / trunkCount : (box.min.x + box.max.x) * 0.5;
  const centerZ = trunkCount > 0 ? sumZ / trunkCount : (box.min.z + box.max.z) * 0.5;

  const invH = 1 / height;
  g.translate(-centerX, -box.min.y, -centerZ);
  g.scale(invH, invH, invH);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  return g;
}

function buildMatteFoliageMaterial(
  srcMat: THREE.Material | undefined,
  opts: {
    cacheKey: string;
    alphaTest: number;
    roughness: number;
    envMapIntensity?: number;
    dustLift?: number;
    swayAmp: number;
    swayStartY: number;
    windUniforms: {
      uFoliageTime: { value: number };
      uFoliageWind: { value: number };
    };
  }
): THREE.MeshStandardMaterial {
  const srcStd = srcMat as THREE.MeshStandardMaterial | undefined;
  const map = srcStd?.map ?? null;
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
  }

  const mat = new THREE.MeshStandardMaterial({
    map,
    color: new THREE.Color(0xffffff),
    roughness: opts.roughness,
    metalness: 0.0,
    opacity: 1.0,
    transparent: false,
    alphaTest: opts.alphaTest,
    depthWrite: true,
    side: THREE.DoubleSide,
    envMapIntensity: opts.envMapIntensity ?? 0.48,
    emissive: new THREE.Color('#2b2c1d'),
    emissiveIntensity: opts.dustLift ?? 0.0,
  });

  mat.customProgramCacheKey = () => opts.cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFoliageTime = opts.windUniforms.uFoliageTime;
    shader.uniforms.uFoliageWind = opts.windUniforms.uFoliageWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uFoliageTime;
uniform float uFoliageWind;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float fSway = smoothstep(${opts.swayStartY.toFixed(2)}, 0.96, position.y);
float fPhase = uFoliageTime * 1.35 + position.x * 2.2 + position.z * 1.9;
#ifdef USE_INSTANCING
  fPhase += instanceMatrix[3][0] * 0.14 + instanceMatrix[3][2] * 0.11;
#endif
transformed.x += sin(fPhase) * ${opts.swayAmp.toFixed(4)} * uFoliageWind * fSway;
transformed.z += cos(fPhase * 0.81) * ${(opts.swayAmp * 0.65).toFixed(4)} * uFoliageWind * fSway;`
      );
  };

  return mat;
}

function getSharedPalmAsset(): Promise<ExtractedSpeciesAsset | null> {
  if (!cachedPalmAssetPromise) {
    cachedPalmAssetPromise = (async () => {
      if (typeof window === 'undefined') return null;
      const buffer = await fetchAssetBufferSmart(
        PALM_LOCAL_PATH,
        PALM_GLB_PRIMARY_URL,
        {
          fallbackUrls: [PALM_GLB_FALLBACK_URL],
          kind: 'glb',
          mimeType: 'model/gltf-binary',
          timeoutMs: 22000,
        }
      );
      if (!buffer) return null;
      const root = await parseGlbNoDraco(buffer);
      if (!root) return null;

      let targetMesh: THREE.Mesh | null = null;
      root.traverse((obj) => {
        if (!targetMesh && (obj as THREE.Mesh).isMesh) {
          targetMesh = obj as THREE.Mesh;
        }
      });
      if (!targetMesh) return null;

      const mesh = targetMesh as THREE.Mesh;
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const geometry = normalizeTreeGeometry(mesh);
      const map = (srcMat as THREE.MeshStandardMaterial | undefined)?.map ?? null;
      const tempMat = new THREE.MeshStandardMaterial({ map });
      return { geometry, material: tempMat };
    })();
  }
  return cachedPalmAssetPromise;
}

function getSharedLowPolyTreeAssets(): Promise<{
  tree1: ExtractedSpeciesAsset | null;
  tree2: ExtractedSpeciesAsset | null;
} | null> {
  if (!cachedLowPolyTreesPromise) {
    cachedLowPolyTreesPromise = (async () => {
      if (typeof window === 'undefined') return null;
      const buffer = await fetchAssetBufferSmart(
        TREE_LOWPOLY_LOCAL_PATH,
        TREE_LOWPOLY_GLB_PRIMARY_URL,
        {
          fallbackUrls: [TREE_LOWPOLY_GLB_FALLBACK_URL],
          kind: 'glb',
          mimeType: 'model/gltf-binary',
          timeoutMs: 22000,
        }
      );
      if (!buffer) return null;
      const root = await parseGlbNoDraco(buffer);
      if (!root) return null;

      const meshes: THREE.Mesh[] = [];
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          meshes.push(obj as THREE.Mesh);
        }
      });
      if (meshes.length === 0) return null;

      const m1 = meshes.find((m) => /tree\s*1/i.test(m.name)) ?? meshes[0];
      const m2 =
        meshes.find((m) => m !== m1 && /tree\s*2/i.test(m.name)) ??
        meshes.find((m) => m !== m1) ??
        null;

      const wrap = (m: THREE.Mesh | null): ExtractedSpeciesAsset | null => {
        if (!m) return null;
        const srcMat = Array.isArray(m.material) ? m.material[0] : m.material;
        const map = (srcMat as THREE.MeshStandardMaterial | undefined)?.map ?? null;
        return {
          geometry: normalizeTreeGeometry(m),
          material: new THREE.MeshStandardMaterial({ map }),
        };
      };

      return { tree1: wrap(m1), tree2: wrap(m2) };
    })();
  }
  return cachedLowPolyTreesPromise;
}

function buildInstancedLayer(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
  list: readonly FoliagePlacement[],
  tints: readonly THREE.Color[]
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geometry, material, list.length);
  inst.name = name;
  // User explicitly requested ONLY the soldier casts shadows across the scene
  inst.castShadow = false;
  inst.receiveShadow = false;

  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    // Sink slightly into terrain so sloped dune edges never expose floating roots
    _dummy.position.set(p.x, p.y - 0.22, p.z);
    _dummy.rotation.set(p.leanX, p.yaw, p.leanZ);
    _dummy.scale.setScalar(p.heightM);
    _dummy.updateMatrix();
    inst.setMatrixAt(i, _dummy.matrix);
    inst.setColorAt(i, tints[p.tintIndex % tints.length]);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  return inst;
}

export interface HostedFoliageSystem {
  root: THREE.Group;
  update: (elapsed: number, windStrength: number) => void;
  dispose: () => void;
}

export function createHostedFoliageSystem(
  layout: SquadFoliageLayout,
  callbacks?: { onPalmsLoaded?: () => void }
): HostedFoliageSystem {
  const root = new THREE.Group();
  root.name = 'HostedSquadFoliage';

  const windUniforms = {
    uFoliageTime: { value: 0 },
    uFoliageWind: { value: 0.55 },
  };

  const ownedMaterials: THREE.Material[] = [];
  const ownedInstanced: THREE.InstancedMesh[] = [];
  let disposed = false;

  // Load hosted realistic palm GLB -> 1 InstancedMesh draw call
  if (layout.palms.length > 0) {
    getSharedPalmAsset()
      .then((asset) => {
        if (disposed || !asset) return;
        const palmMat = buildMatteFoliageMaterial(asset.material, {
          cacheKey: 'hosted-squad-palm-sway-v1',
          alphaTest: 0.48,
          roughness: 0.88,
          swayAmp: 0.022,
          swayStartY: 0.58,
          windUniforms,
        });
        ownedMaterials.push(palmMat);
        const inst = buildInstancedLayer(
          'HostedPalmInstanced',
          asset.geometry,
          palmMat,
          layout.palms,
          PALM_TINTS
        );
        ownedInstanced.push(inst);
        root.add(inst);
        callbacks?.onPalmsLoaded?.();
      })
      .catch(() => {
        // Keep procedural fallback palms visible on network failure
      });
  }

  // Load hosted low-poly trees GLB -> 2 InstancedMesh draw calls (Tree 1 + Tree 2)
  if (layout.tree1.length > 0 || layout.tree2.length > 0) {
    getSharedLowPolyTreeAssets()
      .then((assets) => {
        if (disposed || !assets) return;
        if (assets.tree1 && layout.tree1.length > 0) {
          const mat1 = buildMatteFoliageMaterial(assets.tree1.material, {
            cacheKey: 'hosted-squad-tree-sway-v2',
            alphaTest: 0.45,
            roughness: 0.91,
            envMapIntensity: 0.72,
            dustLift: 0.36,
            swayAmp: 0.014,
            swayStartY: 0.35,
            windUniforms,
          });
          ownedMaterials.push(mat1);
          const inst1 = buildInstancedLayer(
            'HostedTree1Instanced',
            assets.tree1.geometry,
            mat1,
            layout.tree1,
            TREE_TINTS
          );
          ownedInstanced.push(inst1);
          root.add(inst1);
        }
        if (assets.tree2 && layout.tree2.length > 0) {
          const mat2 = buildMatteFoliageMaterial(assets.tree2.material, {
            cacheKey: 'hosted-squad-tree-sway-v2',
            alphaTest: 0.45,
            roughness: 0.91,
            envMapIntensity: 0.72,
            dustLift: 0.36,
            swayAmp: 0.014,
            swayStartY: 0.35,
            windUniforms,
          });
          ownedMaterials.push(mat2);
          const inst2 = buildInstancedLayer(
            'HostedTree2Instanced',
            assets.tree2.geometry,
            mat2,
            layout.tree2,
            TREE_TINTS
          );
          ownedInstanced.push(inst2);
          root.add(inst2);
        }
      })
      .catch(() => {
        // Non-fatal; trees stay absent if offline on first load
      });
  }

  const update = (elapsed: number, windStrength: number) => {
    windUniforms.uFoliageTime.value = elapsed;
    windUniforms.uFoliageWind.value = 0.5 + Math.max(0, windStrength) * 0.85;
  };

  const dispose = () => {
    disposed = true;
    for (const inst of ownedInstanced) {
      root.remove(inst);
      inst.dispose();
    }
    for (const mat of ownedMaterials) {
      mat.dispose();
    }
    ownedInstanced.length = 0;
    ownedMaterials.length = 0;
  };

  return { root, update, dispose };
}
