import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { registerSafeGlbTexturePlugin } from './gltfTexturePlugin';

import {
  fetchAssetBlobUrlSmart,
  fetchAssetBufferSmart,
} from '../utils/offlineAssetCache';

export const ABRAMS_GLB_PRIMARY_URL =
  'https://raw.githubusercontent.com/ahmedAlidine/game-assets/main/low_poly_m1_abrams.glb';
export const ABRAMS_GLB_FALLBACK_URL =
  'https://cdn.jsdelivr.net/gh/ahmedAlidine/game-assets@main/low_poly_m1_abrams.glb';

export const HUMVEE_GLB_PRIMARY_URL =
  'https://raw.githubusercontent.com/ahmedAlidine/game-assets/main/low_poly_humvee_vehicle.glb';
export const HUMVEE_GLB_FALLBACK_URL =
  'https://cdn.jsdelivr.net/gh/ahmedAlidine/game-assets@main/low_poly_humvee_vehicle.glb';

const ABRAMS_LOCAL_PATH = './assets/models/low_poly_m1_abrams.glb';
const HUMVEE_LOCAL_PATH = './assets/models/low_poly_humvee_vehicle.glb';

const PRIMARY_DRACO_DECODER_PATH =
  'https://www.gstatic.com/draco/versioned/decoders/1.5.6/';
const FALLBACK_DRACO_DECODER_PATH =
  'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/libs/draco/gltf/';

export const ABRAMS_TARGET_WIDTH_M = 3.66;
export const ABRAMS_TARGET_LENGTH_M = 8.5;

export const HUMVEE_TARGET_WIDTH_M = 2.2;
export const HUMVEE_TARGET_LENGTH_M = 4.8;

export interface AbramsGlbParts {
  tracksGroup: THREE.Group;
  hullGroup: THREE.Group;
  turretGroup: THREE.Group;
  barrelGroup: THREE.Group;
  turretPivotPos: THREE.Vector3;
  barrelOffsetFromTurret: THREE.Vector3;
  muzzleLocalPos: THREE.Vector3;
  gunnerSightOffsetFromTurret: THREE.Vector3;
  gunnerCamLocalFromBarrel: THREE.Vector3;
  dispose: () => void;
}

export interface HumveeGlbParts {
  suspensionGroup: THREE.Group;
  bodyGroup: THREE.Group;
  frontSteerPivots: [THREE.Group, THREE.Group];
  wheelSpinGroups: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
  wheelRadius: number;
  roofMountY: number;
  dispose: () => void;
}

let offlineDracoLoaderPromise: Promise<DRACOLoader | null> | null = null;
let primaryDracoLoader: DRACOLoader | null = null;
let fallbackDracoLoader: DRACOLoader | null = null;
let cachedAbramsTemplate: THREE.Group | null = null;
let cachedAbramsPromise: Promise<THREE.Group | null> | null = null;
let cachedHumveeTemplate: THREE.Group | null = null;
let cachedHumveePromise: Promise<THREE.Group | null> | null = null;

function safePreloadDraco(draco: DRACOLoader): void {
  draco.preload();
  const pending = (draco as unknown as { decoderPending?: Promise<unknown> }).decoderPending;
  if (pending && typeof pending.catch === 'function') {
    pending.catch(() => undefined);
  }
}

async function getOfflineCachedDracoLoader(): Promise<DRACOLoader | null> {
  if (!offlineDracoLoaderPromise) {
    offlineDracoLoaderPromise = (async () => {
      try {
        const [jsBlobUrl, wasmBlobUrl] = await Promise.all([
          fetchAssetBlobUrlSmart(
            './assets/draco/draco_wasm_wrapper.js',
            `${PRIMARY_DRACO_DECODER_PATH}draco_wasm_wrapper.js`,
            {
              fallbackUrls: [
                `${FALLBACK_DRACO_DECODER_PATH}draco_wasm_wrapper.js`,
              ],
              kind: 'script',
              mimeType: 'application/javascript',
            }
          ),
          fetchAssetBlobUrlSmart(
            './assets/draco/draco_decoder.wasm',
            `${PRIMARY_DRACO_DECODER_PATH}draco_decoder.wasm`,
            {
              fallbackUrls: [`${FALLBACK_DRACO_DECODER_PATH}draco_decoder.wasm`],
              kind: 'wasm',
              mimeType: 'application/wasm',
            }
          ),
        ]);
        if (!jsBlobUrl || !wasmBlobUrl) return null;
        const draco = new DRACOLoader();
        draco.setDecoderPath({ js: jsBlobUrl, wasm: wasmBlobUrl } as unknown as string);
        safePreloadDraco(draco);
        return draco;
      } catch {
        return null;
      }
    })();
  }
  return offlineDracoLoaderPromise;
}

