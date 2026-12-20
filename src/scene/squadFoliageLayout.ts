import {
  BRIDGE_HALF_LENGTH,
  CITY_GRID_HALF_SPAN_X,
  CITY_GRID_HALF_SPAN_Z,
  COMPOUND_HALF,
  GRID_COL_CENTERS_X,
  GRID_ROW_CENTERS_Z,
  MAIN_ROAD_HALF_WIDTH,
  NORTHERN_BASE_BOUNDS,
  RIVER_HALF_WIDTH,
  RUNWAY_CENTER_X,
  RUNWAY_CENTER_Z,
  RUNWAY_HALF_WIDTH,
  SOUTHERN_BASE_BOUNDS,
  groundHeightAt,
} from './terrain';

export type FoliageSpecies = 'palm' | 'tree1' | 'tree2';

export type FoliageZone =
  | 'riverfront'
  | 'mosque_plaza'
  | 'water_tower_park'
  | 'highway_boulevard'
  | 'city_edge'
  | 'river_oasis'
  | 'desert_cluster'
  | 'base_shelterbelt';

export interface FoliagePlacement {
  species: FoliageSpecies;
  zone: FoliageZone;
  x: number;
  y: number;
  z: number;
  heightM: number;
  yaw: number;
  leanX: number;
  leanZ: number;
  trunkRadius: number;
  tintIndex: number;
}

export interface SquadFoliageLayout {
  placements: FoliagePlacement[];
  palms: FoliagePlacement[];
  tree1: FoliagePlacement[];
  tree2: FoliagePlacement[];
}

export const MOSQUE_PLOT_CENTER = { x: -45, z: 85 } as const;
export const WATER_TOWER_PLOT_CENTER = { x: 45, z: -85 } as const;

export const CAPTURE_FLAG_CLEAR_ZONES: ReadonlyArray<{
  x: number;
  z: number;
  radius: number;
}> = [
  { x: -45, z: 63.5, radius: 7.5 }, // Point A (Mosque street)
  { x: 0, z: 0, radius: 14.0 }, // Point B (Bridge center)
  { x: 45, z: -63.5, radius: 7.5 }, // Point C (Water Tower street)
];

const EXCLUDED_MOSQUE_KEY = '-52.5,79';
const EXCLUDED_WATER_TOWER_KEY = '52.5,-79';

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isInsideBaseBounds(
  x: number,
  z: number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  pad: number
): boolean {
  return (
    x >= bounds.minX - pad &&
    x <= bounds.maxX + pad &&
    z >= bounds.minZ - pad &&
    z <= bounds.maxZ + pad
  );
}

/**
 * Checks whether (x, z) is strictly clear of water, roads, cross-avenues,
 * bridge approaches, runways/flight corridors, military bases, building
 * compounds, landmarks, and capture flags.
 */
