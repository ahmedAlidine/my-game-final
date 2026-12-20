export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface ClearDayAtmosphereConfig {
  sunPosition: Vec3Tuple;
  sunLightColor: number;
  sunLightIntensity: number;
  skyFillPosition: Vec3Tuple;
  skyFillColor: number;
  skyFillIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  horizonColor: number;
  midSkyColor: number;
  zenithColor: number;
  fogColor: number;
  fogDensity: number;
  fogNear: number;
  fogFar: number;
  toneMappingExposure: number;
}

export const SKY_DOME_RADIUS_M = 450;
export const MAIN_CAMERA_FAR_M = 600;

export const CLEAR_DAY_ATMOSPHERE: ClearDayAtmosphereConfig = {
  // Warm desert directional sun vector generating soft PCF shadows across buildings & barriers
  sunPosition: { x: 65, y: 95, z: 45 },
  sunLightColor: 0xfff2d9,
  sunLightIntensity: 2.15,
  // Subtle opposite cool-haze bounce fill so shadowed facades preserve architectural detail
  skyFillPosition: { x: -72, y: 80, z: 112 },
  skyFillColor: 0xd8d6cf,
  skyFillIntensity: 0.24,
  hemiSkyColor: 0xded7c8,
  hemiGroundColor: 0xa89477,
  hemiIntensity: 0.85,
  horizonColor: 0xd6cbb8,
  midSkyColor: 0xcdc7bb,
  zenithColor: 0xc4c2bd,
  fogColor: 0xd6cbb8,
  fogDensity: 0.0042,
  fogNear: 260,
  fogFar: 960,
  toneMappingExposure: 1.05,
};

export function normalizeVec3(v: Vec3Tuple): Vec3Tuple {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len <= 1e-8) {
    return { x: 0, y: 1, z: 0 };
  }
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function computeLinearFogFactor(
  distanceMeters: number,
  fogNear: number,
  fogFar: number
): number {
  if (fogFar <= fogNear) return distanceMeters >= fogFar ? 1 : 0;
  const t = (distanceMeters - fogNear) / (fogFar - fogNear);
  return Math.max(0, Math.min(1, t));
}

export function computeExp2FogFactor(
  distanceMeters: number,
  density: number
): number {
  const d = Math.max(0, distanceMeters);
  const f = 1 - Math.exp(-(density * d) * (density * d));
  return Math.max(0, Math.min(1, f));
}
