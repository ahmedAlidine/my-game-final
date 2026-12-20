import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { applySquadTerrainShader, preloadSquadWorldTextures } from './worldTextures';

export const CITY_HALF_EXTENT = 500; // 1000m x 1000m battlefield arena
export const CAMP_HALF_SIZE = 500;
export const GATE_CENTER_X = 0; // Main Southern Base armored gate at x = 0, z = +348
export const GATE_HALF_WIDTH = 18;
export const RUNWAY_CENTER_X = -105;
export const RUNWAY_CENTER_Z = 420;
export const RUNWAY_HALF_WIDTH = 9;
export const RUNWAY_HALF_LENGTH = 70; // 140m x 18m concrete runway inside Southern Airfield Base
export const WORLD_HALF_EXTENT = 1400; // Seamless desert terrain skirt blending into fog
export const WORLD_BOUNDARY = 520;

export const SOUTHERN_BASE_BOUNDS = {
  minX: -145,
  maxX: 135,
  minZ: 348,
  maxZ: 494,
} as const;

// Exact 180-degree mirror around (0, 0) for Enemy Red Team Base at North end
export const NORTHERN_BASE_BOUNDS = {
  minX: -135,
  maxX: 145,
  minZ: -494,
  maxZ: -348,
} as const;

// ---------------------------------------------------------------------------
// Exact River & Main Arch Bridge Coordinates (River along X-axis at Z = 0)
// ---------------------------------------------------------------------------
export const RIVER_WATER_HALF_WIDTH = 16; // 32m clear water channel (Z = -16m to +16m)
export const RIVER_BANK_WIDTH = 6; // 6m mud slope each side (|Z| = 16m to 22m) at 30 deg
export const RIVER_HALF_WIDTH = RIVER_WATER_HALF_WIDTH + RIVER_BANK_WIDTH; // 22m -> 44m total basin
export const RIVER_BED_DEPTH = 4.0; // 4m channel depth
export const RIVER_BANK_TOE_Y = -RIVER_BANK_WIDTH * Math.tan(Math.PI / 6); // -3.4641m at 30 deg
export const RIVER_WATER_SURFACE_Y = -0.38;
export const RIVER_CORNICHE_WIDTH = 14; // 14m buffer from bank edge (|Z| = 22m..36m)
export const CITY_BLOCK_START_Z = RIVER_HALF_WIDTH + RIVER_CORNICHE_WIDTH; // 36m

export const BRIDGE_CENTER_X = 0;
export const BRIDGE_CENTER_Z = 0;
export const BRIDGE_HALF_WIDTH = 8; // 16m wide (X = -8m to +8m)
export const BRIDGE_HALF_LENGTH = 23; // 46m long (Z = -23m to +23m)
export const BRIDGE_PEAK_Y = 2.2; // Smooth arch peak (+2.2m at center)

export interface BridgeSpanSpec {
  xCenter: number;
  zCenter: number;
  halfWidth: number;
  halfLength: number;
  rampLength: number;
  deckY: number;
  bridgeType?: 'vehicle' | 'pedestrian_steel';
}

export const BRIDGE_X_CENTERS: readonly number[] = [BRIDGE_CENTER_X];
export const CITY_BRIDGES: readonly BridgeSpanSpec[] = [
  {
    xCenter: BRIDGE_CENTER_X,
    zCenter: BRIDGE_CENTER_Z,
    halfWidth: BRIDGE_HALF_WIDTH,
    halfLength: BRIDGE_HALF_LENGTH,
    rampLength: BRIDGE_HALF_LENGTH,
    deckY: BRIDGE_PEAK_Y,
    bridgeType: 'vehicle',
  },
];

// ---------------------------------------------------------------------------
// Expanded 8x10 Urban Grid Matrix (4 rows x 5 cols per bank on each side)
// Step = 31m (24m x 24m compound + 7m dirt alley #C4AE88)
// Starting at Z = +36m Northward and Z = -36m Southward
// ---------------------------------------------------------------------------
export const CITY_GRID_ROWS = 8;
export const CITY_GRID_COLS = 10;
export const COMPOUND_SIZE = 24;
export const COMPOUND_HALF = COMPOUND_SIZE * 0.5; // 12m
export const ALLEY_WIDTH = 7;
export const CITY_GRID_STEP = COMPOUND_SIZE + ALLEY_WIDTH; // 31m center-to-center

