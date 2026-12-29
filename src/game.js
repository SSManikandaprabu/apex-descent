import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import { Track } from './tracks.js';
import { createSkater } from './skater.js';
import { buildWorld } from './world.js';
import { createParticleTexture } from './textures.js';
import { SoundEngine } from './audio.js';

/**
 * Custom subtle radial motion blur + cinematic color grading pass.
 */
const MotionGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBlur: { value: 0.0 },
    uContrast: { value: 1.0 },
    uSaturation: { value: 1.14 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBlur;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;
    void main() {
      vec2 center = vec2(0.5, 0.5);
      vec2 dir = vUv - center;
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (uBlur > 0.0005) {
        vec3 sum = col * 0.4;
        sum += texture2D(tDiffuse, vUv - dir * uBlur * 0.4).rgb * 0.25;
        sum += texture2D(tDiffuse, vUv - dir * uBlur * 0.85).rgb * 0.2;
        sum += texture2D(tDiffuse, vUv - dir * uBlur * 1.3).rgb * 0.15;
        col = sum;
      }
      // Subtle color grading
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(luma), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

class ParticlePool {
  constructor(scene, maxCount = 240, size = 0.65, color = 0xe8f4ff) {
    this.maxCount = maxCount;
    this.positions = new Float32Array(maxCount * 3);
    this.velocities = new Float32Array(maxCount * 3);
    this.life = new Float32Array(maxCount);
    this.maxLife = new Float32Array(maxCount);
    this.cursor = 0;

    for (let i = 0; i < maxCount; i++) {
      this.positions[i * 3 + 1] = -9999;
      this.life[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const mat = new THREE.PointsMaterial({
      map: createParticleTexture(),
      color,
      size,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  emit(pos, vel, duration = 0.55) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.maxCount;
    this.positions[i * 3] = pos.x;
    this.positions[i * 3 + 1] = pos.y;
    this.positions[i * 3 + 2] = pos.z;
    this.velocities[i * 3] = vel.x;
    this.velocities[i * 3 + 1] = vel.y;
    this.velocities[i * 3 + 2] = vel.z;
    this.life[i] = duration;
    this.maxLife[i] = duration;
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.maxCount; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.positions[i * 3 + 1] = -9999;
        continue;
      }
      this.positions[i * 3] += this.velocities[i * 3] * dt;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
      this.velocities[i * 3 + 1] -= 9.8 * dt;
    }
    if (any) {
      this.points.geometry.attributes.position.needsUpdate = true;
    }
  }
}

export class Game {
  constructor(canvas, uiCallbacks) {
    this.canvas = canvas;
    this.ui = uiCallbacks;
    this.sound = new SoundEngine();

    this.quality = 'medium';
    this.trackIndex = 0;
    this.mode = 'menu'; // 'menu' | 'countdown' | 'racing' | 'paused' | 'finished'

    this.input = { left: false, right: false, up: false, slide: false, jump: false };
    this.jumpQueued = false;

    this.initRenderer();
    this.initSceneObjects();
    this.loadTrack(0);

    this.lastTime = performance.now();
    this.clockTime = 0;
    this.rafId = requestAnimationFrame((t) => this.loop(t));
    window.addEventListener('resize', () => this.onResize());
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 2600);

    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.22,
      0.45,
      0.92
    );
    this.composer.addPass(this.bloomPass);

    this.gradePass = new ShaderPass(MotionGradeShader);
    this.composer.addPass(this.gradePass);

    this.applyQuality(this.quality, false);
  }

  initSceneObjects() {
    const handleAssetError = (msg) => {
      if (this.ui && this.ui.onAssetError) this.ui.onAssetError(msg);
    };

    this.playerSkater = createSkater({ isRival: false, onError: handleAssetError });
    this.scene.add(this.playerSkater.root);

    this.rivalSkater = createSkater({ isRival: true, onError: handleAssetError });
    this.scene.add(this.rivalSkater.root);

    this.sprayPool = new ParticlePool(this.scene, 260, 0.72, 0xdff2ff);
    this.dustPool = new ParticlePool(this.scene, 180, 0.52, 0xe8e2d8);
    this.trailPool = new ParticlePool(this.scene, 220, 0.32, 0x202a36);

    // Pre-allocated temp vectors
    this._tmpSmp = null;
    this._tmpPos = new THREE.Vector3();
    this._tmpCamTarget = new THREE.Vector3();
    this._tmpLookAt = new THREE.Vector3();
    this._tmpVel = new THREE.Vector3();
    this._tmpEmit = new THREE.Vector3();
    this.camRoll = 0;
    this.camShake = 0;
    this.menuAngle = 0;
  }

  applyQuality(level, reloadWorld = true) {
    this.quality = level;
    const dpr = window.devicePixelRatio || 1;
    if (level === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.0));
      this.renderer.shadowMap.enabled = false;
      this.bloomPass.enabled = false;
      this.gradePass.enabled = false;
    } else if (level === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.2;
      this.gradePass.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2.0));
      this.renderer.shadowMap.enabled = true;
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.28;
      this.gradePass.enabled = true;
    }
    this.onResize();
    if (reloadWorld && this.track) {
      this.rebuildWorld();
    }
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  loadTrack(index) {
    this.trackIndex = index;
    this.track = new Track(index);
    this.rebuildWorld();
    this.resetRaceState();
  }

  rebuildWorld() {
    if (this.world) {
      this.world.dispose();
    }
    const handleAssetError = (msg) => {
      if (this.ui && this.ui.onAssetError) this.ui.onAssetError(msg);
    };
    this.world = buildWorld(this.scene, this.renderer, this.track, this.quality, handleAssetError);
  }

  resetRaceState() {
    this.raceTime = 0;
    this.countdownTimer = 0;
    this.lastCountdownNum = 4;

    this.player = {
      s: 12,
      lateral: 1.5,
      lateralVel: 0,
      speed: 14.2, // ~51 km/h start roll
      height: 0,
      vy: 0,
      grounded: true,
      sliding: false,
      slideTimer: 0,
      slideScoreAcc: 0,
      fallTimer: 0,
      steerSmooth: 0,
      wasAhead: false,
      wetDepth: 0,
    };

    this.rival = {
      s: 14,
      lateral: -1.4,
      speed: this.track.config.aiBaseSpeed * 0.8,
      targetLane: -1.4,
    };

    this.score = 0;
    this.multiplier = 1;
    this.comboTimer = 0;
    this.tricksLanded = 0;
    this.finishPlace = 1;
    this.camShake = 0;

    // Reset cars
    for (const c of this.world.cars) {
      c.s = c.initialS;
      c.nearMissed = false;
    }

    this.syncWorldPositions(0.016);
    this.updateHUD();
  }

  startRace(trackIndex = this.trackIndex) {
    this.sound.unlock();
    if (trackIndex !== this.trackIndex) {
      this.loadTrack(trackIndex);
    } else {
      this.resetRaceState();
    }
    this.mode = 'countdown';
    this.countdownTimer = 2.6;
    this.lastCountdownNum = 4;
    this.ui.onStateChange(this.mode, this.track.config.name);
  }

  togglePause() {
    if (this.mode === 'racing') {
      this.mode = 'paused';
      this.sound.updateContinuous({ active: false, speedKmh: 0, sliding: false, grounded: true, wetDepth: 0 });
      this.ui.onStateChange(this.mode, this.track.config.name);
    } else if (this.mode === 'paused') {
      this.mode = 'racing';
      this.lastTime = performance.now();
      this.ui.onStateChange(this.mode, this.track.config.name);
    }
  }

  goToMenu() {
    this.mode = 'menu';
    this.resetRaceState();
    this.sound.updateContinuous({ active: false, speedKmh: 0, sliding: false, grounded: true, wetDepth: 0 });
    this.ui.onStateChange(this.mode, this.track.config.name);
  }

  queueJump() {
    if (this.mode === 'racing' && this.player.grounded && this.player.fallTimer <= 0) {
      this.jumpQueued = true;
    }
  }

  addScore(points, label, style = 'trick') {
    const gained = Math.round(points * this.multiplier);
    this.score += gained;
    this.comboTimer = 4.2;
    this.multiplier = Math.min(8, this.multiplier + 1);
    this.tricksLanded++;
    this.ui.onPopup(`${label} +${gained}`, style);
    if (style === 'overtake') {
      this.sound.playOvertake();
    } else {
      this.sound.playScore();
    }
  }

  loop(now) {
    this.rafId = requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.clockTime += dt;

    if (this.world) {
      this.world.sky.uniforms.uTime.value = this.clockTime;
      if (this.world.windUniforms) {
        this.world.windUniforms.uTime.value = this.clockTime;
      }
      if (this.world.petals) {
        this.world.petals.position.x = Math.sin(this.clockTime * 0.4) * 1.8;
        this.world.petals.position.y = Math.cos(this.clockTime * 0.35) * 0.8;
      }
    }

    if (this.mode === 'countdown') {
      this.countdownTimer -= dt;
      const n = Math.ceil(this.countdownTimer);
      if (n !== this.lastCountdownNum && n >= 1 && n <= 3) {
        this.lastCountdownNum = n;
        this.ui.onCountdown(String(n));
        this.sound.playTone(440, 440, 0.12, 'triangle', 0.12);
      }
      if (this.countdownTimer <= 0) {
        this.mode = 'racing';
        this.ui.onCountdown('GO!');
        this.sound.playTone(660, 880, 0.22, 'triangle', 0.16);
        this.ui.onStateChange(this.mode, this.track.config.name);
      }
      this.syncWorldPositions(dt);
      this.updateChaseCamera(dt, false);
    } else if (this.mode === 'racing') {
      this.raceTime += dt;
      this.updatePhysics(dt);
      this.updateRival(dt);
      this.updateCars(dt);
      this.sprayPool.update(dt);
      this.dustPool.update(dt);
      this.trailPool.update(dt);
      this.syncWorldPositions(dt);
      this.updateChaseCamera(dt, true);
      this.updateHUD();
      this.sound.updateContinuous({
        active: true,
        speedKmh: this.player.speed * 3.6,
        sliding: this.player.sliding,
        grounded: this.player.grounded,
        wetDepth: this.player.wetDepth,
      });
    } else if (this.mode === 'finished') {
      // Coast gently past the torii gate with victory pose
      this.player.speed = Math.max(0, this.player.speed - 6.5 * dt);
      this.player.s = Math.min(this.track.length + 28, this.player.s + this.player.speed * dt);
      this.syncWorldPositions(dt);
      this.updateVictoryCamera(dt);
      this.sprayPool.update(dt);
      this.dustPool.update(dt);
    } else if (this.mode === 'menu') {
      this.menuAngle += dt * 0.24;
      this.syncWorldPositions(dt);
      this.updateMenuCamera();
    }

    // Keep shadow map frustum centered near the player
    if (this.world && this.world.sunLight) {
      const pPos = this.playerSkater.root.position;
      this.world.sunLight.position.copy(pPos).addScaledVector(this.world.sky.sunDir, 95);
      this.world.sunLight.target.position.copy(pPos);
      this.world.sunLight.target.updateMatrixWorld();
    }

    if (this.quality === 'low') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  updatePhysics(dt) {
    const p = this.player;
    const smp = this.track.sampleAt(p.s, this._tmpSmp);
    this._tmpSmp = smp;

    const steerInput = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    p.steerSmooth = THREE.MathUtils.lerp(p.steerSmooth, steerInput, Math.min(1, dt * 10));

    if (p.fallTimer > 0) {
      p.fallTimer -= dt;
      p.speed = Math.max(10, p.speed - 8 * dt);
      p.sliding = false;
      p.s += p.speed * dt;
      return;
    }

    // Sliding requires grounded + Space
    const wasSliding = p.sliding;
    p.sliding = this.input.slide && p.grounded;
    if (p.sliding) {
      p.slideTimer += dt;
      p.slideScoreAcc += dt * (p.speed * 5.2);
    } else if (wasSliding) {
      if (p.slideTimer > 0.28) {
        const pts = Math.max(100, Math.round(p.slideScoreAcc));
        this.addScore(pts, 'Slide', 'trick');
      }
      p.slideTimer = 0;
      p.slideScoreAcc = 0;
    }

    // Jump trigger
    if (this.jumpQueued && p.grounded) {
      this.jumpQueued = false;
      p.grounded = false;
      p.vy = 6.2;
      this.sound.playJump();
    }

    // Gravity + aero drag downhill physics
    // Targets 50 - 100 km/h (13.9 - 27.8 m/s)
    const gravityAccel = 9.81 * smp.grade * 1.45;
    const tuckBonus = this.input.up && !p.sliding ? 2.65 : 0;
    const slideDrag = p.sliding ? 6.2 : 0;
    const carveDrag = Math.abs(p.steerSmooth) * 0.72;
    const aeroDrag = 0.0041 * p.speed * p.speed * (this.input.up ? 0.72 : 1.0);

    p.speed += (gravityAccel + tuckBonus - aeroDrag - slideDrag - carveDrag) * dt;
    p.speed = THREE.MathUtils.clamp(p.speed, 13.8, 28.4); // 50 - 102 km/h

    // Lateral steering + realistic corner centrifugal drift
    const centrifugal = smp.curvature * p.speed * p.speed * 0.62;
    const gripFactor = p.sliding ? 1.55 : 1.0;
    const steerForce = p.steerSmooth * (p.grounded ? 15.5 : 8.5) * gripFactor;
    const lateralDamping = p.sliding ? 2.8 : 5.4;

    p.lateralVel += (steerForce - centrifugal) * dt;
    p.lateralVel -= p.lateralVel * lateralDamping * dt;
    p.lateral += p.lateralVel * dt;

    // Road edge / guardrail bounce
    const maxLat = this.track.roadWidth * 0.5 - 0.62;
    if (Math.abs(p.lateral) > maxLat) {
      p.lateral = Math.sign(p.lateral) * maxLat;
      p.lateralVel *= -0.35;
      p.speed = Math.max(13.8, p.speed - 2.2);
      this.camShake = Math.max(this.camShake, 0.22);
    }

    // Vertical jump arc
    if (!p.grounded) {
      p.vy -= 17.5 * dt;
      p.height += p.vy * dt;
      if (p.height <= 0) {
        p.height = 0;
        p.vy = 0;
        p.grounded = true;
        this.sound.playLand();
        this.camShake = Math.max(this.camShake, 0.14);
        this.addScore(150, 'Jump', 'trick');
      }
    }

    // Advance down road
    p.s += p.speed * dt;

    // Check wet puddle depth & emit spray/trails
    p.wetDepth = p.grounded ? this.track.getPuddleDepth(p.s, p.lateral) : 0;
    const rPos = this.playerSkater.root.position;
    if (p.wetDepth > 0.08) {
      const nSpray = this.quality === 'high' ? 4 : 2;
      for (let i = 0; i < nSpray; i++) {
        this._tmpEmit.set(
          rPos.x + (Math.random() - 0.5) * 0.45,
          rPos.y + 0.12,
          rPos.z + (Math.random() - 0.5) * 0.45
        );
        this._tmpVel.set(
          (Math.random() - 0.5) * 3.8,
          2.2 + Math.random() * 2.8,
          (Math.random() - 0.5) * 3.8
        );
        this.sprayPool.emit(this._tmpEmit, this._tmpVel, 0.48);
      }
    }
    if (p.sliding && p.grounded) {
      this._tmpEmit.set(rPos.x + (Math.random() - 0.5) * 0.3, rPos.y + 0.08, rPos.z + (Math.random() - 0.5) * 0.3);
      this._tmpVel.set((Math.random() - 0.5) * 2.0, 0.9 + Math.random() * 1.2, (Math.random() - 0.5) * 2.0);
      this.dustPool.emit(this._tmpEmit, this._tmpVel, 0.42);
    }
    // Subtle dark wet tire/wheel trail on road
    if (p.grounded && (p.wetDepth > 0.05 || p.sliding)) {
      this._tmpEmit.set(rPos.x, rPos.y + 0.04, rPos.z);
      this._tmpVel.set(0, 0, 0);
      this.trailPool.emit(this._tmpEmit, this._tmpVel, 0.85);
    }

    // Combo decay timer
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.multiplier = 1;
      }
    }

    // Check overtakes of Kai
    const isAhead = p.s > this.rival.s;
    if (isAhead && !p.wasAhead && this.raceTime > 1.5) {
      this.addScore(350, 'Past Kai!', 'overtake');
    }
    p.wasAhead = isAhead;

    // Check Finish Torii Gate
    if (p.s >= this.track.length - 16) {
      this.mode = 'finished';
      this.finishPlace = p.s >= this.rival.s ? 1 : 2;
      this.sound.playVictory();
      this.ui.onFinish({
        place: this.finishPlace,
        time: this.raceTime,
        score: this.score,
        tricks: this.tricksLanded,
        gapMeters: Math.round(p.s - this.rival.s),
      });
      this.ui.onStateChange('finished', this.track.config.name);
    }
  }

  updateRival(dt) {
    const r = this.rival;
    const gap = this.player.s - r.s;
    // Gentle competitive rubber-banding so Kai stays an exciting rival
    const rubber = THREE.MathUtils.clamp(gap * 0.08, -2.8, 3.2);
    const targetSpeed = this.track.config.aiBaseSpeed + rubber;
    r.speed = THREE.MathUtils.lerp(r.speed, targetSpeed, Math.min(1, dt * 1.8));
    r.s += r.speed * dt;

    // Smooth racing line apex hugging
    const smp = this.track.sampleAt(r.s);
    r.targetLane = THREE.MathUtils.clamp(-smp.curvature * 180, -2.8, 2.8);
    r.lateral = THREE.MathUtils.lerp(r.lateral, r.targetLane, Math.min(1, dt * 2.2));
  }

  updateCars(dt) {
    const p = this.player;
    for (const c of this.world.cars) {
      c.s += c.speed * dt;
      if (c.s < 80) c.s = this.track.length - 120;
      if (c.s > this.track.length - 60) c.s = 120;

      const smp = this.track.sampleAt(c.s);
      c.mesh.position.copy(smp.pos).addScaledVector(smp.right, c.laneOffset);
      c.mesh.rotation.y = smp.heading + (c.oncoming ? Math.PI : 0);

      // Collision / Near-miss detection
      const ds = Math.abs(c.s - p.s);
      const dl = Math.abs(c.laneOffset - p.lateral);
      if (ds < 2.6 && dl < 1.32 && p.height < 1.05 && p.fallTimer <= 0) {
        // Bump / fall recovery
        p.fallTimer = 0.85;
        p.speed = Math.max(11.5, p.speed * 0.62);
        p.lateralVel += Math.sign(p.lateral - c.laneOffset || 1) * 7.5;
        this.camShake = 0.55;
        this.multiplier = 1;
        this.comboTimer = 0;
        this.sound.playCrash();
        this.ui.onPopup('Wipeout!', 'warning');
      } else if (!c.nearMissed && ds < 3.4 && dl < 2.5 && p.fallTimer <= 0) {
        c.nearMissed = true;
        this.addScore(250, 'Near Miss!', 'trick');
      }
    }
  }

  syncWorldPositions(dt) {
    const pSmp = this.track.sampleAt(this.player.s);
    this.playerSkater.root.position.copy(pSmp.pos)
      .addScaledVector(pSmp.right, this.player.lateral)
      .addScaledVector(pSmp.normal, this.player.height);
    this.playerSkater.root.rotation.set(-pSmp.grade * 0.65, pSmp.heading, 0);
    this.playerSkater.updateAnimation(dt, {
      speed: this.player.speed,
      steer: this.player.steerSmooth,
      tuck: this.input.up,
      sliding: this.player.sliding,
      grounded: this.player.grounded,
      fallen: this.player.fallTimer > 0,
      victory: this.mode === 'finished',
      time: this.clockTime,
    });

    const rSmp = this.track.sampleAt(this.rival.s);
    this.rivalSkater.root.position.copy(rSmp.pos)
      .addScaledVector(rSmp.right, this.rival.lateral);
    this.rivalSkater.root.rotation.set(-rSmp.grade * 0.65, rSmp.heading, 0);
    this.rivalSkater.updateAnimation(dt, {
      speed: this.rival.speed,
      steer: THREE.MathUtils.clamp(-rSmp.curvature * 55, -0.8, 0.8),
      tuck: Math.abs(rSmp.curvature) < 0.004,
      sliding: Math.abs(rSmp.curvature) > 0.011,
      grounded: true,
      fallen: false,
      victory: false,
      time: this.clockTime + 0.7,
    });
  }

  updateChaseCamera(dt, racing) {
    const pSmp = this.track.sampleAt(this.player.s);
    const speedRatio = THREE.MathUtils.clamp((this.player.speed - 13.8) / 14.5, 0, 1);

    // Dynamic FOV widens at high speed
    const targetFov = 60 + speedRatio * 20;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
    this.camera.updateProjectionMatrix();

    // Post-processing subtle radial motion blur at high speed
    this.gradePass.uniforms.uBlur.value = speedRatio * speedRatio * 0.014;
    const speedOverlay = document.getElementById('speed-overlay');
    if (speedOverlay) {
      speedOverlay.style.opacity = String(racing ? (speedRatio * 0.85).toFixed(2) : 0);
    }

    // Low third-person chase camera behind & slightly above rider
    const dist = 4.6 + speedRatio * 0.85;
    const height = 2.05 - (this.input.up ? 0.25 : 0);
    this._tmpCamTarget.copy(this.playerSkater.root.position)
      .addScaledVector(pSmp.tangent, -dist)
      .addScaledVector(pSmp.right, this.player.steerSmooth * 0.65);
    this._tmpCamTarget.y += height;

    // Subtle shake
    if (this.camShake > 0.001) {
      this._tmpCamTarget.x += (Math.random() - 0.5) * this.camShake;
      this._tmpCamTarget.y += (Math.random() - 0.5) * this.camShake;
      this.camShake = Math.max(0, this.camShake - dt * 1.4);
    }

    this.camera.position.lerp(this._tmpCamTarget, Math.min(1, dt * 10));

    this._tmpLookAt.copy(this.playerSkater.root.position)
      .addScaledVector(pSmp.tangent, 12.0);
    this._tmpLookAt.y += 1.05;
    this.camera.lookAt(this._tmpLookAt);

    // Tilt camera smoothly into corners
    const targetRoll = -this.player.steerSmooth * 0.075 - pSmp.curvature * 1.8;
    this.camRoll = THREE.MathUtils.lerp(this.camRoll, targetRoll, Math.min(1, dt * 7));
    this.camera.rotation.z += this.camRoll;
  }

  updateVictoryCamera(dt) {
    const pPos = this.playerSkater.root.position;
    const pSmp = this.track.sampleAt(Math.min(this.track.length, this.player.s));
    this._tmpCamTarget.copy(pPos)
      .addScaledVector(pSmp.tangent, 4.8)
      .addScaledVector(pSmp.right, 2.6);
    this._tmpCamTarget.y += 1.8;
    this.camera.position.lerp(this._tmpCamTarget, Math.min(1, dt * 3));
    this.camera.lookAt(pPos.x, pPos.y + 1.2, pPos.z);
  }

  updateMenuCamera() {
    const focus = this.playerSkater.root.position;
    const r = 7.5;
    this.camera.position.set(
      focus.x + Math.sin(this.menuAngle) * r,
      focus.y + 2.8,
      focus.z + Math.cos(this.menuAngle) * r
    );
    this.camera.lookAt(focus.x, focus.y + 1.0, focus.z - 2.0);
  }

  updateHUD() {
    this.ui.onHUD({
      time: this.raceTime,
      speedKmh: Math.round(this.player.speed * 3.6),
      gapMeters: Math.round(this.player.s - this.rival.s),
      progress: THREE.MathUtils.clamp(this.player.s / (this.track.length - 16), 0, 1),
      score: this.score,
      multiplier: this.multiplier,
      comboFrac: THREE.MathUtils.clamp(this.comboTimer / 4.2, 0, 1),
      tricks: this.tricksLanded,
      stateLabel: this.player.fallTimer > 0
        ? 'RECOVERING'
        : this.player.sliding
          ? 'POWERSLIDE'
          : !this.player.grounded
            ? 'AIRBORNE'
            : this.input.up
              ? 'TUCKING'
              : 'CARVING',
      track: this.track,
      playerS: this.player.s,
      rivalS: this.rival.s,
    });
  }
}
