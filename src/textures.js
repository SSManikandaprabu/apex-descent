import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configureTex(tex, repeatX = 1, repeatY = 1, srgb = true, maxAniso = 8) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormalCanvas(heightCanvas, strength = 2.2) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const src = hCtx.getImageData(0, 0, w, h).data;

  const outC = makeCanvas(w, h);
  const oCtx = outC.getContext('2d');
  const outImg = oCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * w + x) * 4;
      dst[i] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  oCtx.putImageData(outImg, 0, 0);
  return outC;
}

/**
 * Photorealistic opaque cracked asphalt with fine mineral aggregate, tar seams,
 * crisp double yellow center line, white edge lines, plus true tangent-space normal map.
 */
export function createRoadTextures(maxAniso = 8) {
  const size = 1024;
  const rng = mulberry32(4201);

  const albedoC = makeCanvas(size, size);
  const aCtx = albedoC.getContext('2d');

  const bumpC = makeCanvas(size, size);
  const bCtx = bumpC.getContext('2d');

  // Matte medium-dark mineral asphalt (daytime readable, not shiny mirror)
  aCtx.fillStyle = '#3c4047';
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle tire wear lanes
  const lanePositions = [0.24, 0.36, 0.64, 0.76];
  for (const lp of lanePositions) {
    const gradA = aCtx.createLinearGradient((lp - 0.07) * size, 0, (lp + 0.07) * size, 0);
    gradA.addColorStop(0, 'rgba(0,0,0,0)');
    gradA.addColorStop(0.5, 'rgba(18,20,24,0.16)');
    gradA.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = gradA;
    aCtx.fillRect((lp - 0.07) * size, 0, 0.14 * size, size);
  }

  // Fine mineral grain / aggregate
  const imgA = aCtx.getImageData(0, 0, size, size);
  const imgB = bCtx.getImageData(0, 0, size, size);
  const dA = imgA.data;
  const dB = imgB.data;

  for (let i = 0; i < dA.length; i += 4) {
    const n = (rng() - 0.5) * 32;
    const speck = rng() > 0.985 ? 26 : 0;
    dA[i] = Math.min(255, Math.max(0, dA[i] + n + speck));
    dA[i + 1] = Math.min(255, Math.max(0, dA[i + 1] + n + speck));
    dA[i + 2] = Math.min(255, Math.max(0, dA[i + 2] + n + speck + 2));

    const bn = (rng() - 0.5) * 85 + (speck ? 50 : 0);
    dB[i] = dB[i + 1] = dB[i + 2] = Math.min(255, Math.max(0, 128 + bn));
  }
  aCtx.putImageData(imgA, 0, 0);
  bCtx.putImageData(imgB, 0, 0);

  // Cracks and tar repair seams
  aCtx.strokeStyle = 'rgba(24, 25, 29, 0.68)';
  bCtx.strokeStyle = 'rgba(20, 20, 20, 0.92)';
  for (let c = 0; c < 18; c++) {
    let cx = rng() * size;
    let cy = rng() * size;
    const lw = 1.2 + rng() * 2.0;
    aCtx.lineWidth = lw;
    bCtx.lineWidth = lw + 0.8;

    aCtx.beginPath();
    bCtx.beginPath();
    aCtx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);

    const segs = 6 + Math.floor(rng() * 10);
    let ang = rng() * Math.PI * 2;
    for (let s = 0; s < segs; s++) {
      ang += (rng() - 0.5) * 0.85;
      const len = 18 + rng() * 44;
      cx += Math.cos(ang) * len;
      cy += Math.sin(ang) * len;
      aCtx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
    bCtx.stroke();
  }

  // Painted edge shoulder dirt/gravel blend
  const leftDirt = aCtx.createLinearGradient(0, 0, size * 0.045, 0);
  leftDirt.addColorStop(0, 'rgba(84, 78, 66, 0.58)');
  leftDirt.addColorStop(1, 'rgba(84, 78, 66, 0)');
  aCtx.fillStyle = leftDirt;
  aCtx.fillRect(0, 0, size * 0.045, size);

  const rightDirt = aCtx.createLinearGradient(size, 0, size * 0.955, 0);
  rightDirt.addColorStop(0, 'rgba(84, 78, 66, 0.58)');
  rightDirt.addColorStop(1, 'rgba(84, 78, 66, 0)');
  aCtx.fillStyle = rightDirt;
  aCtx.fillRect(size * 0.955, 0, size * 0.045, size);

  // Crisp weathered white edge lines & double yellow center line
  const drawWeatheredLine = (x, width, color) => {
    aCtx.fillStyle = color;
    aCtx.fillRect(x - width / 2, 0, width, size);
    aCtx.fillStyle = 'rgba(54, 58, 65, 0.22)';
    for (let i = 0; i < 32; i++) {
      const py = rng() * size;
      aCtx.fillRect(x - width / 2 + rng() * width, py, 2 + rng() * 4, 4 + rng() * 12);
    }
  };

  drawWeatheredLine(size * 0.052, 22, '#f4f4f0');
  drawWeatheredLine(size * 0.948, 22, '#f4f4f0');
  drawWeatheredLine(size * 0.484, 15, '#facc15');
  drawWeatheredLine(size * 0.516, 15, '#facc15');

  const normalC = heightToNormalCanvas(bumpC, 2.4);

  return {
    map: configureTex(new THREE.CanvasTexture(albedoC), 1, 1, true, maxAniso),
    normalMap: configureTex(new THREE.CanvasTexture(normalC), 1, 1, false, maxAniso),
  };
}