function createConfiguredGltfLoader(
  useFallbackDraco = false,
  explicitDraco?: DRACOLoader | null
): GLTFLoader {
  let draco: DRACOLoader;
  if (explicitDraco) {
    draco = explicitDraco;
  } else if (useFallbackDraco) {
    if (!fallbackDracoLoader) {
      fallbackDracoLoader = new DRACOLoader();
      fallbackDracoLoader.setDecoderPath(FALLBACK_DRACO_DECODER_PATH);
      safePreloadDraco(fallbackDracoLoader);
    }
    draco = fallbackDracoLoader;
  } else {
    if (!primaryDracoLoader) {
      primaryDracoLoader = new DRACOLoader();
      primaryDracoLoader.setDecoderPath(PRIMARY_DRACO_DECODER_PATH);
      safePreloadDraco(primaryDracoLoader);
    }
    draco = primaryDracoLoader;
  }
  const loader = registerSafeGlbTexturePlugin(new GLTFLoader());
  loader.setDRACOLoader(draco);
  return loader;
}

function parseBufferWithLoader(
  loader: GLTFLoader,
  buffer: ArrayBuffer
): Promise<THREE.Group | null> {
  return new Promise<THREE.Group | null>((resolve) => {
    try {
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

async function parseGlbBufferWithDracoFallback(
  buffer: ArrayBuffer
): Promise<THREE.Group | null> {
  const offlineDraco = await getOfflineCachedDracoLoader();
  if (offlineDraco) {
    const offlineScene = await parseBufferWithLoader(
      createConfiguredGltfLoader(false, offlineDraco),
      buffer
    );
    if (offlineScene) return offlineScene;
  }

  const primaryScene = await parseBufferWithLoader(
    createConfiguredGltfLoader(false),
    buffer
  );
  if (primaryScene) return primaryScene;

  console.warn('[VehicleGLB] Primary Draco parse failed, retrying fallback decoder...');
  return await parseBufferWithLoader(createConfiguredGltfLoader(true), buffer);
}

async function fetchGlbBufferWithCache(
  localPath: string,
  primaryUrl: string,
  fallbackUrl: string
): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined') return null;
  return await fetchAssetBufferSmart(localPath, primaryUrl, {
    fallbackUrls: [fallbackUrl],
    kind: 'glb',
    mimeType: 'model/gltf-binary',
    timeoutMs: 22000,
  });
}

function resetMaterialVisibility(mat: THREE.Material): void {
  mat.side = THREE.DoubleSide;
  mat.transparent = false;
  mat.opacity = 1.0;
  mat.alphaTest = 0;
  mat.depthWrite = true;
  mat.depthTest = true;
  if ('envMapIntensity' in mat && typeof mat.envMapIntensity === 'number') {
    (mat as THREE.MeshStandardMaterial).envMapIntensity = 0.95;
  }
  mat.needsUpdate = true;
}

function cloneMaterialsForInstance(rootObj: THREE.Object3D): THREE.Material[] {
  const clonedMats: THREE.Material[] = [];
  const matCache = new Map<THREE.Material, THREE.Material>();

  rootObj.traverse((child) => {
    child.visible = true;
    child.frustumCulled = false;
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const cloneOne = (src: THREE.Material): THREE.Material => {
      let existing = matCache.get(src);
      if (!existing) {
        existing = src.clone();
        resetMaterialVisibility(existing);
        matCache.set(src, existing);
        clonedMats.push(existing);
      }
      return existing;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(cloneOne);
    } else if (mesh.material) {
      mesh.material = cloneOne(mesh.material);
    }
  });

  return clonedMats;
}

export function computeBox3AutoScale(
  rawSize: THREE.Vector3,
  targetWidthX: number,
  targetLengthZ: number
): THREE.Vector3 {
  const safeZ = Math.max(0.01, rawSize.z);
  const s = targetLengthZ / safeZ;
  void targetWidthX;
  return new THREE.Vector3(s, s, s);
}

/**
 * Normalizes a raw GLTF scene via THREE.Box3 so that:
 * - length = targetLengthZ (along Z) with uniform scale preserving wheels & turret ring
 * - ground contact min.y = 0 (y = -box.min.y)
 * - horizontally centered at (0, 0)
 * - rotated by yawOffsetRad so forward points strictly toward -Z
 */
export function normalizeVehicleGlbScene(
  rawScene: THREE.Object3D,
  targetWidthX: number,
  targetLengthZ: number,
  yawOffsetRad = 0
): THREE.Group {
  rawScene.traverse((child) => {
    child.visible = true;
    child.frustumCulled = false;
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m) resetMaterialVisibility(m);
      }
    }
  });

  const normalized = new THREE.Group();
  const scaleWrapper = new THREE.Group();
  const orientWrapper = new THREE.Group();
  orientWrapper.rotation.y = yawOffsetRad;
  orientWrapper.add(rawScene);
  scaleWrapper.add(orientWrapper);
  normalized.add(scaleWrapper);

  normalized.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(scaleWrapper);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const scaleVec = computeBox3AutoScale(rawSize, targetWidthX, targetLengthZ);
  scaleWrapper.scale.copy(scaleVec);

  normalized.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(scaleWrapper);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());

  scaleWrapper.position.set(
    -scaledCenter.x,
    -scaledBox.min.y,
    -scaledCenter.z
  );
  normalized.updateMatrixWorld(true);
  return normalized;
}

