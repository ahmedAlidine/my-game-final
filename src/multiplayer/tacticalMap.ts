import { CapturePointId, SpawnPointId, TeamId } from '../types/controls';

// Exact 1:1 mirror of terrain.ts / destroyedCity.ts playable bounds
export const TACTICAL_WORLD_HALF_EXTENT = 500; // X: [-500, +500], Z: [-500, +500]
export const TACTICAL_WORLD_SPAN = TACTICAL_WORLD_HALF_EXTENT * 2; // 1000m

export const TACTICAL_SOUTHERN_BASE = {
  minX: -145,
  maxX: 135,
  minZ: 348,
  maxZ: 494,
  runwayCenterX: -105,
  runwayCenterZ: 420,
  runwayHalfWidth: 9,
  runwayHalfLength: 70,
  apron: { minX: -94, maxX: -18, minZ: 368, maxZ: 468 },
  motorPads: [
    { cx: 46, cz: 392, w: 23, d: 12 },
    { cx: 82, cz: 392, w: 19, d: 12 },
    { cx: 70, cz: 432, w: 26, d: 15 },
  ],
} as const;

export const TACTICAL_NORTH_BASE_COMPOUND = {
  minX: -135,
  maxX: 145,
  minZ: -494,
  maxZ: -348,
  runwayCenterX: 105,
  runwayCenterZ: -420,
  runwayHalfWidth: 9,
  runwayHalfLength: 70,
  apron: { minX: 18, maxX: 94, minZ: -468, maxZ: -368 },
  motorPads: [
    { cx: -46, cz: -392, w: 23, d: 12 },
    { cx: -82, cz: -392, w: 19, d: 12 },
    { cx: -70, cz: -432, w: 26, d: 15 },
  ],
} as const;

// River & Main Bridge constants (Exact match to terrain.ts)
export const TACTICAL_RIVER_WATER_HALF = 16; // 32m clear water
export const TACTICAL_RIVER_HALF_WIDTH = 22; // 44m total basin incl. 6m sloped banks each side
export const TACTICAL_BRIDGE_HALF_WIDTH = 8; // 16m wide
export const TACTICAL_BRIDGE_HALF_LENGTH = 23; // 46m long

// Expanded 8x10 Urban Grid (24m compounds + 7m dirt alleys = 31m step, starting at Z = ±36m)
export const TACTICAL_GRID_ROW_CENTERS_Z = [-141, -110, -79, -48, 48, 79, 110, 141] as const;
export const TACTICAL_GRID_COL_CENTERS_X = [
  -145.5, -114.5, -83.5, -52.5, -21.5,
  21.5, 52.5, 83.5, 114.5, 145.5,
] as const;
export const TACTICAL_GRID_ALLEY_CENTERS_X = [-130, -99, -68, -37, 37, 68, 99, 130] as const;
export const TACTICAL_GRID_ALLEY_CENTERS_Z = [-125.5, -94.5, -63.5, 63.5, 94.5, 125.5] as const;
export const TACTICAL_GRID_CELL_CENTERS = TACTICAL_GRID_COL_CENTERS_X;
export const TACTICAL_GRID_ALLEY_CENTERS = TACTICAL_GRID_ALLEY_CENTERS_Z;

export const TACTICAL_COMPOUND_SIZE = 24;
export const TACTICAL_COMPOUND_HALF = 12;
export const TACTICAL_MAIN_ROAD_HALF_WIDTH = 8; // 16m straight highway at X = 0

export const TACTICAL_MAIN_NS_AVENUES_X = [0] as const;
export const TACTICAL_MAIN_EW_AVENUES_Z = [-94.5, -63.5, -29.5, 29.5, 63.5, 94.5] as const;
export const TACTICAL_SIDE_ALLEY_X = TACTICAL_GRID_ALLEY_CENTERS_X;
export const TACTICAL_SIDE_ALLEY_Z = TACTICAL_GRID_ALLEY_CENTERS_Z;
export const TACTICAL_BRIDGE_SPANS: readonly {
  xCenter: number;
  zCenter: number;
  halfWidth: number;
  halfLength: number;
  kind: 'vehicle' | 'pedestrian';
}[] = [
  {
    xCenter: 0,
    zCenter: 0,
    halfWidth: TACTICAL_BRIDGE_HALF_WIDTH,
    halfLength: TACTICAL_BRIDGE_HALF_LENGTH,
    kind: 'vehicle',
  },
];

export const TACTICAL_MOSQUE_POS = { x: -45, z: 85, w: 18, d: 19 } as const;
export const TACTICAL_WATER_TOWER_POS = { x: 45, z: -85, r: 5.5 } as const;

export function getTacticalRiverCenterZ(_x: number): number {
  return 0;
}

export function getTacticalSCurveRoadX(_z: number): number {
  return 0;
}

export interface TacticalCompoundRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export function buildTacticalGridCompounds(): TacticalCompoundRect[] {
  const list: TacticalCompoundRect[] = [];
  for (let row = 0; row < TACTICAL_GRID_ROW_CENTERS_Z.length; row++) {
    const cz = TACTICAL_GRID_ROW_CENTERS_Z[row];
    for (let col = 0; col < TACTICAL_GRID_COL_CENTERS_X.length; col++) {
      const cx = TACTICAL_GRID_COL_CENTERS_X[col];
      if ((cx === -52.5 && cz === 79) || (cx === 52.5 && cz === -79)) {
        continue;
      }
      list.push({
        x: cx - TACTICAL_COMPOUND_HALF,
        z: cz - TACTICAL_COMPOUND_HALF,
        w: TACTICAL_COMPOUND_SIZE,
        d: TACTICAL_COMPOUND_SIZE,
      });
    }
  }
  return list;
}