export const GRID_ROW_CENTERS_Z = [
  -141, -110, -79, -48,
  48, 79, 110, 141,
] as const;

export const GRID_COL_CENTERS_X = [
  -145.5, -114.5, -83.5, -52.5, -21.5,
  21.5, 52.5, 83.5, 114.5, 145.5,
] as const;

export const CITY_GRID_HALF_SPAN_X = 145.5 + COMPOUND_HALF; // 157.5m
export const CITY_GRID_HALF_SPAN_Z = 141 + COMPOUND_HALF; // 153m

// Legacy-compatible alias
export const GRID_CELL_CENTERS = GRID_COL_CENTERS_X;
export const GRID_ALLEY_CENTERS_X = [-130, -99, -68, -37, 37, 68, 99, 130] as const;
export const GRID_ALLEY_CENTERS_Z = [-125.5, -94.5, -63.5, 63.5, 94.5, 125.5] as const;
export const GRID_ALLEY_CENTERS = GRID_ALLEY_CENTERS_Z;

// 16m Straight Main Asphalt Road along X = 0 (#5C5852) + 3.0m blended shoulders
export const MAIN_ROAD_WIDTH = 16;
export const MAIN_ROAD_HALF_WIDTH = MAIN_ROAD_WIDTH * 0.5; // 8m
export const MAIN_ROAD_SHOULDER_WIDTH = 2.5;

export const MAIN_NS_AVENUES_X = [0] as const;
export const MAIN_EW_AVENUES_Z = [-94.5, -63.5, -29.5, 29.5, 63.5, 94.5] as const;
export const SIDE_ALLEY_X = GRID_ALLEY_CENTERS_X;
export const SIDE_ALLEY_Z = GRID_ALLEY_CENTERS_Z;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getRiverCenterZ(_x: number): number {
  return 0;
}

/**
 * Straight 16m-wide main asphalt road centerline along X = 0,
 * passing cleanly over the central bridge at (0, 0) and connecting both bases.
 */
export function getMainSCurveRoadX(_z: number): number {
  return 0;
}

export function getMainSCurveSlopeDXDZ(_z: number): number {
  return 0;
}

export function isOnMainSCurveRoad(x: number, z: number, extraHalfWidth = 0): boolean {
  if (z < -350 || z > 350) return false;
  return Math.abs(x) <= MAIN_ROAD_HALF_WIDTH + extraHalfWidth;
}

export function isInsideCityGridZone(x: number, z: number, pad = 0): boolean {
  return (
    Math.abs(x) <= CITY_GRID_HALF_SPAN_X + pad &&
    Math.abs(z) <= CITY_GRID_HALF_SPAN_Z + pad
  );
}

export function isOnCrossAvenue(x: number, z: number, pad = 0): boolean {
  if (Math.abs(x) > CITY_GRID_HALF_SPAN_X + 20) return false;
  // Corniche riverside avenues at Z = ±29.5 (width 11m)
  if (Math.abs(Math.abs(z) - 29.5) <= 5.5 + pad) return true;
  // Major East-West cross avenues at Z = ±63.5 and Z = ±94.5 (7m asphalt)
  if (Math.abs(Math.abs(z) - 63.5) <= 3.5 + pad) return true;
  if (Math.abs(Math.abs(z) - 94.5) <= 3.5 + pad) return true;
  return false;
}

export function isInCompoundAlley(x: number, z: number): boolean {
  if (!isInsideCityGridZone(x, z, ALLEY_WIDTH)) return false;
  if (Math.abs(z) < CITY_BLOCK_START_Z) return false;
  for (let i = 0; i < GRID_ALLEY_CENTERS_X.length; i++) {
    if (Math.abs(x - GRID_ALLEY_CENTERS_X[i]) <= ALLEY_WIDTH * 0.5) return true;
  }
  for (let i = 0; i < GRID_ALLEY_CENTERS_Z.length; i++) {
    if (Math.abs(z - GRID_ALLEY_CENTERS_Z[i]) <= ALLEY_WIDTH * 0.5) return true;
  }
  return false;
}