/**
 * Separates a normalized M1 Abrams GLB hierarchy into independent, pivot-accurate groups:
 * - tracksGroup (`bone5_40`): grounded lower tracks & suspension
 * - hullGroup (`Bdy_211` minus `Turret_183`): upper armored hull
 * - turretGroup (`Turret_183` minus `Barrel_68`): 360-degree rotating turret around exact turret ring
 * - barrelGroup (`Barrel_68`): elevating & recoiling 120mm cannon around exact mantlet pivot
 */
export function extractAbramsPartsFromNormalizedScene(
  clonedRoot: THREE.Group
): AbramsGlbParts {
  const disposedMaterials = cloneMaterialsForInstance(clonedRoot);
  clonedRoot.updateMatrixWorld(true);

  const tracksGroup = new THREE.Group();
  tracksGroup.name = 'AbramsTracksGroup';
  const hullGroup = new THREE.Group();
  hullGroup.name = 'AbramsHullGroup';
  const turretGroup = new THREE.Group();
  turretGroup.name = 'AbramsTurretGroup';
  const barrelGroup = new THREE.Group();
  barrelGroup.name = 'AbramsBarrelGroup';

  const boneTracks = clonedRoot.getObjectByName('bone5_40');
  const bodyNode = clonedRoot.getObjectByName('Bdy_211');
  const turretNode = clonedRoot.getObjectByName('Turret_183');
  const barrelNode = clonedRoot.getObjectByName('Barrel_68');

  const turretPivotPos = new THREE.Vector3(0, 1.32, 0.25);
  const barrelWorldPos = new THREE.Vector3(0, 1.32, -2.0);

  if (turretNode) {
    turretNode.getWorldPosition(turretPivotPos);
  }
  if (barrelNode) {
    barrelNode.getWorldPosition(barrelWorldPos);
  }

  // Extract Barrel first while all ancestor world matrices are intact
  if (barrelNode) {
    barrelGroup.position.copy(barrelWorldPos);
    barrelGroup.updateMatrixWorld(true);
    barrelGroup.attach(barrelNode);
    barrelGroup.position.set(0, 0, 0);
    barrelGroup.updateMatrixWorld(true);
  }

  // Extract Turret second around exact turret ring pivot
  if (turretNode) {
    turretGroup.position.copy(turretPivotPos);
    turretGroup.updateMatrixWorld(true);
    turretGroup.attach(turretNode);
    turretGroup.position.set(0, 0, 0);
    turretGroup.updateMatrixWorld(true);
  }

  // Extract Tracks & Lower Suspension
  tracksGroup.updateMatrixWorld(true);
  if (boneTracks) {
    tracksGroup.attach(boneTracks);
  }

  // Extract Upper Hull (minus turret which was already reparented)
  hullGroup.updateMatrixWorld(true);
  if (bodyNode) {
    hullGroup.attach(bodyNode);
  }

  // Attach any remaining meshes under clonedRoot so nothing is dropped
  const remainingMeshes: THREE.Object3D[] = [];
  clonedRoot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      remainingMeshes.push(obj);
    }
  });
  for (const rem of remainingMeshes) {
    hullGroup.attach(rem);
  }

  // Compute exact muzzle local position at front tip of Barrel_68
  barrelGroup.updateMatrixWorld(true);
  const barrelBox = new THREE.Box3().setFromObject(barrelGroup);
  const barrelCenter = barrelBox.isEmpty()
    ? new THREE.Vector3(0, 0, -2)
    : barrelBox.getCenter(new THREE.Vector3());
  const muzzleLocalPos = new THREE.Vector3(
    barrelCenter.x,
    barrelCenter.y,
    barrelBox.isEmpty() ? -3.6 : barrelBox.min.z - 0.14
  );

  const barrelOffsetFromTurret = barrelWorldPos.clone().sub(turretPivotPos);

  // Gunner Primary Sight optic offset inside turret + barrel-relative gunner camera mount
  turretGroup.updateMatrixWorld(true);
  const turretBox = new THREE.Box3().setFromObject(turretGroup);
  const gunnerSightOffsetFromTurret = new THREE.Vector3(
    0.58,
    turretBox.isEmpty() ? 0.56 : Math.max(0.42, turretBox.max.y * 0.72),
    turretBox.isEmpty() ? -1.4 : turretBox.min.z * 0.52
  );
  const gunnerCamLocalFromBarrel = new THREE.Vector3(
    barrelCenter.x,
    barrelCenter.y + 0.36,
    barrelBox.isEmpty() ? -0.2 : Math.min(0.16, barrelBox.max.z - 0.12)
  );

  return {
    tracksGroup,
    hullGroup,
    turretGroup,
    barrelGroup,
    turretPivotPos,
    barrelOffsetFromTurret,
    muzzleLocalPos,
    gunnerSightOffsetFromTurret,
    gunnerCamLocalFromBarrel,
    dispose: () => {
      disposedMaterials.forEach((m) => m.dispose());
    },
  };
}

