import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAPTURE_FLAG_CLEAR_ZONES,
  generateSquadFoliageLayout,
  isFoliageSpotClear,
} from './squadFoliageLayout';
import {
  COMPOUND_HALF,
  GRID_COL_CENTERS_X,
  GRID_ROW_CENTERS_Z,
  MAIN_ROAD_HALF_WIDTH,
  NORTHERN_BASE_BOUNDS,
  RIVER_HALF_WIDTH,
  RUNWAY_CENTER_X,
  RUNWAY_HALF_WIDTH,
  SOUTHERN_BASE_BOUNDS,
} from './terrain';

test('generateSquadFoliageLayout is deterministic across calls', () => {
  const a = generateSquadFoliageLayout(20260419);
  const b = generateSquadFoliageLayout(20260419);
  assert.equal(a.placements.length, b.placements.length);
  assert.deepEqual(a.placements, b.placements);
});

test('layout contains realistic mobile-safe counts of palms and both tree variants', () => {
  const layout = generateSquadFoliageLayout();
  assert.ok(layout.palms.length >= 90 && layout.palms.length <= 220, `unexpected palm count: ${layout.palms.length}`);
  assert.ok(layout.tree1.length >= 35 && layout.tree1.length <= 130, `unexpected tree1 count: ${layout.tree1.length}`);
  assert.ok(layout.tree2.length >= 35 && layout.tree2.length <= 130, `unexpected tree2 count: ${layout.tree2.length}`);
  assert.equal(
    layout.placements.length,
    layout.palms.length + layout.tree1.length + layout.tree2.length
  );
});

test('no tree or palm blocks roads, river, bridge, runways, bases, buildings, or capture points', () => {
  const layout = generateSquadFoliageLayout();
  for (const p of layout.placements) {
    assert.ok(Math.abs(p.x) <= 470 && Math.abs(p.z) <= 480, `out of bounds: ${p.x},${p.z}`);
    assert.ok(Math.abs(p.z) >= RIVER_HALF_WIDTH + 0.4, `too close to river water: ${p.x},${p.z}`);
    assert.ok(
      !(Math.abs(p.z) <= 355 && Math.abs(p.x) <= MAIN_ROAD_HALF_WIDTH + 3.0),
      `on main highway: ${p.x},${p.z}`
    );
    assert.ok(
      !(Math.abs(p.x) < 17 && Math.abs(p.z) < 38),
      `blocking bridge approach: ${p.x},${p.z}`
    );
    assert.ok(
      !(Math.abs(p.x) <= 177 && (Math.abs(Math.abs(p.z) - 29.5) <= 5.6 || Math.abs(Math.abs(p.z) - 63.5) <= 4.0 || Math.abs(Math.abs(p.z) - 94.5) <= 4.0)),
      `on cross avenue: ${p.x},${p.z}`
    );
    assert.ok(
      !(p.x >= SOUTHERN_BASE_BOUNDS.minX && p.x <= SOUTHERN_BASE_BOUNDS.maxX && p.z >= SOUTHERN_BASE_BOUNDS.minZ && p.z <= SOUTHERN_BASE_BOUNDS.maxZ),
      `inside southern base: ${p.x},${p.z}`
    );
    assert.ok(
      !(p.x >= NORTHERN_BASE_BOUNDS.minX && p.x <= NORTHERN_BASE_BOUNDS.maxX && p.z >= NORTHERN_BASE_BOUNDS.minZ && p.z <= NORTHERN_BASE_BOUNDS.maxZ),
      `inside northern base: ${p.x},${p.z}`
    );
    assert.ok(
      !(Math.abs(p.x - RUNWAY_CENTER_X) <= RUNWAY_HALF_WIDTH + 24 && p.z >= 210),
      `in southern runway approach: ${p.x},${p.z}`
    );
    assert.ok(
      !(Math.abs(p.x + RUNWAY_CENTER_X) <= RUNWAY_HALF_WIDTH + 24 && p.z <= -210),
      `in northern runway approach: ${p.x},${p.z}`
    );
    for (const cz of CAPTURE_FLAG_CLEAR_ZONES) {
      assert.ok(Math.hypot(p.x - cz.x, p.z - cz.z) >= cz.radius - 0.01, `inside capture point: ${p.x},${p.z}`);
    }
    for (const rZ of GRID_ROW_CENTERS_Z) {
      for (const cX of GRID_COL_CENTERS_X) {
        if ((cX === -52.5 && rZ === 79) || (cX === 52.5 && rZ === -79)) continue;
        assert.ok(
          !(Math.abs(p.x - cX) <= COMPOUND_HALF + 1.5 && Math.abs(p.z - rZ) <= COMPOUND_HALF + 1.5),
          `inside compound (${cX},${rZ}): ${p.x},${p.z}`
        );
      }
    }
  }

  // Spot check minimum trunk spacing (no overlapping stacked trees)
  for (let i = 0; i < layout.placements.length; i++) {
    for (let j = i + 1; j < layout.placements.length; j++) {
      const a = layout.placements[i];
      const b = layout.placements[j];
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(dist >= 4.0, `overlapping trunks (${a.x},${a.z}) and (${b.x},${b.z}) dist=${dist.toFixed(2)}`);
    }
  }
});

test('layout populates all Squad biome zones across city and map', () => {
  const layout = generateSquadFoliageLayout();
  const zones = new Set(layout.placements.map((p) => p.zone));
  for (const expected of [
    'riverfront',
    'mosque_plaza',
    'water_tower_park',
    'highway_boulevard',
    'city_edge',
    'river_oasis',
    'base_shelterbelt',
    'desert_cluster',
  ] as const) {
    assert.ok(zones.has(expected), `missing Squad zone: ${expected}`);
  }
  assert.equal(isFoliageSpotClear(0, 0), false);
  assert.equal(isFoliageSpotClear(0, 200), false);
  assert.equal(isFoliageSpotClear(21.5, 48), false);
  assert.equal(isFoliageSpotClear(-105, 420), false);
});
