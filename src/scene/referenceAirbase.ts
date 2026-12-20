import * as THREE from 'three';
import {
  BoxCollider2D,
  CampAssetPalette,
  SolidBox3D,
  buildSandbagWall,
  registerBoxOBB,
} from './campAssets';

function createHescoCanvasTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Earth-filled geotextile sandbag core (#9E8E72 / #B2A082)
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#B5A386');
  g.addColorStop(0.5, '#A08F72');
  g.addColorStop(1, '#8C7C62');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Subtle vertical soil seam grain
  ctx.fillStyle = 'rgba(74, 64, 51, 0.14)';
  for (let i = 0; i < 160; i++) {
    const rx = (i * 47) % s;
    const ry = (i * 73) % s;
    ctx.fillRect(rx, ry, 3, 2);
  }

  // Welded steel wire-mesh cage grid
  ctx.strokeStyle = 'rgba(54, 52, 46, 0.62)';
  ctx.lineWidth = 2.2;
  const step = s / 6;
  for (let i = 0; i <= 6; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(s, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createCamoNetTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#5C6344';
  ctx.fillRect(0, 0, s, s);
  const colors = ['#4B5237', '#6E7452', '#7A6D54', '#40452E'];
  for (let i = 0; i < 90; i++) {
    const x = (i * 37) % s;
    const y = (i * 61) % s;
    const w = 10 + (i % 14);
    const h = 8 + ((i * 3) % 12);
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.72;
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(42, 44, 34, 0.35)';
  ctx.lineWidth = 1.5;
  for (let p = 0; p < s; p += 16) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(s, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export interface ReferenceAirbaseFortificationsHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Exact replica of the reference desert military airbase compound:
 * - Perimeter concrete T-Walls topped with coiled concertina razor wire
 * - HESCO earth-filled gabion bastion lines & front-corner sandbag MG nest w/ camo netting
 * - Main gate with Jersey barriers, guard booth, yellow control box, boom barrier & lamp pole
 * - 19m galvanized steel communications lattice mast w/ 6 microwave dishes, shack & 3 sat dishes
 * - Inner motor-pool & tank bay blast T-Wall dividers
 * - East-side military crate/pallet supply yard & camo-netted shelter
 * - Ground support GPU carts near the parked F-16 fighter jets
 */
export function buildReferenceAirbaseFortifications(
  p: CampAssetPalette,
  boxColliders: BoxCollider2D[],
  bulletBoxes: SolidBox3D[],
  mirrorZ = false
): ReferenceAirbaseFortificationsHandle {
  const group = new THREE.Group();
  const s = mirrorZ ? -1 : 1;

  const extraGeos: THREE.BufferGeometry[] = [];
  const extraMats: THREE.Material[] = [];
  const extraTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    extraGeos.push(g);
    p.trackGeo(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    extraMats.push(m);
    p.trackMat(m);
    return m;
  };

  const hescoTex = createHescoCanvasTexture();
  if (hescoTex) extraTexs.push(hescoTex);
  const hescoMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: hescoTex ? 0xffffff : 0xa08f72,
      map: hescoTex,
    })
  );
  const hescoTopMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xb29e7f,
    })
  );
  const wireMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x5c5b57,
    })
  );
  const camoTex = createCamoNetTexture();
  if (camoTex) extraTexs.push(camoTex);
  const camoNetMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: camoTex ? 0xffffff : 0x5c6344,
      map: camoTex,
      side: THREE.DoubleSide,
    })
  );
  const steelMastMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0x7b7c77,
    })
  );
  const dishWhiteMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0xd8d3c8,
    })
  );
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b2f }));
  const lampGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff0c8 }));
  const yellowBoxMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xd19a28 }));
  const cartWhiteMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xc8c3b8 }));
  const sandbagBeigeMat = trackMat(new THREE.MeshLambertMaterial({ color: 0xb29f81 }));
  const crateOliveMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x5c6344 }));
  const crateTanMat = trackMat(new THREE.MeshLambertMaterial({ color: 0x9e8e72 }));

  const transformCoord = (x: number, z: number): [number, number] => [x * s, z * s];

  // Helper: Concrete T-Wall segment with top concertina razor wire coil & earthy #4A4033 contact shadow
  const addTWallRun = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    height = 3.1,
    withRazorWire = true,
    registerCollision = true
  ) => {
    const [tax, taz] = transformCoord(ax, az);
    const [tbx, tbz] = transformCoord(bx, bz);
    const cx = (tax + tbx) * 0.5;
    const cz = (taz + tbz) * 0.5;
    const dx = tbx - tax;
    const dz = tbz - taz;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const yaw = Math.atan2(-dz, dx);

    const segGrp = new THREE.Group();
    segGrp.position.set(cx, 0, cz);
    segGrp.rotation.y = yaw;

    // Wide flared concrete footing
    const foot = new THREE.Mesh(
      p.trackGeo(new THREE.BoxGeometry(len, 0.34, 1.15)),
      p.concreteMat
    );
    foot.position.y = 0.17;
    segGrp.add(foot);

    // Tall vertical blast slab
    const slab = new THREE.Mesh(
      p.trackGeo(new THREE.BoxGeometry(len, height - 0.2, 0.42)),
      p.concreteMat
    );
    slab.position.y = 0.2 + (height - 0.2) * 0.5;
    segGrp.add(slab);

    // Top weathered concrete cap
    const cap = new THREE.Mesh(
      p.trackGeo(new THREE.BoxGeometry(len + 0.04, 0.14, 0.52)),
      p.sandbagMat
    );
    cap.position.y = height - 0.04;
    segGrp.add(cap);

    // Precast panel vertical seams every ~3.2m
    const panels = Math.max(1, Math.floor(len / 3.2));
    if (panels > 1) {
      const seamGeo = p.trackGeo(new THREE.BoxGeometry(0.06, height - 0.1, 0.48));
      for (let i = 1; i < panels; i++) {
        const seam = new THREE.Mesh(seamGeo, p.gunmetal);
        seam.position.set(-len * 0.5 + (len * i) / panels, height * 0.5, 0);
        segGrp.add(seam);
      }
    }

    // Lightweight triple-strand concertina barrier rail (zero wireframe lag on mobile)
    if (withRazorWire) {
      const wireRailGeo = trackGeo(new THREE.BoxGeometry(len, 0.045, 0.045));
      for (const [wy, wz] of [
        [height + 0.18, -0.14],
        [height + 0.42, 0.0],
        [height + 0.62, 0.14],
      ] as const) {
        const rail = new THREE.Mesh(wireRailGeo, wireMat);
        rail.position.set(0, wy, wz);
        segGrp.add(rail);
      }

      // Angled metal Y-stakes holding the barrier wires
      const stakeGeo = p.trackGeo(new THREE.BoxGeometry(0.06, 0.72, 0.06));
      const stakeCount = Math.max(2, Math.floor(len / 5.5) + 1);
      for (let i = 0; i < stakeCount; i++) {
        const lx = -len * 0.5 + (len * i) / Math.max(1, stakeCount - 1);
        const stake = new THREE.Mesh(stakeGeo, p.gunmetal);
        stake.position.set(lx, height + 0.3, 0);
        stake.rotation.x = 0.22;
        segGrp.add(stake);
      }
    }

    group.add(segGrp);

    if (registerCollision) {
      registerBoxOBB(boxColliders, bulletBoxes, cx, height * 0.5, cz, len, height, 0.9, yaw, false);
    }
  };

  // Helper: HESCO bastion earth-filled wire cage line
  const addHescoLine = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    size = 1.9,
    height = 2.05
  ) => {
    const [tax, taz] = transformCoord(ax, az);
    const [tbx, tbz] = transformCoord(bx, bz);
    const cx = (tax + tbx) * 0.5;
    const cz = (taz + tbz) * 0.5;
    const dx = tbx - tax;
    const dz = tbz - taz;
    const len = Math.hypot(dx, dz);
    const count = Math.max(1, Math.round(len / size));
    const yaw = Math.atan2(-dz, dx);

    const lineGrp = new THREE.Group();
    lineGrp.position.set(cx, 0, cz);
    lineGrp.rotation.y = yaw;

    const unitGeo = p.trackGeo(new THREE.BoxGeometry(size * 0.96, height, size * 0.92));
    const capGeo = p.trackGeo(new THREE.BoxGeometry(size * 0.9, 0.14, size * 0.86));
    for (let i = 0; i < count; i++) {
      const lx = -len * 0.5 + (i + 0.5) * (len / count);
      const cell = new THREE.Mesh(unitGeo, hescoMat);
      cell.position.set(lx, height * 0.5, 0);
      const top = new THREE.Mesh(capGeo, hescoTopMat);
      top.position.set(lx, height + 0.04, 0);
      lineGrp.add(cell, top);
    }

    group.add(lineGrp);
    registerBoxOBB(boxColliders, bulletBoxes, cx, height * 0.5, cz, len, height, size, yaw, false);
  };

  // Helper: Concrete Jersey road barrier
  const addJerseyBarrier = (x: number, z: number, yaw = 0, len = 3.2) => {
    const [tx, tz] = transformCoord(x, z);
    const ry = yaw + (mirrorZ ? Math.PI : 0);
    const jGrp = new THREE.Group();
    jGrp.position.set(tx, 0, tz);
    jGrp.rotation.y = ry;
    const base = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(len, 0.42, 0.68)), p.concreteMat);
    base.position.y = 0.21;
    const top = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(len, 0.62, 0.32)), p.concreteMat);
    top.position.y = 0.72;
    jGrp.add(base, top);
    group.add(jGrp);
    registerBoxOBB(boxColliders, bulletBoxes, tx, 0.52, tz, len, 1.05, 0.7, ry, false);
  };

  // =========================================================================
  // 1. OUTER FORTIFIED PERIMETER T-WALLS + CONCERTINA RAZOR WIRE
  //    Main compound x: [-94, +50], z: [352, 462]; Runway flank x = -120
  // =========================================================================
  // North wall (faces city / highway), leaving 16m main gate opening at x ∈ [-8, +8]
  addTWallRun(-94, 352, -8, 352, 3.15, true);
  addTWallRun(8, 352, 50, 352, 3.15, true);
  // East perimeter wall (behind helipad, tanks & crate yard)
  addTWallRun(50, 352, 50, 462, 3.15, true);
  // South back perimeter wall (behind comms tower & parked jets)
  addTWallRun(-94, 462, 50, 462, 3.15, true);
  // West runway outer perimeter wall (along far west side of runway, leaving ends clear for F-16 takeoff)
  addTWallRun(-120, 368, -120, 456, 3.15, true);

  // HESCO Bastion outer armor rings (exact match to photo front-gate, runway tower & bunker corners)
  addHescoLine(-22, 350.0, -8.8, 350.0, 1.85, 2.05);
  addHescoLine(8.8, 350.0, 26, 350.0, 1.85, 2.05);
  addHescoLine(41, 460.0, 50.5, 460.0, 1.85, 2.15);
  addHescoLine(51.4, 449, 51.4, 460.5, 1.85, 2.15);
  addHescoLine(-122.4, 448, -122.4, 461, 1.85, 2.0);
  addHescoLine(-122.4, 359, -122.4, 370, 1.85, 2.0);

  // =========================================================================
  // 2. MAIN GATE CHECKPOINT (Jersey barriers, guard booth, yellow box, boom, lamp pole)
  // =========================================================================
  addJerseyBarrier(-11.2, 344.2, 0.08, 3.4);
  addJerseyBarrier(11.2, 344.2, -0.08, 3.4);

  // Small concrete sentry/guard booth right inside the gate
  {
    const [gx, gz] = transformCoord(8.6, 355.6);
    const booth = new THREE.Group();
    booth.position.set(gx, 0, gz);
    booth.rotation.y = mirrorZ ? Math.PI : 0;
    const body = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(2.35, 2.55, 2.35)), p.concreteMat);
    body.position.y = 1.275;
    const win = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(1.75, 0.72, 2.4)), p.canopyGlass);
    win.position.y = 1.72;
    const winX = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(2.4, 0.72, 1.75)), p.canopyGlass);
    winX.position.y = 1.72;
    const roof = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(2.75, 0.2, 2.75)), p.hangarRib);
    roof.position.y = 2.64;
    booth.add(body, win, winX, roof);
    group.add(booth);
    registerBoxOBB(boxColliders, bulletBoxes, gx, 1.32, gz, 2.45, 2.65, 2.45, 0, false);

    // Yellow automated gate control box beside left/right gate pillar
    const [yx, yz] = transformCoord(6.8, 352.9);
    const ctrlBox = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(0.55, 1.28, 0.55)), yellowBoxMat);
    ctrlBox.position.set(yx, 0.64, yz);
    group.add(ctrlBox);

    // Tall airfield gate street light pole
    const [lx, lz] = transformCoord(-8.8, 355.4);
    const pole = new THREE.Mesh(p.trackGeo(new THREE.CylinderGeometry(0.08, 0.13, 8.2, 7)), steelMastMat);
    pole.position.set(lx, 4.1, lz);
    const arm = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(1.6, 0.1, 0.1)), steelMastMat);
    arm.position.set(lx + 0.7 * s, 8.1, lz);
    const lamp = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(0.55, 0.14, 0.32)), lampGlowMat);
    lamp.position.set(lx + 1.35 * s, 8.0, lz);
    group.add(pole, arm, lamp);
  }

  // =========================================================================
  // 3. SANDBAG MG BUNKER W/ CAMO NET CANOPY (South-East Front-Right Corner)
  // =========================================================================
  {
    const [bx, bz] = transformCoord(43.5, 455.2);
    const bunker = new THREE.Group();
    bunker.position.set(bx, 0, bz);
    bunker.rotation.y = mirrorZ ? Math.PI : 0;

    // Concrete platform base + stacked sandbag parapet walls
    const pad = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(6.2, 0.25, 6.2)), p.concreteMat);
    pad.position.y = 0.125;
    bunker.add(pad);

    const wN = buildSandbagWall(p, 5.4, 1.15);
    wN.position.set(0, 0.24, -2.55);
    const wW = buildSandbagWall(p, 5.4, 1.15);
    wW.rotation.y = Math.PI * 0.5;
    wW.position.set(-2.55, 0.24, 0);
    const wE = buildSandbagWall(p, 5.4, 1.15);
    wE.rotation.y = Math.PI * 0.5;
    wE.position.set(2.55, 0.24, 0);
    bunker.add(wN, wW, wE);

    // Extra sandbag shoulder blocks
    const bagGeo = p.trackGeo(new THREE.BoxGeometry(0.95, 0.42, 0.55));
    for (let i = -2; i <= 2; i++) {
      const b1 = new THREE.Mesh(bagGeo, sandbagBeigeMat);
      b1.position.set(i * 1.0, 1.48, -2.55);
      bunker.add(b1);
    }

    // 4 steel support poles & overhead camo netting canopy
    const pGeo = p.trackGeo(new THREE.CylinderGeometry(0.06, 0.075, 3.1, 6));
    for (const px of [-2.4, 2.4]) {
      for (const pz of [-2.4, 2.4]) {
        const post = new THREE.Mesh(pGeo, p.woodTimber);
        post.position.set(px, 1.75, pz);
        bunker.add(post);
      }
    }
    const canopy = new THREE.Mesh(p.trackGeo(new THREE.PlaneGeometry(5.6, 5.6)), camoNetMat);
    canopy.rotation.x = -Math.PI * 0.5 + 0.05;
    canopy.position.y = 3.28;
    bunker.add(canopy);
    // Draped side skirts on camo net
    const skirt = new THREE.Mesh(p.trackGeo(new THREE.PlaneGeometry(5.6, 0.65)), camoNetMat);
    skirt.position.set(0, 2.95, -2.78);
    bunker.add(skirt);

    group.add(bunker);
    registerBoxOBB(boxColliders, bulletBoxes, bx, 0.9, bz - 2.55 * s, 5.6, 1.8, 0.8, 0, false);
    registerBoxOBB(boxColliders, bulletBoxes, bx - 2.55 * s, 0.9, bz, 0.8, 1.8, 5.6, 0, false);
  }

  // =========================================================================
  // 4. INNER BLAST T-WALL DIVIDERS (Humvee rows & Tank row — exact photo bays!)
  // =========================================================================
  // Behind Humvee Row A (north edge of Humvee outer bay)
  addTWallRun(-52, 366.5, -25.5, 366.5, 2.2, false);
  // Divider separating Humvee Row A and Humvee Row B
  addTWallRun(-71, 383.5, -39, 383.5, 2.25, false);
  // Short wing flank on west side of Humvee bay
  addTWallRun(-71, 383.5, -71, 398, 2.25, false);
  // East blast T-Wall backing the 3 M1 Abrams tanks
  addTWallRun(33.5, 368.5, 33.5, 399.5, 2.4, false);
  addTWallRun(16, 368.5, 33.5, 368.5, 2.4, false);
  addTWallRun(21, 399.5, 33.5, 399.5, 2.4, false);

  // =========================================================================
  // 5. COMMUNICATIONS LATTICE TOWER, MICROWAVE DISHES, SHACK & 3 SAT DISHES
  // =========================================================================
  {
    const [tx, tz] = transformCoord(-36, 450);
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);

    const towerH = 19.5;
    const baseHalf = 1.65;
    const topHalf = 0.48;
    const legGeo = p.trackGeo(new THREE.CylinderGeometry(0.06, 0.11, towerH + 0.5, 6));
    const corners: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (const [cx, cz] of corners) {
      const pBot = new THREE.Vector3(cx * baseHalf, 0, cz * baseHalf);
      const pTop = new THREE.Vector3(cx * topHalf, towerH, cz * topHalf);
      const mid = pBot.clone().add(pTop).multiplyScalar(0.5);
      const leg = new THREE.Mesh(legGeo, steelMastMat);
      leg.position.copy(mid);
      leg.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        pTop.clone().sub(pBot).normalize()
      );
      tower.add(leg);
    }

    // Horizontal rings & X-brace bars up the lattice tower
    const tiers = 7;
    for (let t = 1; t <= tiers; t++) {
      const frac = t / tiers;
      const y = frac * towerH;
      const half = THREE.MathUtils.lerp(baseHalf, topHalf, frac);
      const ringGeo = p.trackGeo(new THREE.BoxGeometry(half * 2, 0.09, 0.09));
      for (const side of [-1, 1]) {
        const bZ = new THREE.Mesh(ringGeo, steelMastMat);
        bZ.position.set(0, y, side * half);
        const bX = new THREE.Mesh(ringGeo, steelMastMat);
        bX.rotation.y = Math.PI * 0.5;
        bX.position.set(side * half, y, 0);
        tower.add(bZ, bX);
      }
    }

    // Upper mast whip & red aviation warning beacon
    const whip = new THREE.Mesh(p.trackGeo(new THREE.CylinderGeometry(0.03, 0.05, 4.8, 6)), steelMastMat);
    whip.position.y = towerH + 2.4;
    const beacon = new THREE.Mesh(p.trackGeo(new THREE.SphereGeometry(0.16, 8, 8)), beaconMat);
    beacon.position.y = towerH + 4.85;
    tower.add(whip, beacon);

    // 6 white microwave drum dish antennas mounted along the mast
    const drumConfigs: Array<[number, number, number, number]> = [
      [8.5, 0.9, 1.0, 0.52],
      [10.2, -2.1, 0.9, 0.48],
      [12.4, 2.3, 0.8, 0.62],
      [14.1, 0.1, 0.72, 0.56],
      [16.0, -1.2, 0.62, 0.46],
      [17.8, 1.5, 0.54, 0.4],
    ];
    for (const [dy, az, radial, rad] of drumConfigs) {
      const dish = new THREE.Mesh(
        p.trackGeo(new THREE.CylinderGeometry(rad, rad * 0.82, 0.24, 12)).rotateX(Math.PI * 0.5),
        dishWhiteMat
      );
      dish.position.set(Math.sin(az) * radial, dy, Math.cos(az) * radial);
      dish.rotation.y = az;
      tower.add(dish);
    }

    group.add(tower);
    registerBoxOBB(boxColliders, bulletBoxes, tx, 2.5, tz, 3.5, 5.0, 3.5, 0, true);

    // Beige communications equipment shack right beside the tower
    const [sx, sz] = transformCoord(-42.5, 451.5);
    const shack = new THREE.Group();
    shack.position.set(sx, 0, sz);
    const body = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(5.2, 2.7, 3.0)), p.oliveMetal);
    body.position.y = 1.35;
    const roof = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(5.4, 0.16, 3.2)), p.hangarRib);
    roof.position.y = 2.76;
    const ac = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(0.95, 0.65, 0.55)), dishWhiteMat);
    ac.position.set(2.0, 1.85, -1.6);
    shack.add(body, roof, ac);
    group.add(shack);
    registerBoxOBB(boxColliders, bulletBoxes, sx, 1.4, sz, 5.4, 2.8, 3.2, 0, true);

    // 3 parabolic satellite dishes on steel pedestals beside comms shack
    const satCoords: Array<[number, number, number]> = [
      [-50.5, 449.5, 0.5],
      [-56.2, 446.8, 0.85],
      [-28.5, 449.2, -0.45],
    ];
    for (const [dx, dz, yaw] of satCoords) {
      const [tdx, tdz] = transformCoord(dx, dz);
      const dishGrp = new THREE.Group();
      dishGrp.position.set(tdx, 0, tdz);
      dishGrp.rotation.y = yaw + (mirrorZ ? Math.PI : 0);
      const ped = new THREE.Mesh(p.trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 1.8, 8)), steelMastMat);
      ped.position.y = 0.9;
      const bowl = new THREE.Mesh(
        p.trackGeo(new THREE.CylinderGeometry(1.42, 0.28, 0.52, 12)),
        dishWhiteMat
      );
      bowl.position.set(0, 2.15, 0.25);
      bowl.rotation.x = 0.92;
      const feed = new THREE.Mesh(p.trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 1.15, 5)), steelMastMat);
      feed.position.set(0, 2.48, 0.62);
      feed.rotation.x = 0.92;
      dishGrp.add(ped, bowl, feed);
      group.add(dishGrp);
      registerBoxOBB(boxColliders, bulletBoxes, tdx, 1.4, tdz, 2.2, 2.8, 2.2, 0, true);
    }
  }

  // =========================================================================
  // 6. GROUND SUPPORT GPU CARTS & UTILITY TRAILERS NEAR PARKED F-16 JETS
  // =========================================================================
  const cartSpots: Array<[number, number, number]> = [
    [-65, 415, 0.35],
    [-47, 419, -0.2],
    [-29, 423, 0.1],
    [-12, 434, 0.6],
  ];
  for (const [cx, cz, yaw] of cartSpots) {
    const [tcx, tcz] = transformCoord(cx, cz);
    const cg = new THREE.Group();
    cg.position.set(tcx, 0, tcz);
    cg.rotation.y = yaw;
    const body = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(1.3, 1.15, 2.0)), cartWhiteMat);
    body.position.y = 0.72;
    const trim = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(1.34, 0.22, 2.04)), p.hangarRib);
    trim.position.y = 0.32;
    const wGeo = p.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 8)).rotateZ(Math.PI * 0.5);
    for (const wx of [-0.66, 0.66]) {
      for (const wz of [-0.65, 0.65]) {
        const w = new THREE.Mesh(wGeo, p.rubberTire);
        w.position.set(wx, 0.24, wz);
        cg.add(w);
      }
    }
    cg.add(body, trim);
    group.add(cg);
    registerBoxOBB(boxColliders, bulletBoxes, tcx, 0.68, tcz, 1.4, 1.35, 2.1, yaw, true);
  }

  // =========================================================================
  // 7. EAST-SIDE SUPPLY CRATE YARD & CAMO SHELTER (near helipad & watchtower)
  // =========================================================================
  {
    const [yx, yz] = transformCoord(42.5, 438.5);
    const yard = new THREE.Group();
    yard.position.set(yx, 0, yz);
    yard.rotation.y = mirrorZ ? Math.PI : 0;

    // Stacked cargo crates & tarp-covered supply pallets
    const stacks: Array<[number, number, number, number, number, THREE.Material]> = [
      [-1.8, -4.0, 2.2, 1.45, 1.8, crateOliveMat],
      [-1.8, -1.6, 2.0, 1.25, 2.1, crateTanMat],
      [0.8, -3.2, 2.4, 1.6, 2.2, crateTanMat],
      [1.2, -0.5, 2.1, 1.1, 1.7, crateOliveMat],
      [0.6, 2.4, 2.6, 1.35, 2.0, crateOliveMat],
      [-1.9, 2.2, 1.9, 1.5, 1.9, crateTanMat],
      [1.4, 5.2, 2.3, 1.25, 2.2, crateOliveMat],
    ];
    for (const [lx, lz, w, h, d, m] of stacks) {
      const box = new THREE.Mesh(p.trackGeo(new THREE.BoxGeometry(w, h, d)), m);
      box.position.set(lx, h * 0.5, lz);
      yard.add(box);
      registerBoxOBB(
        boxColliders,
        bulletBoxes,
        yx + lx * s,
        h * 0.5,
        yz + lz * s,
        w,
        h,
        d,
        0,
        true
      );
    }

    // Small camo-netted open storage canopy above rear crate bay
    const postGeo = p.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 3.0, 6));
    for (const px of [-3.2, 3.2]) {
      for (const pz of [-5.4, 0.6]) {
        const post = new THREE.Mesh(postGeo, p.woodTimber);
        post.position.set(px, 1.5, pz);
        yard.add(post);
      }
    }
    const net = new THREE.Mesh(p.trackGeo(new THREE.PlaneGeometry(7.0, 6.6)), camoNetMat);
    net.rotation.x = -Math.PI * 0.5 + 0.03;
    net.position.set(0, 3.02, -2.4);
    yard.add(net);

    group.add(yard);
  }

  const update = (elapsed: number) => {
    const blink = Math.sin(elapsed * 3.8) > 0.5;
    beaconMat.color.setHex(blink ? 0xff3b2f : 0x4d1814);
  };

  return {
    group,
    update,
    dispose: () => {
      for (let i = 0; i < extraTexs.length; i++) extraTexs[i].dispose();
    },
  };
}
