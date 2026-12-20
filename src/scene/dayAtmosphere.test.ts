import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLEAR_DAY_ATMOSPHERE,
  MAIN_CAMERA_FAR_M,
  SKY_DOME_RADIUS_M,
  computeExp2FogFactor,
  normalizeVec3,
} from './dayAtmosphere.ts';

test('clear day sun direction normalizes from (65, 95, 45) desert vector', () => {
  const dir = normalizeVec3(CLEAR_DAY_ATMOSPHERE.sunPosition);
  const mag = Math.hypot(dir.x, dir.y, dir.z);
  assert.ok(Math.abs(mag - 1) < 1e-6);
  assert.equal(CLEAR_DAY_ATMOSPHERE.sunPosition.x, 65);
  assert.equal(CLEAR_DAY_ATMOSPHERE.sunPosition.y, 95);
  assert.equal(CLEAR_DAY_ATMOSPHERE.sunPosition.z, 45);
});

test('desert FogExp2 stays crisp close up and blends seamlessly into distant horizon', () => {
  const { fogColor, horizonColor, midSkyColor, zenithColor, fogDensity } =
    CLEAR_DAY_ATMOSPHERE;
  assert.equal(fogColor, 0xd6cbb8);
  assert.equal(horizonColor, 0xd6cbb8);
  assert.equal(midSkyColor, 0xcdc7bb);
  assert.equal(zenithColor, 0xc4c2bd);
  assert.equal(fogDensity, 0.0042);
  assert.equal(SKY_DOME_RADIUS_M, 450);
  assert.equal(MAIN_CAMERA_FAR_M, 600);
  assert.ok(SKY_DOME_RADIUS_M < MAIN_CAMERA_FAR_M);
  assert.equal(computeExp2FogFactor(0, fogDensity), 0);
  const midRange = computeExp2FogFactor(180, fogDensity);
  assert.ok(midRange > 0.38 && midRange < 0.5);
  const farRange = computeExp2FogFactor(600, fogDensity);
  assert.ok(farRange > 0.99);
});

test('warm directional sun and hemisphere sky/sand fill match desert palette', () => {
  assert.equal(CLEAR_DAY_ATMOSPHERE.sunLightColor, 0xfff2d9);
  assert.equal(CLEAR_DAY_ATMOSPHERE.sunLightIntensity, 2.15);
  assert.equal(CLEAR_DAY_ATMOSPHERE.hemiSkyColor, 0xded7c8);
  assert.equal(CLEAR_DAY_ATMOSPHERE.hemiGroundColor, 0xa89477);
  assert.equal(CLEAR_DAY_ATMOSPHERE.hemiIntensity, 0.85);
  assert.equal(CLEAR_DAY_ATMOSPHERE.toneMappingExposure, 1.05);
});
