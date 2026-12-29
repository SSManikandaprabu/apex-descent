import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createRoadTextures,
  createTerrainTexture,
  createWeatheredToriiTexture,
  createBarkTexture,
  createPuddleMaskTexture,
  createPineBoughTexture,
  createBroadleafTexture,
  createGrassTuftTexture,
} from './textures.js';

/**
 * Charming retro Japanese mountain-pass compact coupe / kei-van cars.
 * Warm pastel-pop coastal palette so they read beautifully against blue-charcoal asphalt!
 */
function createStyledCar(paintHex) {
  const car = new THREE.Group();
  const paintMat = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.28, metalness: 0.35 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.38, metalness: 0.1 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x26466d, roughness: 0.1, metalness: 0.78 });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x28303d, roughness: 0.68 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.32, metalness: 0.55 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.64, 4.15), paintMat);
  body.position.y = 0.62;
  body.castShadow = true;
  body.receiveShadow = true;
  car.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.56, 2.2), paintMat);
  cabin.position.set(0, 1.18, 0.1);
  cabin.castShadow = true;
  car.add(cabin);

  // Two-tone cream roof cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.1, 2.24), roofMat);
  roof.position.set(0, 1.48, 0.1);
  car.add(roof);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.4, 2.08), glassMat);
  glass.position.set(0, 1.16, 0.1);
  car.add(glass);

  for (const bz of [-2.08, 2.08]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.19, 0.2), bumperMat);
    bumper.position.set(0, 0.39, bz);
    car.add(bumper);
  }

  const headMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), headMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(sx, 0.72, -2.08);
    car.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.08), tailMat);
    tl.position.set(sx, 0.76, 2.08);
    car.add(tl);
  }

  const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.27, 10);
  rimGeo.rotateZ(Math.PI / 2);
  for (const sx of [-0.94, 0.94]) {
    for (const sz of [-1.25, 1.25]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(sx, 0.35, sz);
      w.castShadow = true;
      car.add(w);
      const r = new THREE.Mesh(rimGeo, rimMat);
      r.position.set(sx, 0.35, sz);
      car.add(r);
    }
  }
  return car;
}

/**
 * Adds gentle GPU vertex wind sway to foliage/grass materials using onBeforeCompile.
 */
