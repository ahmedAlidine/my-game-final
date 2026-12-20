import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RUNWAY_CENTER_X, RUNWAY_CENTER_Z } from './terrain';
import { CitySectorTarget, buildDestroyedCity } from './destroyedCity';
import { createModernAirfield } from './modernAirfield';
import { ProceduralTextureSet } from './textures';
import {
  BoxCollider2D,
  CircleCollider2D,
  SolidBox3D,
  buildHescoMainGateAssembly,
  buildWatchtower,
  createCampAssetPalette,
  registerBoxOBB,
} from './campAssets';
import { P40AircraftInstance, createP40Aircraft } from './p40Aircraft';
import { GroundVehicleInstance, createReconJeep } from './reconJeep';
import { HeavyVehicleKind, createHeavyVehicle } from './heavyVehicles';
import { DroneLauncherInstance, createDroneLauncher } from './droneLauncher';
import { Ac130TerminalInstance, createAc130Terminal } from './ac130Gunship';
import { WalkableSurfaceRecord, WorldSpatialGrid } from './spatialGrid';
import { BlackHawkHandle, createBlackHawkHelicopter } from './blackHawkHelicopter';
import { buildReferenceAirbaseFortifications } from './referenceAirbase';

export interface CollisionSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  thickness: number;
}

export interface ParkedTrackSeedSpec {
  cx: number;
  cz: number;
  rotY: number;
  halfTrack: number;
  wheelWidth: number;
  trailLength: number;
}

export interface CampEnvironmentBuild {
  root: THREE.Group;
  colliders: CollisionSegment[];
  boxColliders: BoxCollider2D[];
  circleColliders: CircleCollider2D[];
  bulletBoxes: SolidBox3D[];
  cameraBoxes: SolidBox3D[];
  walkables: WalkableSurfaceRecord[];
  spatialGrid: WorldSpatialGrid<BoxCollider2D, CircleCollider2D, CollisionSegment, SolidBox3D>;
  aircrafts: P40AircraftInstance[];
  ac130Terminal: Ac130TerminalInstance;
  groundVehicles: GroundVehicleInstance[];
  droneLauncher: DroneLauncherInstance;
  parkedTrackSpecs: ParkedTrackSeedSpec[];
  shootableTargets: THREE.Object3D[];
  citySectorTargets: CitySectorTarget[];
  fenceBlockers: THREE.Object3D[];
  update: (
    elapsed: number,
    playerX: number,
    playerZ: number,
    playerSpeed: number,
    nightFactor?: number,
    delta?: number,
    cameraX?: number,
    cameraZ?: number
  ) => { windStrength: number };
  dispose: () => void;
}

function enableObjectShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const m = child as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const isTransparent = mats.some((item) => !item || item.transparent);
    m.castShadow = false;
    m.receiveShadow = false;
  });
}

function prepareGeometryForMerge(
  srcGeo: THREE.BufferGeometry,
  worldMatrix: THREE.Matrix4
): THREE.BufferGeometry {
  const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  g.applyMatrix4(worldMatrix);
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  const posAttr = g.getAttribute('position');
  if (!g.getAttribute('uv') && posAttr) {
    g.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2)
    );
  }
  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      g.deleteAttribute(attrName);
    }
  }
  return g;
}

