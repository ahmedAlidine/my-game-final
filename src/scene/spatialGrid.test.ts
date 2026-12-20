import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILDING_COLLISION_RADIUS_M,
  PLAYER_STEP_OFFSET_M,
  SPATIAL_QUERY_RADIUS_M,
  WorldSpatialGrid,
} from './spatialGrid';

test('WorldSpatialGrid filters colliders strictly within 60m radius without duplicates', () => {
  const grid = new WorldSpatialGrid();
  assert.equal(SPATIAL_QUERY_RADIUS_M, 60);
  assert.equal(BUILDING_COLLISION_RADIUS_M, 35);
  assert.ok(PLAYER_STEP_OFFSET_M >= 0.3);

  // Near box spanning multiple 25m cells
  const nearBox = { cx: 18, cz: 22, halfW: 12, halfD: 12, rotY: 0 };
  // Edge box just inside 60m
  const edgeBox = { cx: 58, cz: 0, halfW: 1, halfD: 1, rotY: 0 };
  // Far box strictly beyond 60m
  const farBox = { cx: 135, cz: 0, halfW: 2, halfD: 2, rotY: 0 };

  grid.insertBox2D(nearBox);
  grid.insertBox2D(edgeBox);
  grid.insertBox2D(farBox);

  const result = grid.queryBoxes2D(0, 0);
  assert.equal(result.length, 2);
  assert.equal(result.includes(nearBox), true);
  assert.equal(result.includes(edgeBox), true);
  assert.equal(result.includes(farBox), false);

  // Strict 35m building collision optimization ignores buildings beyond 35m
  const within35 = grid.queryBoxes2D(0, 0, BUILDING_COLLISION_RADIUS_M);
  assert.deepEqual(within35, [nearBox]);

  // Re-querying with caller-supplied out array reuses buffer cleanly
  const out: typeof result = [];
  grid.queryBoxes2D(130, 0, 60, out);
  assert.deepEqual(out, [farBox]);
});

test('WorldSpatialGrid supports stair ramp, multi-story floors, and sniper roof surface sampling', () => {
  const grid = new WorldSpatialGrid();
  grid.insertWalkable({
    kind: 'stair',
    minX: 10,
    maxX: 14,
    minZ: 20,
    maxZ: 30,
    yStart: 0,
    yEnd: 4.2,
    rampAxis: 'z',
  });
  grid.insertWalkable({
    kind: 'roof',
    minX: 10,
    maxX: 22,
    minZ: 10,
    maxZ: 20,
    yStart: 4.2,
    yEnd: 4.2,
  });
  grid.insertWalkable({
    kind: 'floor',
    minX: 10,
    maxX: 22,
    minZ: 10,
    maxZ: 20,
    yStart: 0.12,
    yEnd: 0.12,
  });

  const midStair = grid.sampleWalkableSurface(12, 25, 2.0);
  assert.equal(midStair.onStairs, true);
  assert.ok(Math.abs(midStair.y - 2.1) < 0.05);

  const onRoof = grid.sampleWalkableSurface(16, 15, 4.25);
  assert.equal(onRoof.onStairs, false);
  assert.ok(Math.abs(onRoof.y - 4.2) < 0.05);

  // Player on ground floor under the 4.2m roof stays strictly on 0.12m floor without snapping up
  const onGroundFloor = grid.sampleWalkableSurface(16, 15, 0.0);
  assert.ok(Math.abs(onGroundFloor.y - 0.12) < 0.01);
});