/**
 * Separates a normalized Humvee GLB hierarchy into suspension/steerable wheels + tiltable body.
 * Each wheel mesh has baked coordinates around (0,0,0), so we wrap every wheel in a hub-centered
 * steer/spin pivot computed from its Box3 center.
 */
export function extractHumveePartsFromNormalizedScene(
  clonedRoot: THREE.Group
): HumveeGlbParts {
  const disposedMaterials = cloneMaterialsForInstance(clonedRoot);
  clonedRoot.updateMatrixWorld(true);

  const suspensionGroup = new THREE.Group();
  suspensionGroup.name = 'HumveeSuspensionGroup';
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'HumveeBodyGroup';

  const makeWheelHubPivots = (nodeName: string): {
    steerPivot: THREE.Group;
    spinGroup: THREE.Group;
    radius: number;
  } => {
    const steerPivot = new THREE.Group();
    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const wheelNode = clonedRoot.getObjectByName(nodeName);
    if (!wheelNode) {
      return { steerPivot, spinGroup, radius: 0.45 };
    }

    const wBox = new THREE.Box3().setFromObject(wheelNode);
    const wCenter = wBox.getCenter(new THREE.Vector3());
    const radius = Math.max(0.28, (wBox.max.y - wBox.min.y) * 0.5);

    steerPivot.position.copy(wCenter);
    steerPivot.updateMatrixWorld(true);
    spinGroup.attach(wheelNode);

    return { steerPivot, spinGroup, radius };
  };

  const fl = makeWheelHubPivots('FL_Wheel');
  const fr = makeWheelHubPivots('FR_Wheel');
  const bl = makeWheelHubPivots('BL_Wheel');
  const br = makeWheelHubPivots('BR_Wheel');

  suspensionGroup.add(fl.steerPivot, fr.steerPivot, bl.steerPivot, br.steerPivot);

  const frontSuspMesh = clonedRoot.getObjectByName('F_Suspension_Vehicle_Material_0');
  const rearSuspMesh = clonedRoot.getObjectByName('B_Suspension_Vehicle_Material_0');
  suspensionGroup.updateMatrixWorld(true);
  if (frontSuspMesh) suspensionGroup.attach(frontSuspMesh);
  if (rearSuspMesh) suspensionGroup.attach(rearSuspMesh);

  const bodyMesh = clonedRoot.getObjectByName('Body_Vehicle_Material_0');
  bodyGroup.updateMatrixWorld(true);
  if (bodyMesh) {
    bodyGroup.attach(bodyMesh);
  }

  // Attach any remaining stray meshes to bodyGroup
  const remainingMeshes: THREE.Object3D[] = [];
  clonedRoot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      remainingMeshes.push(obj);
    }
  });
  for (const rem of remainingMeshes) {
    bodyGroup.attach(rem);
  }

  const avgWheelRadius = (fl.radius + fr.radius + bl.radius + br.radius) * 0.25;

  return {
    suspensionGroup,
    bodyGroup,
    frontSteerPivots: [fl.steerPivot, fr.steerPivot],
    wheelSpinGroups: [fl.spinGroup, fr.spinGroup, bl.spinGroup, br.spinGroup],
    wheelRadius: avgWheelRadius,
    roofMountY: 1.84,
    dispose: () => {
      disposedMaterials.forEach((m) => m.dispose());
    },
  };
}