export function isInsideSouthernBase(x: number, z: number, pad = 0): boolean {
  return (
    x >= SOUTHERN_BASE_BOUNDS.minX - pad &&
    x <= SOUTHERN_BASE_BOUNDS.maxX + pad &&
    z >= SOUTHERN_BASE_BOUNDS.minZ - pad &&
    z <= SOUTHERN_BASE_BOUNDS.maxZ + pad
  );
}

export function isInsideNorthernBase(x: number, z: number, pad = 0): boolean {
  return (
    x >= NORTHERN_BASE_BOUNDS.minX - pad &&
    x <= NORTHERN_BASE_BOUNDS.maxX + pad &&
    z >= NORTHERN_BASE_BOUNDS.minZ - pad &&
    z <= NORTHERN_BASE_BOUNDS.maxZ + pad
  );
}

/**
 * Smooth parabolic arch deck profile of the main bridge at (0, 0):
 *   y(z) = 2.2 * (1 - (z / 23)^2)
 * Peaks at +2.2m at Z = 0 and meets Z = ±23m at Y = 0.
 */
export function sampleBridgeDeckY(x: number, z: number): number | null {
  if (
    Math.abs(x - BRIDGE_CENTER_X) <= BRIDGE_HALF_WIDTH &&
    Math.abs(z - BRIDGE_CENTER_Z) <= BRIDGE_HALF_LENGTH
  ) {
    const t = (z - BRIDGE_CENTER_Z) / BRIDGE_HALF_LENGTH;
    return BRIDGE_PEAK_Y * (1 - t * t);
  }
  return null;
}

export function isOnAsphaltSurface(x: number, z: number): boolean {
  if (Math.abs(x) > CITY_HALF_EXTENT + 20 || Math.abs(z) > CITY_HALF_EXTENT + 20) {
    return false;
  }
  if (
    (Math.abs(x - RUNWAY_CENTER_X) <= RUNWAY_HALF_WIDTH + 0.5 &&
      Math.abs(z - RUNWAY_CENTER_Z) <= RUNWAY_HALF_LENGTH + 5) ||
    (Math.abs(x + RUNWAY_CENTER_X) <= RUNWAY_HALF_WIDTH + 0.5 &&
      Math.abs(z + RUNWAY_CENTER_Z) <= RUNWAY_HALF_LENGTH + 5)
  ) {
    return true;
  }
  if (isInsideSouthernBase(x, z, -2)) {
    return Math.abs(x) <= 9.5 && z <= 425;
  }
  if (isInsideNorthernBase(x, z, -2)) {
    return Math.abs(x) <= 9.5 && z >= -425;
  }
  if (sampleBridgeDeckY(x, z) !== null) return true;
  if (isOnMainSCurveRoad(x, z, 0)) return true;
  return isOnCrossAvenue(x, z, 0);
}

export function isCityAsphaltRoad(x: number, z: number): boolean {
  if (Math.abs(x) > CITY_HALF_EXTENT + 20 || Math.abs(z) > CITY_HALF_EXTENT + 20) {
    return false;
  }
  if (isInsideSouthernBase(x, z, -2)) {
    return Math.abs(x) <= 9.5 && z <= 425;
  }
  if (isInsideNorthernBase(x, z, -2)) {
    return Math.abs(x) <= 9.5 && z >= -425;
  }
  if (sampleBridgeDeckY(x, z) !== null) return true;
  if (isOnMainSCurveRoad(x, z, 0)) return true;
  if (isOnCrossAvenue(x, z, 0)) return true;
  return isInCompoundAlley(x, z);
}

export function isCitySidewalk(x: number, z: number): boolean {
  if (Math.abs(x) > CITY_HALF_EXTENT || Math.abs(z) > CITY_HALF_EXTENT) return false;
  if (isInsideSouthernBase(x, z, 2) || isInsideNorthernBase(x, z, 2)) return false;
  if (Math.abs(z) <= RIVER_HALF_WIDTH) return false;
  if (isOnMainSCurveRoad(x, z, 0)) return false;
  return isOnMainSCurveRoad(x, z, MAIN_ROAD_SHOULDER_WIDTH);
}