/**
 * Maple wood grain with subtle orange racing stripe for the longboard deck.
 */
export function createWoodDeckTexture(accentHex = '#ff6b2b') {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');
  const rng = mulberry32(901);

  ctx.fillStyle = '#c49664';
  ctx.fillRect(0, 0, 256, 512);

  for (let x = 0; x < 256; x += 2) {
    const shade = (Math.sin(x * 0.14) * 10 + (rng() - 0.5) * 14) | 0;
    ctx.fillStyle = `rgb(${194 + shade}, ${146 + shade}, ${96 + shade})`;
    ctx.fillRect(x, 0, 2, 512);
  }

  // Painted orange center & edge racing stripes
  ctx.fillStyle = accentHex;
  ctx.fillRect(92, 0, 72, 512);
  ctx.fillStyle = 'rgba(20, 20, 24, 0.85)';
  ctx.fillRect(82, 0, 6, 512);
  ctx.fillRect(168, 0, 6, 512);

  return configureTex(new THREE.CanvasTexture(c), 1, 1, true, 4);
}

/**
 * Grip tape top texture for longboard.
 */
export function createGripTapeTexture() {
  const c = makeCanvas(128, 256);
  const ctx = c.getContext('2d');
  const rng = mulberry32(311);
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 4500; i++) {
    const v = 22 + Math.floor(rng() * 34);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(rng() * 128, rng() * 256, 1.5, 1.5);
  }
  return configureTex(new THREE.CanvasTexture(c), 1, 1, true, 4);
}

/**
 * Weathered vermilion/cedar wood for the finish Torii gate.
 */
export function createWeatheredToriiTexture() {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');
  const rng = mulberry32(77);

  ctx.fillStyle = '#9e2e20';
  ctx.fillRect(0, 0, 256, 512);

  for (let x = 0; x < 256; x += 2) {
    const s = Math.floor((rng() - 0.5) * 28);
    ctx.fillStyle = `rgb(${156 + s}, ${44 + Math.floor(s * 0.4)}, ${30 + Math.floor(s * 0.3)})`;
    ctx.fillRect(x, 0, 2, 512);
  }

  // Subtle weathered streaks
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, 'rgba(35, 20, 15, 0.25)');
  g.addColorStop(0.5, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(28, 22, 18, 0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  return configureTex(new THREE.CanvasTexture(c), 1, 1, true, 4);
}

/**
 * Mountain terrain grassy moss & granite rock blended texture.
 */
export function createTerrainTexture(maxAniso = 4) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = mulberry32(2026);

  ctx.fillStyle = '#3f5336';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1.5 + rng() * 6;
    const pick = rng();
    if (pick < 0.6) {
      const g = 74 + Math.floor(rng() * 34);
      ctx.fillStyle = `rgba(${g - 22}, ${g}, ${g - 32}, 0.35)`;
    } else if (pick < 0.88) {
      const g = 52 + Math.floor(rng() * 24);
      ctx.fillStyle = `rgba(${g + 6}, ${g + 12}, ${g - 10}, 0.35)`;
    } else {
      const s = 92 + Math.floor(rng() * 28);
      ctx.fillStyle = `rgba(${s}, ${s - 2}, ${s - 8}, 0.25)`;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTex(new THREE.CanvasTexture(c), 28, 28, true, maxAniso);
}

/**
 * Pine bark texture.
 */
export function createBarkTexture() {
  const c = makeCanvas(128, 256);
  const ctx = c.getContext('2d');
  const rng = mulberry32(512);
  ctx.fillStyle = '#4a372a';
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 240; i++) {
    const x = rng() * 128;
    const y = rng() * 256;
    const w = 2 + rng() * 6;
    const h = 18 + rng() * 44;
    const s = Math.floor((rng() - 0.5) * 32);
    ctx.fillStyle = `rgb(${72 + s}, ${54 + s}, ${40 + s})`;
    ctx.fillRect(x, y, w, h);
  }
  return configureTex(new THREE.CanvasTexture(c), 1, 2, true, 4);
}

/**
 * Soft radial puddle edge mask texture.
 */
