import * as THREE from 'three';
import { groundHeightAt } from './terrain';

export interface DroneLauncherInstance {
  root: THREE.Group;
  position: THREE.Vector3;
  yaw: number;
  maxDrones: number;
  dronesRemaining: number;
  refillSecondsLeft: number;
  setDronesRemaining: (count: number) => void;
  getSlotLaunchTransform: (
    slotIndex: number,
    outPos: THREE.Vector3,
    outDir: THREE.Vector3,
    outQuat: THREE.Quaternion
  ) => void;
  update: (delta: number, elapsed: number) => void;
  dispose: () => void;
}

export interface FlyingDroneModel {
  root: THREE.Group;
  propeller: THREE.Group;
  fpvCameraMount: THREE.Object3D;
  dispose: () => void;
}

function createHazardPadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Reinforced concrete slab base
  ctx.fillStyle = '#474c52';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle concrete grain
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const s = 1 + Math.random() * 2.5;
    const v = 58 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(x, y, s, s);
  }

  // Yellow & black perimeter hazard stripe border
  ctx.save();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#d4a017';
  ctx.strokeRect(10, 10, 236, 236);
  ctx.strokeStyle = '#1d2024';
  ctx.setLineDash([14, 14]);
  ctx.strokeRect(10, 10, 236, 236);
  ctx.restore();

  // Tactical stencil markings
  ctx.fillStyle = 'rgba(230, 234, 240, 0.55)';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('UAV LAUNCH', 128, 48);
  ctx.font = 'bold 16px monospace';
  ctx.fillText('DELTA-3', 128, 222);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Shared procedural Delta-Wing Loitering Munition Drone (approx. 2.1m length, 2.5m wingspan)
 * Oriented with NOSE pointing along -Z so lookAt / camera mount match Three.js convention.
 */
export function buildDeltaWingDroneMesh(
  trackGeo: (g: THREE.BufferGeometry) => THREE.BufferGeometry,
  trackMat: (m: THREE.Material) => THREE.Material
): { group: THREE.Group; propeller: THREE.Group; fpvMount: THREE.Object3D } {
  const group = new THREE.Group();

  const bodyMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0x5f666c, // Tactical matte grey composite
    })
  );
  const darkCarbonMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0x20252a,
    })
  );
  const stripeMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xc2410c, // High-vis orange munition band
    })
  );
  const lensMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0b1d26,
    })
  );

  // 1. Sculpted Delta-Wing Planform (ExtrudeGeometry with subtle bevel)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -1.02); // Nose root (mapped to -Z after rotateX)
  wingShape.lineTo(1.22, 0.72); // Right trailing wingtip
  wingShape.lineTo(0.28, 0.88); // Right engine root
  wingShape.lineTo(-0.28, 0.88); // Left engine root
  wingShape.lineTo(-1.22, 0.72); // Left trailing wingtip
  wingShape.closePath();

  const wingGeo = trackGeo(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.085,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    })
  );
  wingGeo.rotateX(Math.PI / 2);
  wingGeo.translate(0, 0.05, 0);
  const wingMesh = new THREE.Mesh(wingGeo, bodyMat);
  wingMesh.castShadow = false;
  wingMesh.receiveShadow = false;
  group.add(wingMesh);

  // 2. Central Cylindrical Warhead Fuselage & Tapered Nose Cone
  const fuselageGeo = trackGeo(new THREE.CylinderGeometry(0.135, 0.16, 1.55, 14));
  fuselageGeo.rotateX(Math.PI / 2);
  const fuselage = new THREE.Mesh(fuselageGeo, bodyMat);
  fuselage.position.set(0, 0.075, 0.02);
  fuselage.castShadow = false;
  group.add(fuselage);

  const noseGeo = trackGeo(new THREE.ConeGeometry(0.135, 0.44, 14));
  noseGeo.rotateX(-Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, darkCarbonMat);
  nose.position.set(0, 0.075, -0.97);
  group.add(nose);

  // FPV Optical Camera Pod at very tip of nose
  const camPod = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.052, 0.062, 0.09, 12)),
    darkCarbonMat
  );
  camPod.rotation.x = Math.PI / 2;
  camPod.position.set(0, 0.065, -1.16);
  const camLens = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.042, 12)),
    lensMat
  );
  camLens.rotation.y = Math.PI;
  camLens.position.set(0, 0.065, -1.206);
  group.add(camPod, camLens);

  // Warhead orange identification stripe
  const band = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.144, 0.146, 0.11, 14)),
    stripeMat
  );
  band.rotation.x = Math.PI / 2;
  band.position.set(0, 0.075, -0.58);
  group.add(band);

  // 3. Swept Twin Wingtip Winglets (characteristic loitering munition silhouette)
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.42, 0);
  finShape.lineTo(0.28, 0.34);
  finShape.lineTo(0.12, 0.34);
  finShape.closePath();
  const finGeo = trackGeo(
    new THREE.ExtrudeGeometry(finShape, {
      depth: 0.022,
      bevelEnabled: false,
    })
  );
  finGeo.rotateY(-Math.PI / 2);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(finGeo, darkCarbonMat);
    fin.position.set(side * 1.16, 0.06, 0.36);
    fin.castShadow = false;
    group.add(fin);
  }

  // 4. Rear Pusher Motor Housing + Spinning Twin-Blade Propeller
  const motorHousing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.095, 0.145, 0.24, 12)),
    darkCarbonMat
  );
  motorHousing.rotation.x = Math.PI / 2;
  motorHousing.position.set(0, 0.075, 0.89);
  group.add(motorHousing);

  const propeller = new THREE.Group();
  propeller.position.set(0, 0.075, 1.035);
  const hub = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.048, 0.09, 10)),
    darkCarbonMat
  );
  hub.rotation.x = Math.PI / 2;
  propeller.add(hub);

  const bladeMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0x16191d,
    })
  );
  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.075, 0.014));
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  const tipGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.075, 0.016));
  const tipL = new THREE.Mesh(tipGeo, stripeMat);
  tipL.position.x = -0.35;
  const tipR = new THREE.Mesh(tipGeo, stripeMat);
  tipR.position.x = 0.35;
  propeller.add(blade, tipL, tipR);
  group.add(propeller);

  // Subtle dorsal GPS dome
  const gpsDome = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.075, 0.04, 10)),
    darkCarbonMat
  );
  gpsDome.position.set(0, 0.21, -0.1);
  group.add(gpsDome);

  // First-person FPV camera mount right ahead of the nose lens
  const fpvMount = new THREE.Object3D();
  fpvMount.position.set(0, 0.14, -1.26);
  group.add(fpvMount);

  return { group, propeller, fpvMount };
}