export function isFoliageSpotClear(
  x: number,
  z: number,
  opts?: { allowCornicheLip?: boolean; allowLandmarkGarden?: boolean }
): boolean {
  const absX = Math.abs(x);
  const absZ = Math.abs(z);

  // Playable map arena margin
  if (absX > 470 || absZ > 480) return false;

  // River water & steep mud bank clearance
  const riverPad = opts?.allowCornicheLip ? 0.45 : 2.6;
  if (absZ < RIVER_HALF_WIDTH + riverPad) return false;

  // Bridge approaches kept wide open for armored columns
  if (absX < 18 && absZ < BRIDGE_HALF_LENGTH + 16) return false;

  // Main straight North-South highway along X = 0 (16m asphalt + 3m shoulders)
  if (absZ <= 355 && absX <= MAIN_ROAD_HALF_WIDTH + 3.4) return false;

  // East-West cross avenues inside/near city grid
  if (absX <= CITY_GRID_HALF_SPAN_X + 20) {
    // Corniche riverside avenues at Z = ±29.5 (asphalt ±5.5m)
    if (Math.abs(absZ - 29.5) <= 6.0) return false;
    // Cross avenues at Z = ±63.5 and ±94.5 (asphalt ±3.5m)
    if (Math.abs(absZ - 63.5) <= 4.3) return false;
    if (Math.abs(absZ - 94.5) <= 4.3) return false;
  }

  // Southern & Northern military base interiors (keep 5.5m outside perimeter fence)
  if (isInsideBaseBounds(x, z, SOUTHERN_BASE_BOUNDS, 5.5)) return false;
  if (isInsideBaseBounds(x, z, NORTHERN_BASE_BOUNDS, 5.5)) return false;

  // F-16 takeoff / landing approach corridors (both ends of both runways)
  if (
    Math.abs(x - RUNWAY_CENTER_X) <= RUNWAY_HALF_WIDTH + 28 &&
    z >= 210
  ) {
    return false;
  }
  if (
    Math.abs(x + RUNWAY_CENTER_X) <= RUNWAY_HALF_WIDTH + 28 &&
    z <= -210
  ) {
    return false;
  }

  // Capture point flag circles kept open for clean sightlines
  for (let i = 0; i < CAPTURE_FLAG_CLEAR_ZONES.length; i++) {
    const cz = CAPTURE_FLAG_CLEAR_ZONES[i];
    if (Math.hypot(x - cz.x, z - cz.z) < cz.radius) return false;
  }

  // Mosque hall footprint (courtyard corners remain usable for garden palms)
  const mosqueDist = Math.hypot(x - MOSQUE_PLOT_CENTER.x, z - MOSQUE_PLOT_CENTER.z);
  if (mosqueDist < (opts?.allowLandmarkGarden ? 11.4 : 15.0)) return false;

  // Water Tower structural base clearance
  const wtDist = Math.hypot(x - WATER_TOWER_PLOT_CENTER.x, z - WATER_TOWER_PLOT_CENTER.z);
  if (wtDist < (opts?.allowLandmarkGarden ? 6.8 : 9.0)) return false;

  // All 78 placed city building compounds (exact 24x24m + 2.0m clearance)
  const compoundPad = COMPOUND_HALF + 2.0;
  for (let r = 0; r < GRID_ROW_CENTERS_Z.length; r++) {
    const cz = GRID_ROW_CENTERS_Z[r];
    if (Math.abs(z - cz) > compoundPad) continue;
    for (let c = 0; c < GRID_COL_CENTERS_X.length; c++) {
      const cx = GRID_COL_CENTERS_X[c];
      const key = `${cx},${cz}`;
      if (key === EXCLUDED_MOSQUE_KEY || key === EXCLUDED_WATER_TOWER_KEY) continue;
      if (Math.abs(x - cx) <= compoundPad) return false;
    }
  }

  return true;
}