function applyWindSway(material, windUniforms, strength = 0.14, freq = 1.6) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uWindTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float windH = clamp(position.y * 0.16, 0.0, 1.5);
        float phase = position.x * 0.45 + position.z * 0.45;
        #ifdef USE_INSTANCING
          phase += instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.11;
        #endif
        float sway = sin(uWindTime * ${freq.toFixed(2)} + phase) * ${strength.toFixed(3)} * windH;
        transformed.x += sway;
        transformed.z += sway * 0.45;`
      );
  };
}

function buildPineCanopyGeometry() {
  const parts = [];
  const tiers = [
    { y: 3.8, r: 2.35, w: 3.2, h: 3.0, count: 6, tilt: 0.42 },
    { y: 5.5, r: 2.0, w: 2.9, h: 2.8, count: 6, tilt: 0.48 },
    { y: 7.2, r: 1.65, w: 2.5, h: 2.5, count: 5, tilt: 0.54 },
    { y: 8.8, r: 1.25, w: 2.1, h: 2.2, count: 5, tilt: 0.58 },
    { y: 10.2, r: 0.85, w: 1.7, h: 1.9, count: 4, tilt: 0.62 },
    { y: 11.4, r: 0.35, w: 1.2, h: 1.7, count: 3, tilt: 0.25 },
  ];
  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    for (let i = 0; i < t.count; i++) {
      const ang = (i / t.count) * Math.PI * 2 + ti * 0.55;
      const g = new THREE.PlaneGeometry(t.w, t.h, 1, 1);
      g.translate(0, t.h * 0.35, 0);
      g.rotateX(-t.tilt);
      g.rotateY(ang);
      g.translate(Math.sin(ang) * t.r * 0.35, t.y, Math.cos(ang) * t.r * 0.35);
      parts.push(g);
    }
  }
  return mergeGeometries(parts, false);
}

function buildBroadleafCanopyGeometry() {
  const parts = [];
  const clusters = [
    { x: 0, y: 6.8, z: 0, w: 4.4, h: 4.0, ry: 0.0, rx: 0.15 },
    { x: 0, y: 6.9, z: 0, w: 4.4, h: 4.0, ry: Math.PI * 0.5, rx: -0.1 },
    { x: 1.2, y: 5.9, z: 0.7, w: 3.4, h: 3.2, ry: 0.8, rx: 0.25 },
    { x: -1.3, y: 6.1, z: -0.5, w: 3.5, h: 3.2, ry: 2.2, rx: -0.2 },
    { x: 0.4, y: 5.7, z: -1.3, w: 3.2, h: 3.0, ry: 1.3, rx: 0.18 },
    { x: -0.6, y: 7.9, z: 0.4, w: 3.1, h: 2.8, ry: 0.4, rx: 0.32 },
    { x: 0.3, y: 8.2, z: -0.3, w: 2.8, h: 2.6, ry: 1.9, rx: -0.28 },
  ];
  for (const cl of clusters) {
    const g = new THREE.PlaneGeometry(cl.w, cl.h, 1, 1);
    g.rotateX(cl.rx);
    g.rotateY(cl.ry);
    g.translate(cl.x, cl.y, cl.z);
    parts.push(g);
  }
  return mergeGeometries(parts, false);
}

function buildGrassTuftGeometry() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.PlaneGeometry(0.95, 0.72, 1, 1);
    g.translate(0, 0.36, 0);
    g.rotateY((i / 3) * Math.PI);
    parts.push(g);
  }
  return mergeGeometries(parts, false);
}

/**
 * Realistic atmospheric sky dome with procedural volumetric-looking cumulus clouds,
 * Rayleigh gradient, and bright sun disk + scattering halo.
 */
function createSkyDome(config) {
  const sunDir = new THREE.Vector3(
    Math.cos(config.sunElevation) * Math.sin(config.sunAzimuth),
    Math.sin(config.sunElevation),
    -Math.cos(config.sunElevation) * Math.cos(config.sunAzimuth)
  ).normalize();

  const uniforms = {
    uTopColor: { value: config.skyTop.clone() },
    uHorizonColor: { value: config.skyHorizon.clone() },
    uSunColor: { value: config.sunColor.clone() },
    uSunDir: { value: sunDir },
    uTime: { value: 0 },
  };

  const skyGeo = new THREE.SphereGeometry(2200, 40, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.52));

        // Sun scattering & crisp disk
        float sunAmt = max(dot(d, uSunDir), 0.0);
        sky += uSunColor * pow(sunAmt, 12.0) * 0.35;
        sky += uSunColor * pow(sunAmt, 240.0) * 1.4;

        // Realistic drifting cumulus clouds above horizon
        if (d.y > 0.03) {
          vec2 uv = d.xz / (d.y + 0.14) * 1.45 + vec2(uTime * 0.0045, uTime * 0.0022);
          float c = fbm(uv);
          float c2 = fbm(uv * 2.1 - vec2(1.7, 3.1));
          float cloudDensity = smoothstep(0.47, 0.78, c * 0.78 + c2 * 0.28);
          float fadeHorizon = smoothstep(0.03, 0.2, d.y);
          cloudDensity *= fadeHorizon;

          // Self-shadowed cloud lighting
          float lightDot = smoothstep(0.0, 1.0, fbm(uv + uSunDir.xz * 0.08) - c + 0.55);
          vec3 cloudShadow = mix(vec3(0.56, 0.62, 0.70), uHorizonColor, 0.25);
          vec3 cloudLit = mix(vec3(0.98, 0.98, 1.0), uSunColor, 0.22);
          vec3 cloudCol = mix(cloudShadow, cloudLit, lightDot);
          sky = mix(sky, cloudCol, cloudDensity * 0.88);
        }

        // Subtle mist below horizon
        if (d.y < 0.0) {
          sky = mix(uHorizonColor, uHorizonColor * 0.78, clamp(-d.y * 4.0, 0.0, 1.0));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(skyGeo, skyMat);
  return { mesh, uniforms, sunDir };
}

/**
 * Builds the complete photorealistic mountain pass world for a given Track.
 */
export function buildWorld(scene, renderer, track, quality = 'medium', onAssetError = null) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const cfg = track.config;

  // Fog matching atmosphere
  scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);

  // Painted golden-hour sky dome (luminous cerulean zenith → apricot/peach horizon + billowing clouds)
  const stylizedSkyConfig = {
    skyTop: new THREE.Color(0x2d74c4),
    skyHorizon: new THREE.Color(0xffdcb8),
    sunColor: new THREE.Color(0xffe9b5),
    sunElevation: 0.34,
    sunAzimuth: 0.72,
  };
  const sky = createSkyDome(stylizedSkyConfig);
  worldGroup.add(sky.mesh);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = createSkyDome(stylizedSkyConfig);
  envScene.add(envSky.mesh);
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  scene.background = null;
  pmrem.dispose();

  // Soft sunlit peach-lavender valley haze
  scene.fog = new THREE.FogExp2(0xefd3be, 0.00125);

  // Warm golden sunlight + generous sunlit sky/ground fill so shadows stay luminous lavender-blue (never crushed black)
  const hemiLight = new THREE.HemisphereLight(0xc2e2ff, 0x8ea078, 2.35);
  worldGroup.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe7bd, 2.75);
  sunLight.castShadow = quality !== 'low';
  const shadowSize = quality === 'high' ? 2048 : 1024;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 260;
  const d = 58;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.04;
  worldGroup.add(sunLight);
  worldGroup.add(sunLight.target);

  // ---- Layered Atmospheric Mountain Ridges on the Horizon ----
  const ridgeLayers = [
    { dist: 520, baseH: -90, peakH: 135, color: 0x6d8db0, count: 14 },
    { dist: 820, baseH: -85, peakH: 220, color: 0x8fa7c7, count: 16 },
    { dist: 1180, baseH: -80, peakH: 310, color: 0xbec5db, count: 18 },
  ];
  const centerSample = track.sampleAt(track.length * 0.5);
  for (let li = 0; li < ridgeLayers.length; li++) {
    const rl = ridgeLayers[li];
    const rMat = new THREE.MeshBasicMaterial({ color: rl.color, fog: true });
    for (let i = 0; i < rl.count; i++) {
      const ang = (i / rl.count) * Math.PI * 2 + li * 0.35;
      const rad = rl.dist + Math.sin(i * 3.1 + li) * 90;
      const h = rl.peakH * (0.65 + 0.55 * Math.abs(Math.sin(i * 2.3 + li * 1.7)));
      const mGeo = new THREE.ConeGeometry(rad * 0.42, h, 7);
      const m = new THREE.Mesh(mGeo, rMat);
      m.position.set(
        centerSample.pos.x + Math.cos(ang) * rad,
        track.lakeY + rl.baseH + h * 0.46,
        centerSample.pos.z + Math.sin(ang) * rad
      );
      m.rotation.y = ang;
      worldGroup.add(m);
    }
  }

  // ---- Opaque Asphalt Road Surface Mesh ----
  const roadTex = createRoadTextures(maxAniso);
  const roadSegs = track.samples.length;
  const halfW = track.roadWidth * 0.5;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < roadSegs; i++) {
    const smp = track.samples[i];
    const leftPt = smp.pos.clone().addScaledVector(smp.right, -halfW);
    const rightPt = smp.pos.clone().addScaledVector(smp.right, halfW);
    positions.push(leftPt.x, leftPt.y, leftPt.z);
    positions.push(rightPt.x, rightPt.y, rightPt.z);

    const v = smp.s / 14.0;
    uvs.push(0, v, 1, v);

    if (i < roadSegs - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const e = a + 3;
      indices.push(a, c, b, b, c, e);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  roadGeo.computeVertexNormals();

  // Strictly opaque matte asphalt with colour + normal maps (zero full-road mirror)
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex.map,
    normalMap: roadTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.85,
    metalness: 0.0,
    envMapIntensity: 0.12,
    transparent: false,
    side: THREE.DoubleSide,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  worldGroup.add(roadMesh);

  // ---- Small Localized Reflective Puddles (only puddles reflect sky) ----
  const puddleMask = createPuddleMaskTexture();
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x1f3040,
    alphaMap: puddleMask,
    transparent: true,
    opacity: 0.78,
    roughness: 0.03,
    metalness: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: quality === 'high' ? 2.0 : 1.5,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  for (const p of cfg.puddles) {
    // Keep puddles realistically small so the rest of the asphalt stays matte
    const segLen = Math.min(p.len, 16);
    const segWid = Math.min(p.width, 3.6);
    const pGeo = new THREE.PlaneGeometry(segWid, segLen, 1, 6);
    const pPos = pGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const lx = pPos.getX(i);
      const ly = pPos.getY(i);
      const s = THREE.MathUtils.clamp(p.s + ly, 2, track.length - 2);
      const smp = track.sampleAt(s);
      const worldPt = smp.pos.clone()
        .addScaledVector(smp.right, p.offset + lx)
        .addScaledVector(smp.normal, 0.035);
      pPos.setXYZ(i, worldPt.x, worldPt.y, worldPt.z);
    }
    pGeo.computeVertexNormals();
    const pm = new THREE.Mesh(pGeo, puddleMat);
    pm.receiveShadow = true;
    worldGroup.add(pm);
  }

  // ---- Solid Grass-Textured Hills UNDER and BESIDE the Road ----
  const terrainTex = createTerrainTexture(maxAniso);
  const tPos = [];
  const tUv = [];
  const tIdx = [];
  const offsets = [-150, -68, -28, -10.5, -halfW - 0.25, -halfW * 0.5, halfW * 0.5, halfW + 0.25, 10.5, 28, 68, 150];
  const cols = offsets.length;
  const tStep = 2; // sample every 4m for smooth solid contact under the road
  let rowCount = 0;

  for (let i = 0; i < roadSegs; i += tStep) {
    const smp = track.samples[i];
    for (let j = 0; j < cols; j++) {
      const lat = offsets[j];
      const pt = smp.pos.clone().addScaledVector(smp.right, lat);
      let dy = -0.22; // solid ground cleanly underneath road surface (no z-fighting, no gaps)
      if (lat < -halfW - 0.4) {
        const dist = Math.abs(lat) - halfW;
        const ridgeNoise = Math.sin(smp.s * 0.035 + lat * 0.08) * 3.8 + Math.cos(smp.s * 0.085) * 2.2;
        dy = dist * 0.38 + ridgeNoise * THREE.MathUtils.clamp(dist / 25, 0, 1);
      } else if (lat > halfW + 0.4) {
        const dist = lat - halfW;
        const slopeNoise = Math.sin(smp.s * 0.03 - lat * 0.06) * 2.8;
        dy = -dist * 0.28 + slopeNoise * THREE.MathUtils.clamp(dist / 30, 0, 1);
        if (dist < 4.5) dy = -0.28;
      }
      tPos.push(pt.x, pt.y + dy, pt.z);
      tUv.push(j * 0.14, smp.s * 0.015);
    }
    rowCount++;
  }

  for (let r = 0; r < rowCount - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const cIdx = a + cols;
      const dIdx = cIdx + 1;
      tIdx.push(a, cIdx, b, b, cIdx, dIdx);
    }
  }

  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
  terrainGeo.setIndex(tIdx);
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.25,
    side: THREE.DoubleSide,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // ---- Sun-Lit Teal Valley Lake ----
  const lakeGeo = new THREE.PlaneGeometry(2400, 2400, 1, 1);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b8fa8,
    roughness: 0.14,
    metalness: 0.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.5,
  });
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  const mid = track.sampleAt(track.length * 0.55);
  lakeMesh.position.set(mid.pos.x + 280, track.lakeY, mid.pos.z - 120);
  worldGroup.add(lakeMesh);

  // ---- Metal W-Beam Guardrails & Steel Posts ----
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8d0,
    metalness: 0.78,
    roughness: 0.34,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x717882,
    metalness: 0.6,
    roughness: 0.55,
  });

  const postPositions = [];
  const railBeamPositions = [];
  for (let s = 8; s < track.length - 8; s += 6) {
    const smp = track.sampleAt(s);
    for (const side of [-1, 1]) {
      // Always place guardrail on the valley side (+1) and on sharp left bends (-1)
      if (side === -1 && Math.abs(smp.curvature) < 0.004 && (s % 12 === 0)) continue;
      const p = smp.pos.clone().addScaledVector(smp.right, side * (halfW + 0.55));
      postPositions.push({ p, heading: smp.heading });
      if (s + 6 < track.length - 8) {
        const smpNext = track.sampleAt(s + 6);
        const pNext = smpNext.pos.clone().addScaledVector(smpNext.right, side * (halfW + 0.55));
        railBeamPositions.push({ a: p, b: pNext });
      }
    }
  }

  const postGeo = new THREE.BoxGeometry(0.11, 0.95, 0.11);
  const postInst = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
  postInst.castShadow = quality !== 'low';
  const dummy = new THREE.Object3D();
  postPositions.forEach((item, idx) => {
    dummy.position.set(item.p.x, item.p.y + 0.42, item.p.z);
    dummy.rotation.set(0, item.heading, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);
  });
  worldGroup.add(postInst);

  const beamGeo = new THREE.BoxGeometry(0.09, 0.28, 1.0);
  const beamInst = new THREE.InstancedMesh(beamGeo, railMat, railBeamPositions.length);
  beamInst.receiveShadow = true;
  const dirVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  railBeamPositions.forEach((seg, idx) => {
    const midPt = seg.a.clone().add(seg.b).multiplyScalar(0.5);
    midPt.y += 0.68;
    const len = seg.a.distanceTo(seg.b);
    dirVec.subVectors(seg.b, seg.a).normalize();
    dummy.position.copy(midPt);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dirVec);
    dummy.scale.set(1, 1, len * 1.03);
    dummy.updateMatrix();
    beamInst.setMatrixAt(idx, dummy.matrix);
  });
  worldGroup.add(beamInst);

  // ---- Realistic Instanced Pine & Broadleaf Trees (Alpha-Cutout Branch Cards + Wind Sway) ----
  const windUniforms = { uTime: { value: 0 } };
  const barkTex = createBarkTexture();
  const pineBoughTex = createPineBoughTexture();
  const broadleafTex = createBroadleafTexture();
  const grassTuftTex = createGrassTuftTexture();

  const totalTrees = quality === 'low' ? 220 : (quality === 'medium' ? 420 : 620);
  const pineCount = Math.floor(totalTrees * 0.68);
  const broadCount = totalTrees - pineCount;

  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.94, metalness: 0.0 });
  const pineTrunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 9.2, 8);
  pineTrunkGeo.translate(0, 4.6, 0);

  const broadTrunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 6.2, 8);
  broadTrunkGeo.translate(0, 3.1, 0);

  const pineCanopyGeo = buildPineCanopyGeometry();
  const pineFoliageMat = new THREE.MeshStandardMaterial({
    map: pineBoughTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
  });
  applyWindSway(pineFoliageMat, windUniforms, 0.11, 1.45);

  const broadCanopyGeo = buildBroadleafCanopyGeometry();
  const broadFoliageMat = new THREE.MeshStandardMaterial({
    map: broadleafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
  });
  applyWindSway(broadFoliageMat, windUniforms, 0.15, 1.35);

  const pineTrunkInst = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, pineCount);
  const pineCrownInst = new THREE.InstancedMesh(pineCanopyGeo, pineFoliageMat, pineCount);
  const broadTrunkInst = new THREE.InstancedMesh(broadTrunkGeo, trunkMat, broadCount);
  const broadCrownInst = new THREE.InstancedMesh(broadCanopyGeo, broadFoliageMat, broadCount);

  pineTrunkInst.castShadow = quality === 'high';
  pineCrownInst.castShadow = quality !== 'low';
  broadTrunkInst.castShadow = quality === 'high';
  broadCrownInst.castShadow = quality !== 'low';

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const tint = new THREE.Color();

  const placeTree = (idx, isPine) => {
    const s = 15 + rand() * (track.length - 30);
    const smp = track.sampleAt(s);
    const side = rand() > 0.38 ? -1 : 1; // denser on mountain slope side
    const dist = halfW + 4.8 + rand() * 38;
    const p = smp.pos.clone().addScaledVector(smp.right, side * dist);
    const yOff = side < 0 ? (dist - halfW) * 0.36 : -(dist - halfW) * 0.28;
    const scale = 0.78 + rand() * 0.78;

    dummy.position.set(p.x, p.y + yOff - 0.85, p.z);
    dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
    dummy.scale.set(scale, scale * (0.88 + rand() * 0.32), scale);
    dummy.updateMatrix();

    if (isPine) {
      pineTrunkInst.setMatrixAt(idx, dummy.matrix);
      pineCrownInst.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.2 + rand() * 0.12, 0.78 + rand() * 0.22);
      pineCrownInst.setColorAt(idx, tint);
    } else {
      broadTrunkInst.setMatrixAt(idx, dummy.matrix);
      broadCrownInst.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.22 + (rand() - 0.5) * 0.08, 0.22 + rand() * 0.16, 0.82 + rand() * 0.18);
      broadCrownInst.setColorAt(idx, tint);
    }
  };

  for (let i = 0; i < pineCount; i++) placeTree(i, true);
  for (let i = 0; i < broadCount; i++) placeTree(i, false);
  worldGroup.add(pineTrunkInst, pineCrownInst, broadTrunkInst, broadCrownInst);

  // ---- Dense Instanced Roadside Grass Tufts (Crossed Alpha Blades + Wind Sway) ----
  const grassCount = quality === 'low' ? 420 : (quality === 'medium' ? 1150 : 2100);
  const grassGeo = buildGrassTuftGeometry();
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTuftTex,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.9,
    metalness: 0.0,
  });
  applyWindSway(grassMat, windUniforms, 0.22, 2.4);

  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  for (let i = 0; i < grassCount; i++) {
    const s = rand() * track.length;
    const smp = track.sampleAt(s);
    const side = rand() > 0.5 ? 1 : -1;
    const dist = halfW + 0.65 + rand() * 6.5;
    const p = smp.pos.clone().addScaledVector(smp.right, side * dist);
    const yOff = side < 0 && dist > halfW + 1.2 ? (dist - halfW) * 0.22 : -0.22;
    dummy.position.set(p.x, p.y + yOff, p.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
    const gs = 0.65 + rand() * 0.85;
    dummy.scale.set(gs, gs * (0.75 + rand() * 0.65), gs);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.24 + (rand() - 0.5) * 0.06, 0.18, 0.8 + rand() * 0.2);
    grassInst.setColorAt(i, tint);
  }
  worldGroup.add(grassInst);

  // ---- Leaning Power Poles & Sagging Catenary Wires ----
  const poleWoodMat = new THREE.MeshStandardMaterial({ color: 0x4c4036, roughness: 0.92 });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1e24, transparent: true, opacity: 0.78 });
  const poleTops = [];

  for (let s = 35; s < track.length - 40; s += 54) {
    const smp = track.sampleAt(s);
    const basePt = smp.pos.clone().addScaledVector(smp.right, -(halfW + 3.2));
    basePt.y += 0.6;

    const poleGroup = new THREE.Group();
    poleGroup.position.copy(basePt);
    poleGroup.rotation.y = smp.heading;
    poleGroup.rotation.z = (rand() - 0.5) * 0.08 + 0.04; // slight weathered lean

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 10.5, 8), poleWoodMat);
    pole.position.y = 5.0;
    pole.castShadow = quality !== 'low';
    poleGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), poleWoodMat);
    arm.position.y = 9.4;
    poleGroup.add(arm);

    worldGroup.add(poleGroup);
    poleGroup.updateMatrixWorld(true);

    const leftTip = new THREE.Vector3(-1.05, 9.45, 0).applyMatrix4(poleGroup.matrixWorld);
    const rightTip = new THREE.Vector3(1.05, 9.45, 0).applyMatrix4(poleGroup.matrixWorld);
    poleTops.push([leftTip, rightTip]);
  }

  for (let i = 0; i < poleTops.length - 1; i++) {
    for (let w = 0; w < 2; w++) {
      const a = poleTops[i][w];
      const b = poleTops[i + 1][w];
      const midSag = a.clone().lerp(b, 0.5);
      midSag.y -= 1.45;
      const curve = new THREE.QuadraticBezierCurve3(a, midSag, b);
      const wireGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(10));
      worldGroup.add(new THREE.Line(wireGeo, wireMat));
    }
  }

  // ---- Start Line Banner & Finish Weathered Wooden Torii Gate ----
  const startSmp = track.sampleAt(12);
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(track.roadWidth - 0.4, 0.85),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -3 })
  );
  startLine.position.copy(startSmp.pos).addScaledVector(startSmp.normal, 0.04);
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = startSmp.heading;
  worldGroup.add(startLine);

  const finSmp = track.sampleAt(track.length - 16);
  const toriiGroup = new THREE.Group();
  toriiGroup.position.copy(finSmp.pos);
  toriiGroup.rotation.y = finSmp.heading;

  const toriiTex = createWeatheredToriiTexture();
  const toriiMat = new THREE.MeshStandardMaterial({ map: toriiTex, roughness: 0.68, metalness: 0.05 });
  const darkCapMat = new THREE.MeshStandardMaterial({ color: 0x201d1c, roughness: 0.72 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x61656b, roughness: 0.94 });

  const span = track.roadWidth + 1.8;
  for (const sx of [-span * 0.5, span * 0.5]) {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.76, 1.15, 10), stoneMat);
    stone.position.set(sx, 0.55, 0);
    stone.castShadow = true;
    toriiGroup.add(stone);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 10.6, 12), toriiMat);
    pillar.position.set(sx, 5.8, 0);
    pillar.castShadow = true;
    toriiGroup.add(pillar);
  }

  // Nuki (lower crossbeam)
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(span + 3.2, 0.68, 0.44), toriiMat);
  nuki.position.set(0, 8.6, 0);
  nuki.castShadow = true;
  toriiGroup.add(nuki);

  // Kasagi (upper curved top lintel)
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(span + 5.2, 0.92, 0.98), toriiMat);
  kasagi.position.set(0, 11.15, 0);
  kasagi.castShadow = true;
  toriiGroup.add(kasagi);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(span + 5.6, 0.34, 1.12), darkCapMat);
  cap.position.set(0, 11.68, 0);
  toriiGroup.add(cap);

  // Center plaque
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.7, 0.24), darkCapMat);
  plaque.position.set(0, 9.85, 0);
  toriiGroup.add(plaque);

  // Checkered finish strip painted on asphalt under the torii
  const finStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(track.roadWidth - 0.5, 1.6),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, polygonOffset: true, polygonOffsetFactor: -3 })
  );
  finStrip.rotation.x = -Math.PI / 2;
  finStrip.position.y = 0.05;
  toriiGroup.add(finStrip);

  // Warm glowing hanging lanterns flanking the Torii gate
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe8b0,
    emissive: 0xff9f3b,
    emissiveIntensity: 1.5,
    roughness: 0.4,
  });
  for (const sx of [-span * 0.5 + 1.15, span * 0.5 - 1.15]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6), darkCapMat);
    cord.position.set(sx, 7.9, 0);
    toriiGroup.add(cord);

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), lanternMat);
    lantern.scale.set(0.85, 1.15, 0.85);
    lantern.position.set(sx, 7.15, 0);
    toriiGroup.add(lantern);
  }

  worldGroup.add(toriiGroup);

  // ---- Drifting Golden-Hour Blossom Petals along the Pass ----
  const petalCount = quality === 'low' ? 140 : (quality === 'medium' ? 280 : 460);
  const petalPos = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i++) {
    const s = rand() * track.length;
    const smp = track.sampleAt(s);
    const lat = (rand() - 0.5) * (track.roadWidth + 14);
    const h = 1.2 + rand() * 8.5;
    petalPos[i * 3] = smp.pos.x + smp.right.x * lat;
    petalPos[i * 3 + 1] = smp.pos.y + h;
    petalPos[i * 3 + 2] = smp.pos.z + smp.right.z * lat;
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  const petalMat = new THREE.PointsMaterial({
    color: 0xffc7d4,
    size: 0.24,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const petals = new THREE.Points(petalGeo, petalMat);
  worldGroup.add(petals);

  // ---- Retro Coastal Mountain-Pass Traffic Cars ----
  const carColors = [0xfef08a, 0x7dd3fc, 0xfda4af, 0x86efac, 0xfdba74, 0xe2e8f0, 0xf472b6, 0x93c5fd];
  const cars = [];
  const count = cfg.carCount;
  for (let i = 0; i < count; i++) {
    const startS = 140 + (i / count) * (track.length - 260) + (rand() - 0.5) * 40;
    const oncoming = i % 2 === 0;
    const laneOffset = oncoming ? -2.9 : 2.9;
    const speed = oncoming ? -(9.5 + rand() * 3.5) : (8.5 + rand() * 2.5);
    const mesh = createStyledCar(carColors[i % carColors.length]);
    worldGroup.add(mesh);
    cars.push({
      mesh,
      s: startS,
      initialS: startS,
      laneOffset,
      speed,
      oncoming,
      nearMissed: false,
    });
  }

  return {
    worldGroup,
    sky,
    sunLight,
    cars,
    windUniforms,
    petals,
    dispose() {
      scene.remove(worldGroup);
      envRT.dispose();
    },
  };
}