export function buildCampFenceEnvironment(
  textures: ProceduralTextureSet
): CampEnvironmentBuild {
  const root = new THREE.Group();
  const staticCampGroup = new THREE.Group();
  const colliders: CollisionSegment[] = [];
  const boxColliders: BoxCollider2D[] = [];
  const circleColliders: CircleCollider2D[] = [];
  const bulletBoxes: SolidBox3D[] = [];
  const cameraBoxes: SolidBox3D[] = [];
  const walkables: WalkableSurfaceRecord[] = [];
  const fenceBlockers: THREE.Object3D[] = [];

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const staticTempGeos: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];
  const texturesToDispose: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometriesToDispose.push(g);
    return g;
  };
  const trackStaticGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    staticTempGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texturesToDispose.push(t);
    return t;
  };

  const palette = createCampAssetPalette(trackStaticGeo, trackMat, trackTex, textures);

  const occupiedRects: Array<{
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  }> = [];

  const reserveFootprint = (
    cx: number,
    cz: number,
    halfW: number,
    halfD: number,
    margin = 0.8
  ): boolean => {
    const minX = cx - halfW - margin;
    const maxX = cx + halfW + margin;
    const minZ = cz - halfD - margin;
    const maxZ = cz + halfD + margin;
    for (const r of occupiedRects) {
      if (minX < r.maxX && maxX > r.minX && minZ < r.maxZ && maxZ > r.minZ) {
        return false;
      }
    }
    occupiedRects.push({ minX, maxX, minZ, maxZ });
    return true;
  };

  // ---------------------------------------------------------------------------
  // 1. Southern Blue Airfield & Mirrored Northern Red Airfield (180-deg rotated)
  // ---------------------------------------------------------------------------
  const modernAirfield = createModernAirfield(textures.anisotropy);
  root.add(modernAirfield.group);
  reserveFootprint(RUNWAY_CENTER_X, RUNWAY_CENTER_Z, 10.0, 72.0, 1.5);

  const modernAirfieldNorth = createModernAirfield(textures.anisotropy);
  modernAirfieldNorth.group.rotation.y = Math.PI;
  root.add(modernAirfieldNorth.group);
  reserveFootprint(-RUNWAY_CENTER_X, -RUNWAY_CENTER_Z, 10.0, 72.0, 1.5);

  // ---------------------------------------------------------------------------
  // 1b. Reference Airbase Fortifications (T-Walls + razor wire, HESCO bastions,
  //     camo sandbag MG bunker, comms lattice tower + 6 microwave & 3 sat dishes,
  //     guard booth, jersey barriers, GPU carts, and east supply crate yard)
  // ---------------------------------------------------------------------------
  const southFortifications = buildReferenceAirbaseFortifications(
    palette,
    boxColliders,
    bulletBoxes,
    false
  );
  staticCampGroup.add(southFortifications.group);

  const northFortifications = buildReferenceAirbaseFortifications(
    palette,
    boxColliders,
    bulletBoxes,
    true
  );
  staticCampGroup.add(northFortifications.group);

  // Main 16m Exit Gates connecting highway (x=0, z=±352) directly into base boulevard
  const gateConfigs: Array<{ x: number; z: number; rotY: number }> = [
    { x: 0, z: 352, rotY: 0 },
    { x: 0, z: -352, rotY: Math.PI },
  ];
  for (const gc of gateConfigs) {
    const gate = buildHescoMainGateAssembly(palette);
    gate.position.set(gc.x, 0, gc.z);
    gate.rotation.y = gc.rotY;
    gate.scale.x = 1.25;
    staticCampGroup.add(gate);
    for (const sx of [-7.95, 7.95]) {
      registerBoxOBB(
        boxColliders,
        bulletBoxes,
        gc.x + sx,
        1.25,
        gc.z,
        0.55,
        2.5,
        0.55,
        gc.rotY,
        true
      );
    }
  }

  // 8 Corner Watchtowers (4 Southern exact reference positions + 4 Mirrored Northern)
  const watchtowerConfigs: Array<{ x: number; z: number; rotY: number }> = [
    { x: -126, z: 362, rotY: Math.PI * 0.5 },
    { x: -126, z: 458, rotY: Math.PI * 0.5 },
    { x: 48, z: 356, rotY: -Math.PI * 0.5 },
    { x: 48, z: 412, rotY: -Math.PI * 0.5 },
    // 180-deg Mirrored Northern Red Base Watchtowers
    { x: 126, z: -362, rotY: -Math.PI * 0.5 },
    { x: 126, z: -458, rotY: -Math.PI * 0.5 },
    { x: -48, z: -356, rotY: Math.PI * 0.5 },
    { x: -48, z: -412, rotY: Math.PI * 0.5 },
  ];
  for (const wt of watchtowerConfigs) {
    reserveFootprint(wt.x, wt.z, 2.0, 2.0, 0.8);
    const tower = buildWatchtower(palette);
    tower.position.set(wt.x, 0, wt.z);
    tower.rotation.y = wt.rotY;
    staticCampGroup.add(tower);
    registerBoxOBB(boxColliders, bulletBoxes, wt.x, 4.4, wt.z, 3.6, 8.8, 3.6, wt.rotY, false);
  }

  // 5 Flyable F-16 Fighting Falcons:
  //   - Southern Base (exact photo match): 1 exiting runway + 3 parked echelon facing East
  //   - Northern Base (lightweight mobile-friendly mirror): 1 parked jet
  const aircrafts: P40AircraftInstance[] = [];
  const fighterConfigs: Array<[number, number, number]> = [
    [-90.0, 390.0, -1.25], // Photo Jet #0 on runway threshold connector
    [-58.0, 424.0, -1.52], // Photo Jet #1 parked line left
    [-39.0, 428.0, -1.52], // Photo Jet #2 parked line center
    [-20.0, 432.0, -1.52], // Photo Jet #3 parked line right
    // Lightweight Mirrored Northern Red F-16
    [58.0, -424.0, -1.52 + Math.PI],
  ];
  for (let i = 0; i < fighterConfigs.length; i++) {
    const [px, pz, rotY] = fighterConfigs[i];
    reserveFootprint(px, pz, 7.6, 5.2, 0.9);
    const f16 = createP40Aircraft({
      id: i,
      homeX: px,
      homeZ: pz,
      homeYaw: rotY,
      maxAnisotropy: textures.anisotropy,
    });
    enableObjectShadows(f16.root);
    root.add(f16.root);
    aircrafts.push(f16);
  }

  // 2 Parked UH-60 Black Hawk Utility Helicopters (rotors completely stopped while parked)
  const helicopters: BlackHawkHandle[] = [];
  const heliConfigs: Array<{ x: number; z: number; yaw: number }> = [
    { x: 22.0, z: 424.0, yaw: 0.42 },
    { x: -22.0, z: -424.0, yaw: 0.42 + Math.PI },
  ];
  for (const hc of heliConfigs) {
    reserveFootprint(hc.x, hc.z, 3.2, 8.2, 0.5);
    const heli = createBlackHawkHelicopter({
      x: hc.x,
      z: hc.z,
      yaw: hc.yaw,
      rotorRunning: false,
    });
    enableObjectShadows(heli.root);
    root.add(heli.root);
    helicopters.push(heli);
    // Solid fuselage collision box (blades high overhead stay clear to walk under)
    registerBoxOBB(boxColliders, bulletBoxes, hc.x, 1.5, hc.z, 2.5, 2.6, 6.2, hc.yaw, true);
  }

  // AC-130 Gunship Control Terminal tucked neatly beside central boulevard / jet apron
  reserveFootprint(-11.5, 412.0, 1.5, 1.3, 0.8);
  const ac130Terminal = createAc130Terminal(-11.5, 412.0, 0.35);
  enableObjectShadows(ac130Terminal.root);
  root.add(ac130Terminal.root);
  registerBoxOBB(boxColliders, bulletBoxes, -11.5, 0.85, 412.0, 1.6, 1.7, 1.2, 0.35, true);

  // ---------------------------------------------------------------------------
  // 2. Drivable Ground Vehicles:
  //    Southern Base (exact photo replica): 9 Humvees (row A: 4, row B: 5) + 3 M1 Abrams Tanks
  //    Northern Base (streamlined mirror): 4 Humvees + 1 Tank + 2 Support Trucks
  // ---------------------------------------------------------------------------
  const parkedTrackSpecs: ParkedTrackSeedSpec[] = [];
  const groundVehicles: GroundVehicleInstance[] = [];
  let nextVehicleId = 0;

  const spawnDrivableJeep = (
    jx: number,
    jz: number,
    jrot: number,
    _seedTrack = true
  ) => {
    if (!reserveFootprint(jx, jz, 1.4, 2.2, 0.45)) return;
    const rJeep = createReconJeep({
      id: nextVehicleId++,
      homeX: jx,
      homeZ: jz,
      homeYaw: jrot,
      textures,
    });
    enableObjectShadows(rJeep.root);
    root.add(rJeep.root);
    groundVehicles.push(rJeep);
  };

  const spawnDrivableHeavy = (
    kind: HeavyVehicleKind,
    vx: number,
    vz: number,
    vrot: number,
    halfW: number,
    halfD: number,
    _halfTrack: number,
    _wheelWidth: number,
    _trailLength: number
  ) => {
    if (!reserveFootprint(vx, vz, halfW, halfD, 0.45)) return;
    const vehicle = createHeavyVehicle({
      id: nextVehicleId++,
      kind,
      homeX: vx,
      homeZ: vz,
      homeYaw: vrot,
      textures,
    });
    enableObjectShadows(vehicle.root);
    root.add(vehicle.root);
    groundVehicles.push(vehicle);
  };

  // --- Southern Base Exact Photo Fleet ---
  // Humvee Row A (4 vehicles behind gate flank T-Wall, facing South into central apron)
  for (const hx of [-48, -42, -36, -30]) {
    spawnDrivableJeep(hx, 372.5, Math.PI, true);
  }
  // Humvee Row B (5 vehicles behind inner blast divider, facing South toward parked jets)
  for (const hx of [-66, -60, -54, -48, -42]) {
    spawnDrivableJeep(hx, 394.0, Math.PI, true);
  }
  // 3 M1 Abrams Main Battle Tanks in East bay facing West across central boulevard
  for (const tz of [374.0, 383.5, 393.0]) {
    spawnDrivableHeavy('tank', 20.5, tz, Math.PI * 0.5, 2.2, 3.6, 1.34, 0.76, 10.0);
  }

  // --- Lightweight Mirrored Northern Red Fleet (reduces per-frame CPU/GPU load on mobile) ---
  for (const hx of [48, 36]) {
    spawnDrivableJeep(hx, -372.5, 0, true);
  }
  spawnDrivableHeavy('tank', -20.5, -383.5, -Math.PI * 0.5, 2.2, 3.6, 1.34, 0.76, 10.0);

  // Foot Drone Launcher platform near central apron south-east edge (clear of helipad & jets)
  reserveFootprint(4.0, 434.0, 3.2, 2.8, 0.8);
  const droneLauncher = createDroneLauncher(4.0, 434.0, 0.25);
  enableObjectShadows(droneLauncher.root);
  root.add(droneLauncher.root);
  registerBoxOBB(boxColliders, bulletBoxes, 4.0, 0.95, 434.0, 4.9, 1.85, 3.6, 0.25, true);

  // Merge static base structures (gates, watchtowers, shelters, motor pool canopies) into minimal draw calls
  staticCampGroup.updateMatrixWorld(true);
  interface MergeBucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    geos: THREE.BufferGeometry[];
  }
  const mergeBuckets = new Map<string, MergeBucket>();
  staticCampGroup.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
    if (Array.isArray(mesh.material)) return;
    const mat = mesh.material;
    const isTransparent = Boolean(mat.transparent);
    const key = mat.uuid;
    let bucket = mergeBuckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: false,
        receiveShadow: !isTransparent,
        geos: [],
      };
      mergeBuckets.set(key, bucket);
    }
    bucket.geos.push(prepareGeometryForMerge(mesh.geometry, mesh.matrixWorld));
  });

  const mergedCampMeshes: THREE.Mesh[] = [];
  for (const bucket of mergeBuckets.values()) {
    if (bucket.geos.length === 0) continue;
    const mergedGeo = trackGeo(mergeGeometries(bucket.geos, false));
    for (let i = 0; i < bucket.geos.length; i++) bucket.geos[i].dispose();
    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.geometry.computeBoundingSphere();
    root.add(mergedMesh);
    mergedCampMeshes.push(mergedMesh);
  }
  for (let i = 0; i < staticTempGeos.length; i++) {
    staticTempGeos[i].dispose();
  }
  staticTempGeos.length = 0;

  cameraBoxes.push(...bulletBoxes);

  // ---------------------------------------------------------------------------
  // 4. 1km x 1km Destroyed War-Torn City (Brick/Concrete Buildings, River, 4 Bridges, Props)
  // ---------------------------------------------------------------------------
  const destroyedCity = buildDestroyedCity(textures);
  root.add(destroyedCity.root);
  boxColliders.push(...destroyedCity.boxColliders);
  circleColliders.push(...destroyedCity.circleColliders);
  bulletBoxes.push(...destroyedCity.bulletBoxes);
  cameraBoxes.push(...destroyedCity.cameraBoxes);
  walkables.push(...destroyedCity.walkables);

  // Build 60m Spatial Hash Grid indexing all static world colliders & walkable decks
  const spatialGrid = new WorldSpatialGrid<
    BoxCollider2D,
    CircleCollider2D,
    CollisionSegment,
    SolidBox3D
  >();
  spatialGrid.insertAll({
    boxes: boxColliders,
    circles: circleColliders,
    segments: colliders,
    bulletBoxes,
    cameraBoxes,
    walkables,
  });

  const update = (
    elapsed: number,
    playerX: number,
    playerZ: number,
    _playerSpeed: number,
    _nightFactor = 0,
    delta?: number,
    cameraX?: number,
    cameraZ?: number
  ) => {
    const windStrength = THREE.MathUtils.clamp(
      0.46 +
        Math.sin(elapsed * 0.36) * 0.22 +
        Math.cos(elapsed * 0.85 + 1.2) * 0.12,
      0.2,
      0.92
    );

    destroyedCity.update(
      elapsed,
      windStrength,
      delta,
      cameraX ?? playerX,
      cameraZ ?? playerZ
    );
    southFortifications.update(elapsed);
    northFortifications.update(elapsed);
    const heliDt = delta ?? 0.016;
    for (let i = 0; i < helicopters.length; i++) {
      helicopters[i].update(elapsed, heliDt);
    }
    modernAirfield.updateLights(0);
    modernAirfieldNorth.updateLights(0);

    return { windStrength };
  };

  const dispose = () => {
    aircrafts.forEach((a) => a.dispose());
    helicopters.forEach((h) => h.dispose());
    southFortifications.dispose();
    northFortifications.dispose();
    ac130Terminal.dispose();
    groundVehicles.forEach((v) => v.dispose());
    droneLauncher.dispose();
    destroyedCity.dispose();
    modernAirfield.dispose();
    modernAirfieldNorth.dispose();
    spatialGrid.clear();
    geometriesToDispose.forEach((g) => g.dispose());
    materialsToDispose.forEach((m) => m.dispose());
    texturesToDispose.forEach((t) => t.dispose());
  };

  const shootableTargets: THREE.Object3D[] = [
    ...mergedCampMeshes,
    ...destroyedCity.shootableTargets,
  ];
  for (let i = 0; i < aircrafts.length; i++) {
    shootableTargets.push(aircrafts[i].root);
  }
  for (let i = 0; i < groundVehicles.length; i++) {
    shootableTargets.push(groundVehicles[i].root);
  }

  return {
    root,
    colliders,
    boxColliders,
    circleColliders,
    bulletBoxes,
    cameraBoxes,
    walkables,
    spatialGrid,
    aircrafts,
    ac130Terminal,
    groundVehicles,
    droneLauncher,
    parkedTrackSpecs,
    shootableTargets,
    citySectorTargets: destroyedCity.sectorTargets,
    fenceBlockers,
    update,
    dispose,
  };
}
