import * as THREE from 'three';

/**
 * Three distinct winding downhill mountain tracks, each targeting ~80s race duration
 * at typical 70-85 km/h racing speeds (~1,550 - 1,700 m total length).
 */
export const TRACK_CONFIGS = [
  {
    id: 'hakone',
    name: 'Hakone Pass',
    length: 1650,
    roadWidth: 11.5,
    baseGrade: 0.088,
    sunElevation: 0.42,
    sunAzimuth: 0.65,
    fogColor: 0xbfd4e6,
    fogDensity: 0.00145,
    skyTop: new THREE.Color(0x1f4f8a),
    skyHorizon: new THREE.Color(0xcde0f0),
    sunColor: new THREE.Color(0xfff1d6),
    lakeLevelOffset: -62,
    carCount: 7,
    aiBaseSpeed: 21.6, // m/s (~78 km/h)
    curves: [
      { amp: 0.011, freq: 0.0048, phase: 0.2 },
      { amp: 0.0075, freq: 0.0112, phase: 1.4 },
      { amp: 0.004, freq: 0.021, phase: 2.8 },
    ],
    puddles: [
      { s: 190, len: 38, offset: -1.6, width: 4.8 },
      { s: 380, len: 42, offset: 2.1, width: 5.2 },
      { s: 610, len: 48, offset: 0.0, width: 7.4 },
      { s: 840, len: 36, offset: -2.2, width: 4.6 },
      { s: 1080, len: 50, offset: 1.4, width: 6.8 },
      { s: 1320, len: 44, offset: -0.6, width: 6.2 },
      { s: 1510, len: 34, offset: 0.8, width: 5.6 },
    ],
  },
  {
    id: 'mist-ridge',
    name: 'Mist Ridge',
    length: 1700,
    roadWidth: 11.2,
    baseGrade: 0.092,
    sunElevation: 0.24,
    sunAzimuth: 1.12,
    fogColor: 0xd9c7b8,
    fogDensity: 0.00175,
    skyTop: new THREE.Color(0x284369),
    skyHorizon: new THREE.Color(0xeccba8),
    sunColor: new THREE.Color(0xffcfa0),
    lakeLevelOffset: -70,
    carCount: 8,
    aiBaseSpeed: 22.1,
    curves: [
      { amp: 0.0125, freq: 0.0042, phase: 0.8 },
      { amp: 0.009, freq: 0.0098, phase: 2.1 },
      { amp: 0.0048, freq: 0.0185, phase: 0.4 },
    ],
    puddles: [
      { s: 140, len: 48, offset: 0.4, width: 7.6 },
      { s: 310, len: 52, offset: -1.8, width: 6.4 },
      { s: 520, len: 44, offset: 1.6, width: 6.0 },
      { s: 730, len: 56, offset: 0.0, width: 8.8 },
      { s: 940, len: 42, offset: -2.0, width: 5.8 },
      { s: 1160, len: 58, offset: 1.1, width: 8.2 },
      { s: 1380, len: 46, offset: -0.9, width: 7.0 },
      { s: 1550, len: 40, offset: 0.5, width: 6.4 },
    ],
  },
  {
    id: 'cedar-gorge',
    name: 'Cedar Gorge',
    length: 1620,
    roadWidth: 10.8,
    baseGrade: 0.096,
    sunElevation: 0.62,
    sunAzimuth: 0.35,
    fogColor: 0xb7cde2,
    fogDensity: 0.00125,
    skyTop: new THREE.Color(0x164482),
    skyHorizon: new THREE.Color(0xc3ddf4),
    sunColor: new THREE.Color(0xfff7ea),
    lakeLevelOffset: -74,
    carCount: 9,
    aiBaseSpeed: 22.4,
    curves: [
      { amp: 0.014, freq: 0.0056, phase: 1.6 },
      { amp: 0.0105, freq: 0.013, phase: 0.3 },
      { amp: 0.0055, freq: 0.024, phase: 2.2 },
    ],
    puddles: [
      { s: 220, len: 34, offset: 1.8, width: 4.8 },
      { s: 460, len: 40, offset: -1.4, width: 5.4 },
      { s: 710, len: 44, offset: 0.2, width: 6.6 },
      { s: 990, len: 38, offset: -2.0, width: 5.0 },
      { s: 1240, len: 42, offset: 1.6, width: 6.0 },
      { s: 1470, len: 36, offset: -0.2, width: 5.6 },
    ],
  },
];