export const TACTICAL_GRID_COMPOUNDS = buildTacticalGridCompounds();

export interface TacticalMapNode {
  id: SpawnPointId;
  code: string;
  labelAr: string;
  shortLabelAr: string;
  kind: 'blue_base' | 'red_base' | 'capture';
  captureId?: CapturePointId;
  x: number;
  z: number;
  yaw: number;
}

// Obstacle-free world coordinates verified against terrain.ts & destroyedCity.ts
export const TACTICAL_MAP_NODES: Record<SpawnPointId, TacticalMapNode> = {
  blue_base: {
    id: 'blue_base',
    code: 'HQ',
    labelAr: 'معسكر الأصدقاء (رئيسي)',
    shortLabelAr: 'معسكر الأصدقاء',
    kind: 'blue_base',
    x: 4,
    z: 432,
    yaw: 0,
  },
  red_base: {
    id: 'red_base',
    code: 'OP',
    labelAr: 'معسكر العدو (رئيسي)',
    shortLabelAr: 'معسكر العدو',
    kind: 'red_base',
    x: -4,
    z: -432,
    yaw: Math.PI,
  },
  A: {
    id: 'A',
    code: 'A',
    labelAr: 'النقطة A (حي الجامع)',
    shortLabelAr: 'النقطة A',
    kind: 'capture',
    captureId: 'A',
    x: -45,
    z: 63.5,
    yaw: 0,
  },
  B: {
    id: 'B',
    code: 'B',
    labelAr: 'النقطة B (الجسر الرئيسي)',
    shortLabelAr: 'النقطة B',
    kind: 'capture',
    captureId: 'B',
    x: 0,
    z: 0,
    yaw: 0,
  },
  C: {
    id: 'C',
    code: 'C',
    labelAr: 'النقطة C (حي برج المياه)',
    shortLabelAr: 'النقطة C',
    kind: 'capture',
    captureId: 'C',
    x: 45,
    z: -63.5,
    yaw: Math.PI,
  },
};

export const CAPTURE_POINT_IDS: readonly CapturePointId[] = ['A', 'B', 'C'];

export function getTacticalNodeLabel(
  nodeId: SpawnPointId,
  myTeam: TeamId
): { labelAr: string; shortLabelAr: string } {
  if (nodeId === 'blue_base') {
    return myTeam === 'blue'
      ? { labelAr: 'معسكر فريقك (رئيسي)', shortLabelAr: 'معسكر فريقك' }
      : { labelAr: 'معسكر العدو (رئيسي)', shortLabelAr: 'معسكر العدو' };
  }
  if (nodeId === 'red_base') {
    return myTeam === 'red'
      ? { labelAr: 'معسكر فريقك (رئيسي)', shortLabelAr: 'معسكر فريقك' }
      : { labelAr: 'معسكر العدو (رئيسي)', shortLabelAr: 'معسكر العدو' };
  }
  const node = TACTICAL_MAP_NODES[nodeId];
  return {
    labelAr: node.labelAr,
    shortLabelAr: node.shortLabelAr,
  };
}

export function worldToMapPercent(
  x: number,
  z: number
): { u: number; v: number } {
  const clampedX = Math.max(-TACTICAL_WORLD_HALF_EXTENT, Math.min(TACTICAL_WORLD_HALF_EXTENT, x));
  const clampedZ = Math.max(-TACTICAL_WORLD_HALF_EXTENT, Math.min(TACTICAL_WORLD_HALF_EXTENT, z));
  return {
    u: ((clampedX + TACTICAL_WORLD_HALF_EXTENT) / TACTICAL_WORLD_SPAN) * 100,
    v: ((clampedZ + TACTICAL_WORLD_HALF_EXTENT) / TACTICAL_WORLD_SPAN) * 100,
  };
}

export function mapPercentToWorld(u: number, v: number): { x: number; z: number } {
  const cu = Math.max(0, Math.min(100, u));
  const cv = Math.max(0, Math.min(100, v));
  return {
    x: (cu / 100) * TACTICAL_WORLD_SPAN - TACTICAL_WORLD_HALF_EXTENT,
    z: (cv / 100) * TACTICAL_WORLD_SPAN - TACTICAL_WORLD_HALF_EXTENT,
  };
}

export function worldYawToMapDeg(yawRad: number): number {
  if (!Number.isFinite(yawRad)) return 0;
  return (-yawRad * 180) / Math.PI || 0;
}

export function getSpawnCoordinatesWithJitter(
  spawnId: SpawnPointId,
  rng: () => number = Math.random
): { x: number; z: number; yaw: number } {
  const node = TACTICAL_MAP_NODES[spawnId] ?? TACTICAL_MAP_NODES.blue_base;
  const angle = rng() * Math.PI * 2;
  const dist = spawnId === 'B' ? rng() * 4.5 : 1.0 + rng() * 2.5;
  const x = Math.max(
    -TACTICAL_WORLD_HALF_EXTENT + 15,
    Math.min(TACTICAL_WORLD_HALF_EXTENT - 15, node.x + Math.cos(angle) * dist)
  );
  const z = Math.max(
    -TACTICAL_WORLD_HALF_EXTENT + 15,
    Math.min(TACTICAL_WORLD_HALF_EXTENT - 15, node.z + Math.sin(angle) * dist)
  );
  return { x, z, yaw: node.yaw };
}