export function isRoadSurface(x: number, z: number): boolean {
  return (
    (Math.abs(x - RUNWAY_CENTER_X) <= RUNWAY_HALF_WIDTH + 0.5 &&
      Math.abs(z - RUNWAY_CENTER_Z) <= RUNWAY_HALF_LENGTH + 5) ||
    (Math.abs(x + RUNWAY_CENTER_X) <= RUNWAY_HALF_WIDTH + 0.5 &&
      Math.abs(z + RUNWAY_CENTER_Z) <= RUNWAY_HALF_LENGTH + 5) ||
    isCityAsphaltRoad(x, z)
  );
}

export function groundHeightAt(x: number, z: number): number {
  const absZ = Math.abs(z);

  // 1. Central East-West River Basin (Z in [-22, +22])
  //    -32m deep water channel (|Z| <= 16m, depth 4m)
  //    -6m mud banks each side (|Z| = 16m..22m) angled at exact 30 degrees
  if (absZ < RIVER_HALF_WIDTH) {
    if (absZ <= 14.2) {
      return -RIVER_BED_DEPTH;
    }
    if (absZ <= RIVER_WATER_HALF_WIDTH) {
      const t = (absZ - 14.2) / (RIVER_WATER_HALF_WIDTH - 14.2);
      return -RIVER_BED_DEPTH + (RIVER_BANK_TOE_Y + RIVER_BED_DEPTH) * smoothstep(0, 1, t);
    }
    // 30-degree angled muddy bank from |Z|=16m (-3.464m) up to |Z|=22m (0m)
    return -(RIVER_HALF_WIDTH - absZ) * Math.tan(Math.PI / 6);
  }

  // 2. Keep both airfield bases, the 8x10 city blocks, corniche, and main road flat (y = 0)
  if (
    isInsideSouthernBase(x, z, 10) ||
    isInsideNorthernBase(x, z, 10) ||
    isInsideCityGridZone(x, z, 18) ||
    absZ <= CITY_BLOCK_START_Z + 8
  ) {
    return 0;
  }

  const roadDist = z >= -355 && z <= 355 ? Math.abs(x) : Infinity;
  if (roadDist <= MAIN_ROAD_HALF_WIDTH + MAIN_ROAD_SHOULDER_WIDTH + 4) {
    return 0;
  }

  // 3. Rolling desert dunes (#D8C39E) outside urban zone & clear of river/road/bases
  const cityPadDist = Math.max(
    0,
    Math.hypot(
      Math.max(0, Math.abs(x) - (CITY_GRID_HALF_SPAN_X + 18)),
      Math.max(0, absZ - (CITY_GRID_HALF_SPAN_Z + 18))
    )
  );
  const cityFade = smoothstep(0, 80, cityPadDist);
  const riverFade = smoothstep(RIVER_HALF_WIDTH + 10, RIVER_HALF_WIDTH + 45, absZ);
  const roadFade =
    roadDist < Infinity
      ? smoothstep(MAIN_ROAD_HALF_WIDTH + MAIN_ROAD_SHOULDER_WIDTH + 4, 36, roadDist)
      : 1;
  const baseDistS = Math.max(
    0,
    Math.hypot(
      Math.max(0, Math.max(SOUTHERN_BASE_BOUNDS.minX - x, x - SOUTHERN_BASE_BOUNDS.maxX)),
      Math.max(0, Math.max(SOUTHERN_BASE_BOUNDS.minZ - z, z - SOUTHERN_BASE_BOUNDS.maxZ))
    )
  );
  const baseDistN = Math.max(
    0,
    Math.hypot(
      Math.max(0, Math.max(NORTHERN_BASE_BOUNDS.minX - x, x - NORTHERN_BASE_BOUNDS.maxX)),
      Math.max(0, Math.max(NORTHERN_BASE_BOUNDS.minZ - z, z - NORTHERN_BASE_BOUNDS.maxZ))
    )
  );
  const baseFade = smoothstep(10, 48, baseDistS) * smoothstep(10, 48, baseDistN);

  const duneWave =
    Math.sin(x * 0.016 + Math.cos(z * 0.013) * 1.45) * 2.1 +
    Math.cos(z * 0.02 - x * 0.008) * 1.35 +
    Math.sin((x + z) * 0.008) * 1.75;
  const outerRolling =
    smoothstep(480, 960, Math.hypot(x, z)) *
    (Math.sin(x * 0.009) * Math.cos(z * 0.01) * 4.5 + 1.8);

  return Math.max(
    0,
    (duneWave * 0.92 + 1.65 + outerRolling) * cityFade * riverFade * roadFade * baseFade
  );
}