export class Track {
  constructor(configIndex = 0) {
    this.config = TRACK_CONFIGS[configIndex] || TRACK_CONFIGS[0];
    this.length = this.config.length;
    this.roadWidth = this.config.roadWidth;
    this.step = 2.0; // arc-length sampling resolution (meters)
    this.samples = [];
    this.buildSamples();
    this.computeBounds();
  }

  buildSamples() {
    const count = Math.ceil(this.length / this.step) + 1;
    let x = 0;
    let y = this.length * this.config.baseGrade + 24;
    let z = 0;
    let heading = 0; // 0 points along -Z

    const { curves, baseGrade, puddles } = this.config;

    for (let i = 0; i < count; i++) {
      const s = i * this.step;

      // Gently straighten start (0-65m) and finish (last 75m)
      const startRamp = THREE.MathUtils.smoothstep(s, 0, 75);
      const endRamp = 1 - THREE.MathUtils.smoothstep(s, this.length - 95, this.length - 10);
      const env = startRamp * endRamp;

      let curvature = 0;
      for (const c of curves) {
        curvature += Math.sin(s * c.freq + c.phase) * c.amp;
      }
      curvature *= env;

      // Undulating realistic downhill grade
      const gradeWave = Math.sin(s * 0.0085 + 0.5) * 0.02 + Math.cos(s * 0.017) * 0.01;
      const grade = THREE.MathUtils.clamp(baseGrade + gradeWave * env, 0.055, 0.135);

      const tangent = new THREE.Vector3(
        -Math.sin(heading),
        -grade,
        -Math.cos(heading)
      ).normalize();

      const right = new THREE.Vector3(
        Math.cos(heading),
        0,
        -Math.sin(heading)
      ).normalize();

      const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();

      // Check puddle coverage
      let wetFactor = 0;
      for (const p of puddles) {
        const d = Math.abs(s - p.s);
        if (d < p.len * 0.5) {
          wetFactor = Math.max(wetFactor, 1 - d / (p.len * 0.5));
        }
      }

      this.samples.push({
        s,
        pos: new THREE.Vector3(x, y, z),
        tangent,
        right,
        normal,
        heading,
        curvature,
        grade,
        wetFactor,
      });

      // Integrate forward
      heading += curvature * this.step;
      x -= Math.sin(heading) * this.step;
      z -= Math.cos(heading) * this.step;
      y -= grade * this.step;
    }

    this.finishY = this.samples[this.samples.length - 1].pos.y;
    this.lakeY = this.finishY + this.config.lakeLevelOffset;
  }

  computeBounds() {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const smp of this.samples) {
      if (smp.pos.x < minX) minX = smp.pos.x;
      if (smp.pos.x > maxX) maxX = smp.pos.x;
      if (smp.pos.z < minZ) minZ = smp.pos.z;
      if (smp.pos.z > maxZ) maxZ = smp.pos.z;
    }
    this.bounds = { minX, maxX, minZ, maxZ };
  }

  /**
   * Smoothly interpolate track frame at arc-length s (meters).
   */
  sampleAt(s, out = null) {
    const clamped = THREE.MathUtils.clamp(s, 0, this.length);
    const f = clamped / this.step;
    const i0 = Math.floor(f);
    const i1 = Math.min(this.samples.length - 1, i0 + 1);
    const t = f - i0;
    const a = this.samples[i0];
    const b = this.samples[i1];

    const res = out || {
      s: 0,
      pos: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      heading: 0,
      curvature: 0,
      grade: 0,
      wetFactor: 0,
    };

    res.s = clamped;
    res.pos.lerpVectors(a.pos, b.pos, t);
    res.tangent.lerpVectors(a.tangent, b.tangent, t).normalize();
    res.right.lerpVectors(a.right, b.right, t).normalize();
    res.normal.lerpVectors(a.normal, b.normal, t).normalize();
    res.heading = a.heading + (b.heading - a.heading) * t;
    res.curvature = a.curvature + (b.curvature - a.curvature) * t;
    res.grade = a.grade + (b.grade - a.grade) * t;
    res.wetFactor = a.wetFactor + (b.wetFactor - a.wetFactor) * t;
    return res;
  }

  /**
   * Check if rider at (s, lateral) is inside a wet puddle.
   */
  getPuddleDepth(s, lateral) {
    for (const p of this.config.puddles) {
      const ds = Math.abs(s - p.s) / (p.len * 0.5);
      if (ds >= 1) continue;
      const dl = Math.abs(lateral - p.offset) / (p.width * 0.5);
      if (dl >= 1) continue;
      const v = (1 - ds * ds) * (1 - dl * dl);
      if (v > 0.05) return v;
    }
    return 0;
  }
}