export function createPuddleMaskTexture() {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = mulberry32(888);

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.85, 'rgba(255,255,255,0.25)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Organic edge blobs
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rad = size * (0.2 + rng() * 0.14);
    const x = size / 2 + Math.cos(a) * rad;
    const y = size / 2 + Math.sin(a) * rad;
    const r = size * (0.09 + rng() * 0.08);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft droplet / mist particle texture.
 */
export function createParticleTexture() {
  const size = 64;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  g.addColorStop(0.4, 'rgba(226, 240, 255, 0.45)');
  g.addColorStop(1, 'rgba(226, 240, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Alpha-cutout painted pine needle bough cluster for realistic layered evergreen trees.
 */
export function createPineBoughTexture() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = mulberry32(4109);
  ctx.clearRect(0, 0, size, size);

  // Woody central twig
  ctx.strokeStyle = '#3f2e22';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.96);
  ctx.lineTo(size * 0.5, size * 0.14);
  ctx.stroke();

  // Radiating sub-twigs and crisp pine needle fans
  for (let row = 0; row < 12; row++) {
    const t = row / 11;
    const baseY = size * (0.9 - t * 0.72);
    const spread = size * (0.42 * (1 - t * 0.72) + 0.06);
    for (const side of [-1, 1]) {
      const tipX = size * 0.5 + side * spread * (0.85 + rng() * 0.25);
      const tipY = baseY - 24 - rng() * 34;

      ctx.strokeStyle = '#473427';
      ctx.lineWidth = 4 * (1 - t * 0.4);
      ctx.beginPath();
      ctx.moveTo(size * 0.5, baseY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Draw dense needle strokes along the twig
      const needles = 32;
      for (let n = 0; n < needles; n++) {
        const nt = n / (needles - 1);
        const nx = size * 0.5 + (tipX - size * 0.5) * nt;
        const ny = baseY + (tipY - baseY) * nt;
        const len = (22 + rng() * 26) * (1 - t * 0.28);
        const baseAng = Math.atan2(tipY - baseY, tipX - size * 0.5);
        for (const ns of [-1, 1]) {
          const ang = baseAng + ns * (0.55 + rng() * 0.55);
          const shade = Math.floor(rng() * 32);
          ctx.strokeStyle = `rgb(${28 + shade}, ${66 + Math.floor(shade * 1.35)}, ${34 + Math.floor(shade * 0.7)})`;
          ctx.lineWidth = 2.6 + rng() * 1.4;
          ctx.beginPath();
          ctx.moveTo(nx, ny);
          ctx.lineTo(nx + Math.cos(ang) * len, ny + Math.sin(ang) * len);
          ctx.stroke();
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Alpha-cutout broadleaf foliage cluster (oak / Japanese mountain maple-green).
 */
export function createBroadleafTexture() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = mulberry32(7231);
  ctx.clearRect(0, 0, size, size);

  // Subtle branching twigs
  ctx.strokeStyle = '#4f3b2c';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.9);
  ctx.lineTo(size * 0.5, size * 0.3);
  ctx.moveTo(size * 0.5, size * 0.65);
  ctx.lineTo(size * 0.22, size * 0.38);
  ctx.moveTo(size * 0.5, size * 0.62);
  ctx.lineTo(size * 0.78, size * 0.36);
  ctx.stroke();

  // Overlapping sunlit & shadowed leaf ellipses
  for (let i = 0; i < 135; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * size * 0.39;
    const lx = size * 0.5 + Math.cos(ang) * dist;
    const ly = size * 0.48 + Math.sin(ang) * dist * 0.88;
    const rw = 18 + rng() * 18;
    const rh = 11 + rng() * 12;
    const rot = rng() * Math.PI;
    const lit = Math.max(0, 1 - (ly / size) * 0.85) * (0.6 + rng() * 0.5);
    const r = Math.round(44 + lit * 56);
    const g = Math.round(82 + lit * 78);
    const b = Math.round(32 + lit * 30);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Alpha-cutout grass tuft blades with dark roots and warm sunlit tips.
 */
export function createGrassTuftTexture() {
  const w = 256;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = mulberry32(9903);
  ctx.clearRect(0, 0, w, h);

  const blades = 26;
  for (let i = 0; i < blades; i++) {
    const baseX = w * (0.14 + (i / (blades - 1)) * 0.72 + (rng() - 0.5) * 0.04);
    const height = h * (0.45 + rng() * 0.48);
    const sway = (rng() - 0.5) * 68;
    const bw = 6 + rng() * 7;

    const grad = ctx.createLinearGradient(baseX, h, baseX + sway, h - height);
    grad.addColorStop(0, '#2a3d1e');
    grad.addColorStop(0.55, '#4b6e32');
    grad.addColorStop(1, rng() > 0.35 ? '#7ea045' : '#96a84c');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(baseX - bw * 0.5, h);
    ctx.quadraticCurveTo(baseX + sway * 0.4, h - height * 0.55, baseX + sway, h - height);
    ctx.quadraticCurveTo(baseX + sway * 0.4 + bw * 0.35, h - height * 0.55, baseX + bw * 0.5, h);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