/**
 * Unified driveable/walkable surface height including the central concrete bridge arch.
 */
export function driveableHeightAt(x: number, z: number): number {
  const gy = groundHeightAt(x, z);
  const by = sampleBridgeDeckY(x, z);
  return by !== null ? Math.max(gy, by) : gy;
}

export interface WaterQueryResult {
  inWater: boolean;
  depth: number;
  surfaceY: number;
  waterY: number;
  onShore: boolean;
  inMudRim: boolean;
}

export function queryWaterAt(
  x: number,
  z: number,
  objectY?: number
): WaterQueryResult {
  const bridgeY = sampleBridgeDeckY(x, z);
  // Any vehicle/soldier/bullet above or on the bridge deck is NOT in the water
  if (bridgeY !== null && (objectY === undefined || objectY >= bridgeY - 0.85)) {
    return {
      inWater: false,
      depth: 0,
      surfaceY: RIVER_WATER_SURFACE_Y,
      waterY: RIVER_WATER_SURFACE_Y,
      onShore: false,
      inMudRim: false,
    };
  }

  const absZ = Math.abs(z);
  const bedY = groundHeightAt(x, z);
  const depth = Math.max(0, RIVER_WATER_SURFACE_Y - bedY);
  const inWater = absZ < RIVER_HALF_WIDTH && depth > 0.03;
  const inMudRim = absZ >= RIVER_WATER_HALF_WIDTH - 0.5 && absZ <= RIVER_HALF_WIDTH + 1.2;
  const onShore = inWater && absZ >= RIVER_WATER_HALF_WIDTH;

  return {
    inWater,
    depth,
    surfaceY: RIVER_WATER_SURFACE_Y,
    waterY: RIVER_WATER_SURFACE_Y,
    onShore,
    inMudRim,
  };
}

/**
 * High-precision non-uniform terrain grid ensuring razor-sharp 30° mud banks
 * (|Z| = 16m..22m), 4m deep river channel (|Z| <= 16m), and 16m straight highway.
 */
function buildNonUniformAxisCoords(
  minCoord: number,
  maxCoord: number,
  innerSamples: number[]
): number[] {
  const coords: number[] = [];
  for (let c = minCoord; c < -220; c += 28) coords.push(c);
  for (let c = -220; c < innerSamples[0]; c += 12) coords.push(c);
  for (let i = 0; i < innerSamples.length; i++) coords.push(innerSamples[i]);
  for (let c = innerSamples[innerSamples.length - 1] + 12; c <= 220; c += 12) coords.push(c);
  for (let c = 248; c < maxCoord; c += 28) coords.push(c);
  coords.push(maxCoord);
  return coords;
}