function getSharedAbramsTemplate(): Promise<THREE.Group | null> {
  if (!cachedAbramsPromise) {
    cachedAbramsPromise = (async () => {
      const buffer = await fetchGlbBufferWithCache(
        ABRAMS_LOCAL_PATH,
        ABRAMS_GLB_PRIMARY_URL,
        ABRAMS_GLB_FALLBACK_URL
      );
      if (!buffer) return null;
      const rawScene = await parseGlbBufferWithDracoFallback(buffer);
      if (!rawScene) return null;
      try {
        const normalized = normalizeVehicleGlbScene(
          rawScene,
          ABRAMS_TARGET_WIDTH_M,
          ABRAMS_TARGET_LENGTH_M,
          0
        );
        cachedAbramsTemplate = normalized;
        return normalized;
      } catch (err) {
        console.warn('[VehicleGLB] Abrams normalization failed:', err);
        return null;
      }
    })();
  }
  return cachedAbramsPromise;
}

function getSharedHumveeTemplate(): Promise<THREE.Group | null> {
  if (!cachedHumveePromise) {
    cachedHumveePromise = (async () => {
      const buffer = await fetchGlbBufferWithCache(
        HUMVEE_LOCAL_PATH,
        HUMVEE_GLB_PRIMARY_URL,
        HUMVEE_GLB_FALLBACK_URL
      );
      if (!buffer) return null;
      const rawScene = await parseGlbBufferWithDracoFallback(buffer);
      if (!rawScene) return null;
      try {
        // Raw Humvee faces +Z; rotate PI so forward points toward -Z
        const normalized = normalizeVehicleGlbScene(
          rawScene,
          HUMVEE_TARGET_WIDTH_M,
          HUMVEE_TARGET_LENGTH_M,
          Math.PI
        );
        cachedHumveeTemplate = normalized;
        return normalized;
      } catch (err) {
        console.warn('[VehicleGLB] Humvee normalization failed:', err);
        return null;
      }
    })();
  }
  return cachedHumveePromise;
}

export function preloadVehicleGlbTemplates(): Promise<{
  abrams: boolean;
  humvee: boolean;
}> {
  return Promise.all([
    getSharedAbramsTemplate().then((t) => Boolean(t)),
    getSharedHumveeTemplate().then((t) => Boolean(t)),
  ]).then(([abrams, humvee]) => ({ abrams, humvee }));
}

export function isAbramsGlbReady(): boolean {
  return Boolean(cachedAbramsTemplate);
}

export function isHumveeGlbReady(): boolean {
  return Boolean(cachedHumveeTemplate);
}

export function whenAbramsGlbReady(): Promise<boolean> {
  return getSharedAbramsTemplate().then((t) => Boolean(t));
}

export function whenHumveeGlbReady(): Promise<boolean> {
  return getSharedHumveeTemplate().then((t) => Boolean(t));
}

export function cloneAbramsGlbParts(): AbramsGlbParts | null {
  if (!cachedAbramsTemplate) return null;
  const cloned = cachedAbramsTemplate.clone(true);
  return extractAbramsPartsFromNormalizedScene(cloned);
}

export function cloneHumveeGlbParts(): HumveeGlbParts | null {
  if (!cachedHumveeTemplate) return null;
  const cloned = cachedHumveeTemplate.clone(true);
  return extractHumveePartsFromNormalizedScene(cloned);
}