export function createFlyingDroneModel(): FlyingDroneModel {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const { group, propeller, fpvMount } = buildDeltaWingDroneMesh(trackGeo, trackMat);
  return {
    root: group,
    propeller,
    fpvCameraMount: fpvMount,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

/**
 * Creates the tactical 3-Drone Delta-Wing Angled Rail Launcher positioned in the base.
 */
export function createDroneLauncher(
  worldX: number,
  worldZ: number,
  yaw: number
): DroneLauncherInstance {
  const root = new THREE.Group();
  const baseY = groundHeightAt(worldX, worldZ);
  root.position.set(worldX, baseY, worldZ);
  root.rotation.y = yaw;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const steelDarkMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0x262c32,
    })
  );
  const steelOliveMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0x454d39,
    })
  );
  const railAlloyMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0x7e8790,
    })
  );
  const pistonChromeMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xd0d6dc,
    })
  );
  const beaconMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.15,
    })
  );

  // 1. Concrete Tactical Pad with Hazard Stripes
  const padTex = createHazardPadTexture();
  texs.push(padTex);
  const padMat = trackMat(
    new THREE.MeshLambertMaterial({
      map: padTex,
    })
  );
  const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.16, 4.6)), padMat);
  pad.position.set(0, 0.08, 0);
  pad.receiveShadow = false;
  root.add(pad);

  // 2. Heavy Base Trailer Chassis & 4 Stabilizer Outriggers
  const chassis = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.2, 0.42, 2.9)),
    steelOliveMat
  );
  chassis.position.set(0, 0.37, 0);
  chassis.castShadow = false;
  chassis.receiveShadow = false;
  root.add(chassis);

  // Side Equipment Generator Box & Status Light
  const ctrlBox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.95, 0.82, 0.65)),
    steelDarkMat
  );
  ctrlBox.position.set(1.55, 0.99, 1.02);
  ctrlBox.castShadow = false;
  root.add(ctrlBox);

  const statusLed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.04)),
    beaconMat
  );
  statusLed.position.set(1.55, 1.24, 1.35);
  root.add(statusLed);

  // Antenna Mast (data-link dish/whip)
  const mast = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.048, 2.6, 8)),
    steelDarkMat
  );
  mast.position.set(1.88, 1.46, 1.08);
  root.add(mast);
  const mastTip = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.075, 10, 10)),
    beaconMat
  );
  mastTip.position.set(1.88, 2.78, 1.08);
  root.add(mastTip);

  // 4 Hydraulic Leveling Outriggers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const arm = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.55, 0.16, 0.22)),
        steelDarkMat
      );
      arm.position.set(sx * 2.25, 0.34, sz * 1.45);
      arm.rotation.y = sx * sz * -0.4;
      const foot = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.24, 10)),
        steelDarkMat
      );
      foot.position.set(sx * 2.45, 0.22, sz * 1.62);
      root.add(arm, foot);
    }
  }

  // 3. Elevated 25-Degree Hydraulic Launch Rack holding 3 Parallel Rails
  const rackPivot = new THREE.Group();
  rackPivot.position.set(0, 0.85, 0.65);
  const LAUNCH_ELEVATION = 0.43; // ~24.6 degrees skyward tilt
  rackPivot.rotation.x = LAUNCH_ELEVATION;
  root.add(rackPivot);

  // Main Cross-Beam Frame
  const frameBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.85, 0.18, 0.26)),
    steelDarkMat
  );
  frameBack.position.set(0, 0.0, 0.45);
  const frameFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.85, 0.18, 0.26)),
    steelDarkMat
  );
  frameFront.position.set(0, 0.0, -1.75);
  rackPivot.add(frameBack, frameFront);

  // Blast Deflector Rear Shield
  const shield = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.9, 0.92, 0.08)),
    steelOliveMat
  );
  shield.position.set(0, 0.35, 0.68);
  shield.rotation.x = -0.25;
  shield.castShadow = false;
  rackPivot.add(shield);

  // Twin Hydraulic Lift Pistons connecting chassis to elevated rack
  for (const px of [-1.45, 1.45]) {
    const cyl = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 1.25, 12)),
      steelDarkMat
    );
    cyl.position.set(px, 0.92, -0.35);
    cyl.rotation.x = -0.34;
    const rod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.85, 10)),
      pistonChromeMat
    );
    rod.position.set(px, 1.28, -0.52);
    rod.rotation.x = -0.34;
    root.add(cyl, rod);
  }

  // 3 Launch Rails + 3 Mounted Delta-Wing Drones (slots: -1.72, 0, +1.72)
  const slotXOffsets = [-1.72, 0, 1.72];
  const slotDrones: THREE.Group[] = [];
  const slotProps: THREE.Group[] = [];
  const slotLaunchOrigins: THREE.Object3D[] = [];

  for (let i = 0; i < 3; i++) {
    const sx = slotXOffsets[i];
    // Twin parallel alloy guide rails
    for (const dx of [-0.14, 0.14]) {
      const rail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.065, 0.11, 2.95)),
        railAlloyMat
      );
      rail.position.set(sx + dx, 0.14, -0.68);
      rail.castShadow = false;
      rackPivot.add(rail);
    }

    // Launch anchor sitting flush atop rail
    const launchAnchor = new THREE.Object3D();
    launchAnchor.position.set(sx, 0.34, -0.78);
    rackPivot.add(launchAnchor);
    slotLaunchOrigins.push(launchAnchor);

    // Mounted Delta-Wing Drone (scaled slightly compact so 3 sit cleanly side by side)
    const { group: droneMesh, propeller } = buildDeltaWingDroneMesh(trackGeo, trackMat);
    droneMesh.scale.setScalar(0.68);
    droneMesh.position.set(sx, 0.34, -0.78);
    rackPivot.add(droneMesh);
    slotDrones.push(droneMesh);
    slotProps.push(propeller);
  }

  const _tmpForward = new THREE.Vector3();
  const state: DroneLauncherInstance = {
    root,
    position: new THREE.Vector3(worldX, baseY, worldZ),
    yaw,
    maxDrones: 3,
    dronesRemaining: 3,
    refillSecondsLeft: 0,
    setDronesRemaining: (count: number) => {
      const clamped = Math.max(0, Math.min(3, count));
      state.dronesRemaining = clamped;
      for (let i = 0; i < 3; i++) {
        slotDrones[i].visible = i < clamped;
      }
      if (clamped > 0) {
        beaconMat.color.setHex(0x22c55e);
        beaconMat.emissive.setHex(0x16a34a);
      } else {
        beaconMat.color.setHex(0xf59e0b);
        beaconMat.emissive.setHex(0xd97706);
      }
    },
    getSlotLaunchTransform: (slotIndex, outPos, outDir, outQuat) => {
      root.updateMatrixWorld(true);
      const anchor = slotLaunchOrigins[Math.max(0, Math.min(2, slotIndex))];
      anchor.getWorldPosition(outPos);
      anchor.getWorldQuaternion(outQuat);
      _tmpForward.set(0, 0, -1).applyQuaternion(outQuat).normalize();
      outDir.copy(_tmpForward);
    },
    update: (delta: number, _elapsed: number) => {
      // Gentle idle propeller spin on loaded drones when battery armed? Keep static until launch!
      if (state.dronesRemaining === 0) {
        if (state.refillSecondsLeft <= 0) {
          state.refillSecondsLeft = 30;
        }
        state.refillSecondsLeft = Math.max(0, state.refillSecondsLeft - delta);
        if (state.refillSecondsLeft <= 0) {
          state.setDronesRemaining(3);
        }
      }
      void slotProps;
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };

  return state;
}
