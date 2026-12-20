import * as THREE from 'three';
import {
  RUNWAY_CENTER_X,
  RUNWAY_CENTER_Z,
  RUNWAY_HALF_LENGTH,
  RUNWAY_HALF_WIDTH,
} from './terrain';
import { applySquadSurfaceShader } from './worldTextures';

function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface ConcretePadSpec {
  cx: number;
  cz: number;
  w: number;
  d: number;
  withBayLines?: boolean;
}

export const HELIPAD_CENTER_X = 22.0;
export const HELIPAD_CENTER_Z = 424.0;
export const HELIPAD_SIZE = 24.0;

export const MOTOR_POOL_CONCRETE_PADS: ReadonlyArray<ConcretePadSpec> = [
  // Main gate paved approach connecting highway x=0, z=348 cleanly onto the apron
  { cx: 0, cz: 353, w: 16, d: 11, withBayLines: false },
  // Runway-to-apron taxiway connector linking runway edge x=-96 to main apron x=-92
  { cx: -94, cz: 392, w: 6, d: 18, withBayLines: false },
  { cx: -94, cz: 424, w: 6, d: 18, withBayLines: false },
];

export const HANGAR_APRON_BOUNDS = {
  minX: -92.0,
  maxX: 48.0,
  minZ: 358.0,
  maxZ: 456.0,
};

function isPavedAirfieldPointSingle(x: number, z: number): boolean {
  if (
    Math.abs(x - RUNWAY_CENTER_X) <= RUNWAY_HALF_WIDTH + 1.4 &&
    Math.abs(z - RUNWAY_CENTER_Z) <= RUNWAY_HALF_LENGTH + 5.5
  ) {
    return true;
  }
  if (
    x >= HANGAR_APRON_BOUNDS.minX - 0.6 &&
    x <= HANGAR_APRON_BOUNDS.maxX + 0.6 &&
    z >= HANGAR_APRON_BOUNDS.minZ - 0.6 &&
    z <= HANGAR_APRON_BOUNDS.maxZ + 0.6
  ) {
    return true;
  }
  for (let i = 0; i < MOTOR_POOL_CONCRETE_PADS.length; i++) {
    const p = MOTOR_POOL_CONCRETE_PADS[i];
    if (Math.abs(x - p.cx) <= p.w * 0.5 + 0.5 && Math.abs(z - p.cz) <= p.d * 0.5 + 0.5) {
      return true;
    }
  }
  return false;
}

export function isPavedAirfieldPoint(x: number, z: number): boolean {
  return isPavedAirfieldPointSingle(x, z) || isPavedAirfieldPointSingle(-x, -z);
}

function buildRunwayAsphaltTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const W = 512;
  const H = 2048;
  const rand = createSeededRandom(16036);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const ctx = albedoCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = W;
  heightCanvas.height = H;
  const hCtx = heightCanvas.getContext('2d')!;

  // Weathered dark Eastern European airfield asphalt (#3b3f42)
  ctx.fillStyle = '#3b3f42';
  ctx.fillRect(0, 0, W, H);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, W, H);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 0.8 + rand() * 2.2;
    const shade = 48 + Math.floor(rand() * 26);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 4})`;
    ctx.fillRect(x, y, r, r);

    const hVal = 96 + Math.floor(rand() * 72);
    hCtx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
    hCtx.fillRect(x, y, r, r);
  }

  for (let s = 0; s < 32; s++) {
    const sx = rand() * W;
    const sy = rand() * H;
    const sw = 28 + rand() * 68;
    const sh = 60 + rand() * 190;
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, Math.max(sw, sh) * 0.6);
    g.addColorStop(0, 'rgba(92, 85, 76, 0.24)');
    g.addColorStop(1, 'rgba(92, 85, 76, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - sw, sy - sh, sw * 2, sh * 2);
  }

  ctx.fillStyle = 'rgba(120, 113, 108, 0.45)';
  ctx.fillRect(0, 0, 14, H);
  ctx.fillRect(W - 14, 0, 14, H);

  ctx.strokeStyle = 'rgba(20, 22, 24, 0.72)';
  ctx.lineWidth = 2;
  for (let c = 0; c < 18; c++) {
    let cx = 36 + rand() * (W - 72);
    let cy = rand() * H;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let seg = 0; seg < 6; seg++) {
      cx += (rand() - 0.5) * 34;
      cy += 18 + rand() * 32;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const drawRubberSkids = (yStart: number, yEnd: number) => {
    for (const offset of [-30, -18, 18, 30]) {
      const grad = ctx.createLinearGradient(0, yStart, 0, yEnd);
      grad.addColorStop(0, 'rgba(18, 19, 21, 0.0)');
      grad.addColorStop(0.28, 'rgba(18, 19, 21, 0.58)');
      grad.addColorStop(0.65, 'rgba(18, 19, 21, 0.35)');
      grad.addColorStop(1, 'rgba(18, 19, 21, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(W * 0.5 + offset - 6, yStart, 12, yEnd - yStart);
    }
  };
  drawRubberSkids(180, 560);
  drawRubberSkids(H - 560, H - 180);

  ctx.fillStyle = '#cfcdc6';
  ctx.fillRect(20, 24, 8, H - 48);
  ctx.fillRect(W - 28, 24, 8, H - 48);

  const pianoYTop = 76;
  const pianoYBot = H - 76 - 108;
  for (const py of [pianoYTop, pianoYBot]) {
    for (let b = 0; b < 6; b++) {
      const bx = b < 3 ? 62 + b * 46 : W - 62 - 22 - (5 - b) * 46;
      ctx.fillRect(bx, py, 22, 108);
    }
  }

  ctx.fillStyle = '#d8d6cf';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(W * 0.5, 290);
  ctx.fillText('36', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(W * 0.5, H - 290);
  ctx.rotate(Math.PI);
  ctx.fillText('18', 0, 0);
  ctx.restore();

  const zonePositions = [420, 590, H - 420, H - 590];
  for (const zy of zonePositions) {
    ctx.fillRect(W * 0.5 - 88, zy - 26, 20, 52);
    ctx.fillRect(W * 0.5 + 68, zy - 26, 20, 52);
  }
  ctx.fillRect(W * 0.5 - 104, 770, 24, 74);
  ctx.fillRect(W * 0.5 + 80, 770, 24, 74);
  ctx.fillRect(W * 0.5 - 104, H - 844, 24, 74);
  ctx.fillRect(W * 0.5 + 80, H - 844, 24, 74);

  for (let cy = 385; cy <= H - 455; cy += 126) {
    ctx.fillRect(W * 0.5 - 6, cy, 12, 76);
  }

  for (let i = 0; i < 1600; i++) {
    const x = rand() * W;
    const y = rand() * H;
    ctx.fillStyle = 'rgba(54, 57, 61, 0.34)';
    ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(heightCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function buildBlastChevronTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3b3f42';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#c89e28';
  ctx.lineWidth = 10;
  for (let ox = -64; ox <= W + 64; ox += 128) {
    ctx.beginPath();
    ctx.moveTo(ox, H);
    ctx.lineTo(ox + 64, 14);
    ctx.lineTo(ox + 128, H);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildReinforcedConcreteTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const S = 512;
  const rand = createSeededRandom(32098);

  const cCanvas = document.createElement('canvas');
  cCanvas.width = S;
  cCanvas.height = S;
  const ctx = cCanvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = S;
  hCanvas.height = S;
  const hCtx = hCanvas.getContext('2d')!;

  // Weathered cold Soviet/NATO concrete slabs (#78716c..#8c8a84)
  ctx.fillStyle = '#7e7872';
  ctx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#9a9a9a';
  hCtx.fillRect(0, 0, S, S);

  const tiles = 4;
  const step = S / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const tone = 118 + Math.floor((rand() - 0.5) * 16);
      ctx.fillStyle = `rgb(${tone + 2}, ${tone}, ${tone - 3})`;
      ctx.fillRect(tx * step + 2, ty * step + 2, step - 4, step - 4);
    }
  }

  for (let i = 0; i < 3200; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const v = 108 + Math.floor((rand() - 0.5) * 32);
    ctx.fillStyle = `rgba(${v + 2}, ${v}, ${v - 2}, 0.25)`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(42, 40, 38, 0.72)';
  ctx.lineWidth = 3;
  hCtx.strokeStyle = '#323232';
  hCtx.lineWidth = 4;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(S, p);
    ctx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(p, 0);
    hCtx.lineTo(p, S);
    hCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(0, p);
    hCtx.lineTo(S, p);
    hCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(hCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export interface ModernAirfieldHandle {
  group: THREE.Group;
  updateLights: (nightFactor: number) => void;
  dispose: () => void;
}

export function createModernAirfield(maxAnisotropy: number): ModernAirfieldHandle {
  const group = new THREE.Group();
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
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  // 1. Open Asphalt Runway (140m x 18m) at Southern Edge of Ruined City
  const runwayTex = buildRunwayAsphaltTextures(maxAnisotropy);
  trackTex(runwayTex.map);
  trackTex(runwayTex.bumpMap);

  const runwayMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: runwayTex.map,
      bumpMap: runwayTex.bumpMap,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
  );
  const runwayGeo = trackGeo(
    new THREE.PlaneGeometry(RUNWAY_HALF_WIDTH * 2, RUNWAY_HALF_LENGTH * 2, 1, 1)
  );
  runwayGeo.rotateX(-Math.PI / 2);
  const runwayMesh = new THREE.Mesh(runwayGeo, runwayMat);
  runwayMesh.position.set(RUNWAY_CENTER_X, 0.026, RUNWAY_CENTER_Z);
  runwayMesh.receiveShadow = false;
  group.add(runwayMesh);

  const blastTex = trackTex(buildBlastChevronTexture(maxAnisotropy));
  const blastMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: blastTex,
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
  );
  const blastGeo = trackGeo(new THREE.PlaneGeometry(RUNWAY_HALF_WIDTH * 2, 4.8));
  blastGeo.rotateX(-Math.PI / 2);
  const northBlast = new THREE.Mesh(blastGeo, blastMat);
  northBlast.position.set(
    RUNWAY_CENTER_X,
    0.024,
    RUNWAY_CENTER_Z - (RUNWAY_HALF_LENGTH + 2.4)
  );
  northBlast.receiveShadow = false;
  const southBlast = new THREE.Mesh(blastGeo, blastMat);
  southBlast.position.set(
    RUNWAY_CENTER_X,
    0.024,
    RUNWAY_CENTER_Z + RUNWAY_HALF_LENGTH + 2.4
  );
  southBlast.rotation.y = Math.PI;
  southBlast.receiveShadow = false;
  group.add(northBlast, southBlast);

  // 2. Open Concrete Airfield Apron + Motor Pool Concrete Canopy Pads
  const concreteTex = buildReinforcedConcreteTextures(maxAnisotropy);
  trackTex(concreteTex.map);
  trackTex(concreteTex.bumpMap);

  const makeConcreteMat = (repX: number, repY: number) => {
    const m = concreteTex.map.clone();
    m.repeat.set(repX, repY);
    m.needsUpdate = true;
    const bm = concreteTex.bumpMap.clone();
    bm.repeat.set(repX, repY);
    bm.needsUpdate = true;
    trackTex(m);
    trackTex(bm);
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: m,
        bumpMap: bm,
        bumpScale: 0.04,
        roughness: 0.85,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    applySquadSurfaceShader(mat, 'wall', {
      tint: 0xbcb6aa,
      freq: 0.14,
      baseDustHeight: 0,
      blendWithExistingColor: true,
      cacheTag: 'airfield-conc-v1',
    });
    return mat;
  };

  const apronW = HANGAR_APRON_BOUNDS.maxX - HANGAR_APRON_BOUNDS.minX;
  const apronD = HANGAR_APRON_BOUNDS.maxZ - HANGAR_APRON_BOUNDS.minZ;
  const apronGeo = trackGeo(new THREE.PlaneGeometry(apronW, apronD));
  apronGeo.rotateX(-Math.PI / 2);
  const apronMesh = new THREE.Mesh(
    apronGeo,
    makeConcreteMat(apronW / 12, apronD / 12)
  );
  apronMesh.position.set(
    (HANGAR_APRON_BOUNDS.minX + HANGAR_APRON_BOUNDS.maxX) * 0.5,
    0.02,
    (HANGAR_APRON_BOUNDS.minZ + HANGAR_APRON_BOUNDS.maxZ) * 0.5
  );
  apronMesh.receiveShadow = false;
  group.add(apronMesh);

  const yellowPaintMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd1a226,
      roughness: 0.85,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -3,
    })
  );

  const whitePaintMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6e3dc,
      roughness: 0.85,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -3,
    })
  );
  const redSafetyMat = trackMat(
    new THREE.MeshLambertMaterial({ color: 0xc93b2b })
  );

  // Main central apron taxiway lead lines connecting gate (x=0, z=358) & runway (x=-92)
  const addPaintLine = (cx: number, cz: number, w: number, d: number, rotY = 0, mat: THREE.Material = yellowPaintMat) => {
    const g = trackGeo(new THREE.PlaneGeometry(w, d));
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set(cx, 0.029, cz);
    m.rotation.y = rotY;
    m.receiveShadow = false;
    group.add(m);
  };

  // North-south central boulevard lane from main gate
  addPaintLine(-7.5, 396, 0.28, 76);
  addPaintLine(7.5, 396, 0.28, 76);
  // East-west taxiway lane linking runway connector to helipad & parked jets
  addPaintLine(-44, 408, 96, 0.32);
  // Parked F-16 jet nose wheel lead-in stripes
  for (const [jx, jz] of [
    [-58, 424],
    [-39, 428],
    [-20, 432],
  ] as const) {
    addPaintLine(jx, jz, 12, 0.28, 0.05);
  }
  // Humvee Row A (4 vehicles) parking bay outline
  addPaintLine(-39, 369, 25, 0.22);
  addPaintLine(-39, 376, 25, 0.22);
  for (const hx of [-51, -45, -39, -33, -27]) {
    addPaintLine(hx, 372.5, 0.18, 7.2);
  }
  // Humvee Row B (5 vehicles) parking bay outline
  addPaintLine(-54, 390, 31, 0.22);
  addPaintLine(-54, 398, 31, 0.22);
  for (const hx of [-69, -63, -57, -51, -45, -39]) {
    addPaintLine(hx, 394, 0.18, 8.2);
  }
  // M1 Abrams Tank Row (3 tanks) bay outline
  addPaintLine(20, 370, 14, 0.22);
  addPaintLine(20, 398, 14, 0.22);
  for (const tz of [378.5, 388.5]) {
    addPaintLine(20, tz, 14, 0.2);
  }

  // Painted Square Helipad at (22, 424) — light concrete pad, crisp white border, ring & H
  {
    const hCanvas = document.createElement('canvas');
    hCanvas.width = 512;
    hCanvas.height = 512;
    const hCtx = hCanvas.getContext('2d')!;
    hCtx.fillStyle = '#a4a096';
    hCtx.fillRect(0, 0, 512, 512);
    // Subtle concrete slab joint lines
    hCtx.strokeStyle = 'rgba(72, 68, 60, 0.28)';
    hCtx.lineWidth = 3;
    for (let i = 1; i < 4; i++) {
      hCtx.beginPath();
      hCtx.moveTo(i * 128, 0);
      hCtx.lineTo(i * 128, 512);
      hCtx.stroke();
      hCtx.beginPath();
      hCtx.moveTo(0, i * 128);
      hCtx.lineTo(512, i * 128);
      hCtx.stroke();
    }
    // Outer square frame border
    hCtx.strokeStyle = '#ebe8e0';
    hCtx.lineWidth = 10;
    hCtx.strokeRect(22, 22, 468, 468);
    // Bold white circle ring
    hCtx.beginPath();
    hCtx.arc(256, 256, 178, 0, Math.PI * 2);
    hCtx.lineWidth = 22;
    hCtx.stroke();
    // Centered bold white "H"
    hCtx.fillStyle = '#ebe8e0';
    hCtx.fillRect(166, 152, 40, 208);
    hCtx.fillRect(306, 152, 40, 208);
    hCtx.fillRect(166, 236, 180, 40);

    const hTex = trackTex(new THREE.CanvasTexture(hCanvas));
    hTex.colorSpace = THREE.SRGBColorSpace;
    hTex.anisotropy = maxAnisotropy;
    const hGeo = trackGeo(new THREE.PlaneGeometry(HELIPAD_SIZE, HELIPAD_SIZE));
    hGeo.rotateX(-Math.PI / 2);
    const hMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: hTex,
        roughness: 0.88,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -3,
      })
    );
    const helipadMesh = new THREE.Mesh(hGeo, hMat);
    helipadMesh.position.set(HELIPAD_CENTER_X, 0.031, HELIPAD_CENTER_Z);
    helipadMesh.receiveShadow = false;
    group.add(helipadMesh);

    // 4 red corner safety cones / fire extinguisher posts
    const coneGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.22, 0.62, 8));
    const halfPad = HELIPAD_SIZE * 0.5 - 0.65;
    for (const sx of [-halfPad, halfPad]) {
      for (const sz of [-halfPad, halfPad]) {
        const cone = new THREE.Mesh(coneGeo, redSafetyMat);
        cone.position.set(HELIPAD_CENTER_X + sx, 0.31, HELIPAD_CENTER_Z + sz);
        group.add(cone);
      }
    }
  }
  void whitePaintMat;

  for (const pad of MOTOR_POOL_CONCRETE_PADS) {
    const geo = trackGeo(new THREE.PlaneGeometry(pad.w, pad.d));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, makeConcreteMat(pad.w / 8.5, pad.d / 8.5));
    mesh.position.set(pad.cx, 0.021, pad.cz);
    mesh.receiveShadow = false;
    group.add(mesh);

    if (pad.withBayLines) {
      const borderH = trackGeo(new THREE.PlaneGeometry(pad.w - 0.5, 0.16));
      borderH.rotateX(-Math.PI / 2);
      const borderV = trackGeo(new THREE.PlaneGeometry(0.16, pad.d - 0.5));
      borderV.rotateX(-Math.PI / 2);

      const nB = new THREE.Mesh(borderH, yellowPaintMat);
      nB.position.set(pad.cx, 0.028, pad.cz - pad.d * 0.5 + 0.35);
      const sB = new THREE.Mesh(borderH, yellowPaintMat);
      sB.position.set(pad.cx, 0.028, pad.cz + pad.d * 0.5 - 0.35);
      const wB = new THREE.Mesh(borderV, yellowPaintMat);
      wB.position.set(pad.cx - pad.w * 0.5 + 0.35, 0.028, pad.cz);
      const eB = new THREE.Mesh(borderV, yellowPaintMat);
      eB.position.set(pad.cx + pad.w * 0.5 - 0.35, 0.028, pad.cz);
      group.add(nB, sB, wB, eB);
    }
  }

  // Runway Edge Markers
  const housingMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: 0x2b3138,
    })
  );
  const housingGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.19, 0.22, 8));
  const domeGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
  const whiteLensMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6ecf0 }));
  const amberLensMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xd99b26 }));
  const greenLensMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x2aa858 }));

  const placeAirfieldMarker = (x: number, z: number, kind: 'white' | 'amber' | 'green') => {
    const base = new THREE.Mesh(housingGeo, housingMat);
    base.position.set(x, 0.11, z);
    const dome = new THREE.Mesh(
      domeGeo,
      kind === 'amber' ? amberLensMat : kind === 'green' ? greenLensMat : whiteLensMat
    );
    dome.position.set(x, 0.25, z);
    group.add(base, dome);
  };

  for (
    let z = RUNWAY_CENTER_Z - (RUNWAY_HALF_LENGTH - 5);
    z <= RUNWAY_CENTER_Z + (RUNWAY_HALF_LENGTH - 5);
    z += 11
  ) {
    const kind: 'white' | 'amber' =
      Math.abs(z - RUNWAY_CENTER_Z) >= RUNWAY_HALF_LENGTH * 0.58 ? 'amber' : 'white';
    placeAirfieldMarker(RUNWAY_CENTER_X - RUNWAY_HALF_WIDTH - 0.55, z, kind);
    const inApronMouth = Math.abs(z - 392) < 6 || Math.abs(z - 424) < 6;
    if (!inApronMouth) {
      placeAirfieldMarker(RUNWAY_CENTER_X + RUNWAY_HALF_WIDTH + 0.55, z, kind);
    }
  }
  for (const endZ of [
    RUNWAY_CENTER_Z - (RUNWAY_HALF_LENGTH + 0.45),
    RUNWAY_CENTER_Z + RUNWAY_HALF_LENGTH + 0.45,
  ]) {
    for (let ox = -8.0; ox <= 8.0; ox += 4.0) {
      placeAirfieldMarker(RUNWAY_CENTER_X + ox, endZ, 'green');
    }
  }

  const updateLights = (_nightFactor: number) => {
    // Daylight/Overcast airfield markers
  };

  const dispose = () => {
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  };

  return { group, updateLights, dispose };
}