export function createTerrainMesh(textures: ProceduralTextureSet): THREE.Mesh {
  const zInner: number[] = [];
  for (let z = -170; z < -36; z += 6) zInner.push(z);
  zInner.push(-36, -33, -29.5, -26, -23.2, -22.05, -22, -20.5, -19, -17.5, -16, -15.2, -14.2, -11, -7.5, -4, 0);
  zInner.push(4, 7.5, 11, 14.2, 15.2, 16, 17.5, 19, 20.5, 22, 22.05, 23.2, 26, 29.5, 33, 36);
  for (let z = 42; z <= 170; z += 6) zInner.push(z);

  const xInner: number[] = [];
  for (let x = -170; x < -12; x += 8) xInner.push(x);
  xInner.push(-11, -8.5, -8, -5.5, -2.5, 0, 2.5, 5.5, 8, 8.5, 11);
  for (let x = 18; x <= 170; x += 8) xInner.push(x);

  const xs = buildNonUniformAxisCoords(-WORLD_HALF_EXTENT, WORLD_HALF_EXTENT, xInner);
  const zs = buildNonUniformAxisCoords(-WORLD_HALF_EXTENT, WORLD_HALF_EXTENT, zInner);

  const nx = xs.length;
  const nz = zs.length;
  const vertCount = nx * nz;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  // Calibrated multipliers relative to #D2B892 procedural sand albedo so desert sand, alleys & asphalt render true-to-tone
  const cDesertSand = new THREE.Color('#FFFFFF');
  const cDesertDuneShadow = new THREE.Color('#F3E7D7');
  const cDirtAlley = new THREE.Color('#EDEFE6');
  const cRoadShoulder = new THREE.Color('#A7B0C4');
  const cAsphalt = new THREE.Color('#707A8F');
  const cMudBank = new THREE.Color('#949391');
  const cRiverBed = new THREE.Color('#565759');
  const cBaseGravel = new THREE.Color('#C0C9DC');
  const cTmp = new THREE.Color();

  const span = WORLD_HALF_EXTENT * 2;
  for (let iz = 0; iz < nz; iz++) {
    const z = zs[iz];
    const absZ = Math.abs(z);
    const vCoord = (z + WORLD_HALF_EXTENT) / span;

    for (let ix = 0; ix < nx; ix++) {
      const x = xs[ix];
      const uCoord = (x + WORLD_HALF_EXTENT) / span;
      const idx = iz * nx + ix;
      const y = groundHeightAt(x, z);

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = uCoord;
      uvs[idx * 2 + 1] = vCoord;

      const nPatch = Math.sin(x * 0.055) * Math.cos(z * 0.05) * 0.5 + 0.5;
      const roadDist = z >= -352 && z <= 352 ? Math.abs(x) : Infinity;

      if (absZ < RIVER_WATER_HALF_WIDTH) {
        cTmp.copy(cRiverBed).lerp(cMudBank, smoothstep(13.5, 16, absZ));
      } else if (absZ <= RIVER_HALF_WIDTH + 0.35) {
        cTmp.copy(cMudBank);
      } else if (roadDist <= MAIN_ROAD_HALF_WIDTH) {
        cTmp.copy(cAsphalt);
      } else if (roadDist <= MAIN_ROAD_HALF_WIDTH + MAIN_ROAD_SHOULDER_WIDTH + 1.0) {
        const tShoulder = smoothstep(
          MAIN_ROAD_HALF_WIDTH,
          MAIN_ROAD_HALF_WIDTH + MAIN_ROAD_SHOULDER_WIDTH + 1.0,
          roadDist
        );
        const outerGround =
          isInsideCityGridZone(x, z, 12) || absZ <= CITY_BLOCK_START_Z ? cDirtAlley : cDesertSand;
        cTmp.copy(cRoadShoulder).lerp(outerGround, tShoulder);
      } else if (isInsideSouthernBase(x, z, 0) || isInsideNorthernBase(x, z, 0)) {
        cTmp.copy(cBaseGravel).lerp(cDirtAlley, nPatch * 0.25);
      } else if (isInsideCityGridZone(x, z, 8) || absZ <= CITY_BLOCK_START_Z + 4) {
        cTmp.copy(cDirtAlley);
      } else {
        cTmp.copy(cDesertSand).lerp(cDesertDuneShadow, nPatch * 0.28);
      }

      colors[idx * 3] = cTmp.r;
      colors[idx * 3 + 1] = cTmp.g;
      colors[idx * 3 + 2] = cTmp.b;
    }
  }

  const indices: number[] = [];
  for (let iz = 0; iz < nz - 1; iz++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix;
      const b = iz * nx + (ix + 1);
      const c = (iz + 1) * nx + ix;
      const d = (iz + 1) * nx + (ix + 1);
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.groundAlbedo,
    bumpMap: textures.groundBump,
    bumpScale: 0.08,
    roughness: 0.94,
    metalness: 0.02,
    vertexColors: true,
  });

  preloadSquadWorldTextures();
  applySquadTerrainShader(material, {
    roadHalfWidth: MAIN_ROAD_HALF_WIDTH,
    roadHalfLength: 352,
    groundFreq: 0.095,
    asphaltFreq: 0.145,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  return mesh;
}