export function generateSquadFoliageLayout(seed = 20260419): SquadFoliageLayout {
  const rand = createSeededRandom(seed);
  const placements: FoliagePlacement[] = [];

  const minSpacingOk = (x: number, z: number, minDist: number): boolean => {
    const minSq = minDist * minDist;
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const dx = p.x - x;
      const dz = p.z - z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  };

  const tryPlace = (
    species: FoliageSpecies,
    zone: FoliageZone,
    x: number,
    z: number,
    heightM: number,
    minDist: number,
    opts?: { allowCornicheLip?: boolean; allowLandmarkGarden?: boolean; leanMax?: number }
  ): boolean => {
    if (!isFoliageSpotClear(x, z, opts)) return false;
    if (!minSpacingOk(x, z, minDist)) return false;
    const gy = groundHeightAt(x, z);
    // Avoid placing trees inside recessed river depressions
    if (gy < -0.15) return false;
    const leanMax = opts?.leanMax ?? (species === 'palm' ? 0.085 : 0.045);
    const trunkRadius =
      species === 'palm'
        ? Math.max(0.28, heightM * 0.024)
        : Math.max(0.32, heightM * 0.042);
    placements.push({
      species,
      zone,
      x: Math.round(x * 100) / 100,
      y: gy,
      z: Math.round(z * 100) / 100,
      heightM: Math.round(heightM * 100) / 100,
      yaw: rand() * Math.PI * 2,
      leanX: (rand() - 0.5) * 2 * leanMax,
      leanZ: (rand() - 0.5) * 2 * leanMax,
      trunkRadius,
      tintIndex: Math.floor(rand() * 4),
    });
    return true;
  };

  const pickTreeSpecies = (): 'tree1' | 'tree2' =>
    rand() < 0.52 ? 'tree1' : 'tree2';

  // ---------------------------------------------------------------------------
  // 1. Al Basrah Riverfront Palm Line (clean narrow bank lip, clear of Corniche)
  // ---------------------------------------------------------------------------
  for (let px = -168; px <= 168; px += 22) {
    if (Math.abs(px) < 20) continue; // Keep bridge vista & approach open
    for (const side of [-1, 1]) {
      if (rand() < 0.18) continue;
      const x = px + (rand() - 0.5) * 5.0;
      const z = side * (RIVER_HALF_WIDTH + 0.85 + rand() * 0.35);
      tryPlace('palm', 'riverfront', x, z, 11.4 + rand() * 4.2, 8.5, {
        allowCornicheLip: true,
        leanMax: 0.1,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 2. Great Mosque Courtyard Palms & Shade Trees (Fallujah-style landmark framing)
  //    Plot spans X:[-64.5,-40.5] Z:[67,91] around Mosque hall at (-45, 85)
  // ---------------------------------------------------------------------------
  const mosqueGarden: ReadonlyArray<[number, number, FoliageSpecies, number]> = [
    [-61.5, 72.0, 'palm', 14.0],
    [-61.5, 80.5, 'palm', 12.2],
    [-61.0, 88.5, 'tree1', 8.4],
    [-51.5, 71.5, 'palm', 13.0],
    [-42.0, 71.5, 'tree2', 7.4],
  ];
  for (const [x, z, sp, h] of mosqueGarden) {
    tryPlace(sp, 'mosque_plaza', x, z, h, 4.2, {
      allowLandmarkGarden: true,
      leanMax: sp === 'palm' ? 0.065 : 0.03,
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Water Tower Park (South Bank mixed palms & dry shade trees)
  //    Plot spans X:[40.5,64.5] Z:[-91,-67] around Water Tower at (45, -85)
  // ---------------------------------------------------------------------------
  const waterTowerGarden: ReadonlyArray<[number, number, FoliageSpecies, number]> = [
    [61.5, -71.5, 'palm', 13.6],
    [61.5, -80.0, 'palm', 12.0],
    [61.0, -88.0, 'tree1', 8.2],
    [51.5, -71.5, 'palm', 12.8],
    [42.5, -71.5, 'tree2', 7.5],
  ];
  for (const [x, z, sp, h] of waterTowerGarden) {
    tryPlace(sp, 'water_tower_park', x, z, h, 4.2, {
      allowLandmarkGarden: true,
      leanMax: sp === 'palm' ? 0.065 : 0.03,
    });
  }

  // ---------------------------------------------------------------------------
  // 4. Main Avenue Boulevard (Iconic Squad road from BOTH Bases into the City)
  // ---------------------------------------------------------------------------
  for (const sideZ of [-1, 1]) {
    for (let zAbs = 166; zAbs <= 336; zAbs += 20) {
      for (const sideX of [-1, 1]) {
        if (rand() < 0.1) continue;
        const x = sideX * (13.6 + rand() * 5.0);
        const z = sideZ * (zAbs + (rand() - 0.5) * 5.0);
        const isPalm = rand() < 0.7;
        const species: FoliageSpecies = isPalm ? 'palm' : pickTreeSpecies();
        const height = isPalm ? 11.4 + rand() * 4.6 : 7.0 + rand() * 2.8;
        tryPlace(species, 'highway_boulevard', x, z, height, 7.6, {
          leanMax: isPalm ? 0.08 : 0.04,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Urban Fringe / City Edge Groves (East, West, North & South outskirts)
  // ---------------------------------------------------------------------------
  for (const sideX of [-1, 1]) {
    for (let z = -158; z <= 158; z += 22) {
      if (Math.abs(z) < 38) continue;
      if (rand() < 0.16) continue;
      const x = sideX * (162 + rand() * 28);
      const zJit = z + (rand() - 0.5) * 9;
      const isPalm = rand() < 0.52;
      const species: FoliageSpecies = isPalm ? 'palm' : pickTreeSpecies();
      const height = isPalm ? 10.8 + rand() * 4.6 : 6.6 + rand() * 3.4;
      tryPlace(species, 'city_edge', x, zJit, height, 7.8);
    }
  }
  // North & South city apron edge pairs flanking the outer compound walls
  for (const sideZ of [-1, 1]) {
    for (let x = -150; x <= 150; x += 26) {
      if (Math.abs(x) < 22) continue;
      if (rand() < 0.18) continue;
      const px = x + (rand() - 0.5) * 7;
      const pz = sideZ * (158 + rand() * 14);
      const isPalm = rand() < 0.48;
      const species: FoliageSpecies = isPalm ? 'palm' : pickTreeSpecies();
      const height = isPalm ? 11.0 + rand() * 3.8 : 6.8 + rand() * 2.8;
      tryPlace(species, 'city_edge', px, pz, height, 7.8);
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Al Basrah Riverbank Palm Oasis Groves (East & West of the City)
  // ---------------------------------------------------------------------------
  const oasisCenters: ReadonlyArray<[number, number, number]> = [
    [-198, 36, 6],
    [-246, 40, 6],
    [-302, 34, 5],
    [-365, 38, 4],
    [-204, -36, 6],
    [-258, -36, 6],
    [-318, -40, 5],
    [-382, -36, 4],
    [198, 36, 6],
    [248, 34, 6],
    [308, 38, 5],
    [372, 36, 4],
    [206, -36, 6],
    [258, -40, 6],
    [318, -34, 5],
    [382, -38, 4],
  ];
  for (const [cx, cz, count] of oasisCenters) {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rand() * 0.8;
      const dist = i === 0 ? rand() * 3 : 5.5 + rand() * 15;
      const x = cx + Math.cos(ang) * dist;
      const z = cz + Math.sin(ang) * dist;
      const isPalm = rand() < 0.7;
      const species: FoliageSpecies = isPalm ? 'palm' : pickTreeSpecies();
      const height = isPalm ? 10.6 + rand() * 5.2 : 6.4 + rand() * 3.2;
      tryPlace(species, 'river_oasis', x, z, height, 6.0);
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Base Perimeter Shelterbelts (Windbreak framing outside Blue & Red fences)
  // ---------------------------------------------------------------------------
  const shelterSides: ReadonlyArray<{ x: number; z: number; count: number; spreadX: number; spreadZ: number }> = [
    // Outside Blue South Base (East flank, away from runway at X=-105)
    { x: 158, z: 382, count: 4, spreadX: 16, spreadZ: 28 },
    { x: 162, z: 448, count: 4, spreadX: 18, spreadZ: 24 },
    { x: -168, z: 382, count: 3, spreadX: 14, spreadZ: 24 },
    { x: -168, z: 456, count: 3, spreadX: 14, spreadZ: 22 },
    // Outside Red North Base (West flank, away from runway at X=+105)
    { x: -158, z: -382, count: 4, spreadX: 16, spreadZ: 28 },
    { x: -162, z: -448, count: 4, spreadX: 18, spreadZ: 24 },
    { x: 168, z: -382, count: 3, spreadX: 14, spreadZ: 24 },
    { x: 168, z: -456, count: 3, spreadX: 14, spreadZ: 22 },
  ];
  for (const s of shelterSides) {
    for (let i = 0; i < s.count; i++) {
      const x = s.x + (rand() - 0.5) * 2 * s.spreadX;
      const z = s.z + (rand() - 0.5) * 2 * s.spreadZ;
      const isPalm = rand() < 0.35;
      const species: FoliageSpecies = isPalm ? 'palm' : pickTreeSpecies();
      const height = isPalm ? 11.0 + rand() * 3.8 : 6.8 + rand() * 3.0;
      tryPlace(species, 'base_shelterbelt', x, z, height, 8.0);
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Desert Dune Wadis & Sparse Outpost Clusters (Natural map-wide framing)
  // ---------------------------------------------------------------------------
  const desertClusters: ReadonlyArray<[number, number, number]> = [
    [-235, 195, 4],
    [-195, 255, 3],
    [225, 195, 4],
    [195, 265, 4],
    [285, 240, 3],
    [-295, 140, 3],
    [295, 140, 3],
    [235, -195, 4],
    [195, -255, 3],
    [-225, -195, 4],
    [-195, -265, 4],
    [-285, -240, 3],
    [295, -140, 3],
    [-295, -140, 3],
    [76, 232, 3],
    [-64, -232, 3],
  ];
  for (const [cx, cz, count] of desertClusters) {
    for (let i = 0; i < count; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = rand() * 18;
      const x = cx + Math.cos(ang) * dist;
      const z = cz + Math.sin(ang) * dist;
      const isPalm = rand() < 0.25;
      const species: FoliageSpecies = isPalm ? 'palm' : pickTreeSpecies();
      const height = isPalm ? 9.8 + rand() * 4.2 : 5.8 + rand() * 3.2;
      tryPlace(species, 'desert_cluster', x, z, height, 7.2);
    }
  }

  const palms = placements.filter((p) => p.species === 'palm');
  const tree1 = placements.filter((p) => p.species === 'tree1');
  const tree2 = placements.filter((p) => p.species === 'tree2');

  return { placements, palms, tree1, tree2 };
}

export { CITY_GRID_HALF_SPAN_Z };
