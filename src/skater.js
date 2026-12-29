import * as THREE from 'three';
import { createWoodDeckTexture, createGripTapeTexture } from './textures.js';

/**
 * Stylized downhill longboard skater with crisp silhouette, bold stripe for readability,
 * fluttering scarf & hoodie hem, and smooth pose blending (crouch, tuck, carve, slide, jump, fall, victory).
 */
export function createSkater({ isRival = false } = {}) {
  const root = new THREE.Group();
  const boardPivot = new THREE.Group();
  root.add(boardPivot);

  // ---- Longboard Deck, Trucks & Spinning Wheels ----
  const accentHex = isRival ? '#38bdf8' : '#ff6b2b';
  const deckTex = createWoodDeckTexture(accentHex);
  const gripTex = createGripTapeTexture();

  const deckLength = 1.14;
  const deckWidth = 0.28;
  const deckGeo = new THREE.BoxGeometry(deckWidth, 0.022, deckLength, 4, 1, 8);
  const posAttr = deckGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const z = posAttr.getZ(i);
    const x = posAttr.getX(i);
    const normZ = Math.abs(z) / (deckLength * 0.5);
    const taper = 1 - Math.pow(normZ, 2.8) * 0.42;
    posAttr.setX(i, x * taper);
    if (normZ > 0.72) {
      posAttr.setY(i, posAttr.getY(i) + (normZ - 0.72) * 0.09);
    }
  }
  deckGeo.computeVertexNormals();

  const woodMat = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.45, metalness: 0.05 });
  const gripMat = new THREE.MeshStandardMaterial({ map: gripTex, roughness: 0.9, metalness: 0.0 });
  const sideMat = new THREE.MeshStandardMaterial({ color: isRival ? 0x0ea5e9 : 0xff6b2b, roughness: 0.5 });

  const deck = new THREE.Mesh(deckGeo, [sideMat, sideMat, gripMat, woodMat, sideMat, sideMat]);
  deck.position.y = 0.118;
  deck.castShadow = true;
  deck.receiveShadow = true;
  boardPivot.add(deck);

  const truckMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.28 });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0x38bdf8 : 0xff6b2b,
    emissive: isRival ? 0x0284c7 : 0xea580c,
    emissiveIntensity: 0.22,
    roughness: 0.35,
  });

  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.048, 14);
  wheelGeo.rotateZ(Math.PI / 2);

  for (const tz of [-0.39, 0.39]) {
    const axle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.024, 0.03), truckMat);
    axle.position.set(0, 0.072, tz);
    axle.castShadow = true;
    boardPivot.add(axle);

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.044, 0.07), truckMat);
    base.position.set(0, 0.095, tz);
    boardPivot.add(base);

    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(side * 0.135, 0.04, tz);
      wheel.castShadow = true;
      boardPivot.add(wheel);
      wheels.push(wheel);
    }
  }

  // ---- Stylized Rider ----
  const hoodieMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0xdc2626 : 0x1e3a5f,
    roughness: 0.78,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0xfff8e7 : 0xfbbf24,
    roughness: 0.62,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0x1e293b : 0x181c26,
    roughness: 0.85,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0xe8b896 : 0xf1c29b,
    roughness: 0.62,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0xf8fafc : 0xff6b2b,
    roughness: 0.55,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xfffdf7, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: isRival ? 0x2f2018 : 0x1b1615, roughness: 0.72 });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0xfff8e7 : 0xff6b2b,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });

  const riderPivot = new THREE.Group();
  riderPivot.position.set(0, 0.128, 0);
  boardPivot.add(riderPivot);

  const hips = new THREE.Group();
  hips.position.set(0, 0.8, 0);
  riderPivot.add(hips);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.21), shortsMat);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  const makeLeg = (xOffset, zOffset) => {
    const hipJoint = new THREE.Group();
    hipJoint.position.set(xOffset, -0.02, zOffset);
    hips.add(hipJoint);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 6, 10), shortsMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    hipJoint.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.34;
    hipJoint.add(knee);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.23, 6, 10), skinMat);
    calf.position.y = -0.17;
    calf.castShadow = true;
    knee.add(calf);

    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.043, 0.1, 10), soleMat);
    sock.position.y = -0.3;
    knee.add(sock);

    const shoe = new THREE.Group();
    shoe.position.set(0, -0.38, 0.045);
    knee.add(shoe);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.072, 0.25), shoeMat);
    upper.castShadow = true;
    shoe.add(upper);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.026, 0.26), soleMat);
    sole.position.y = -0.036;
    shoe.add(sole);

    return { hipJoint, knee, shoe };
  };

  const frontLeg = makeLeg(-0.09, -0.13);
  const backLeg = makeLeg(0.09, 0.13);

  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  hips.add(torso);

  const chestMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.205, 0.5, 10), hoodieMat);
  chestMesh.scale.set(1.08, 1.0, 0.78);
  chestMesh.position.y = 0.25;
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.068, 0.31), trimMat);
  stripe.position.set(0, 0.32, 0.0);
  torso.add(stripe);

  const hemCloth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.07), hoodieMat);
  hemCloth.position.set(0, 0.05, 0.14);
  hemCloth.castShadow = true;
  torso.add(hemCloth);

  const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), hoodieMat);
  hoodBack.scale.set(1.12, 0.88, 1.2);
  hoodBack.position.set(0, 0.46, 0.11);
  hoodBack.castShadow = true;
  torso.add(hoodBack);

  const scarf1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.36), scarfMat);
  scarf1.position.set(0.04, 0.49, 0.24);
  scarf1.castShadow = true;
  torso.add(scarf1);
  const scarf2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.3), scarfMat);
  scarf2.position.set(0, 0, 0.28);
  scarf1.add(scarf2);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.53, -0.02);
  torso.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.056, 0.1, 10), skinMat);
  neck.position.y = 0.02;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 14), skinMat);
  head.scale.set(0.96, 1.06, 1.0);
  head.position.y = 0.14;
  head.castShadow = true;
  headGroup.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.set(0, 0.145, 0.015);
  hair.castShadow = true;
  headGroup.add(hair);

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.018, 6, 16), trimMat);
  band.rotation.x = Math.PI * 0.46;
  band.position.set(0, 0.175, 0);
  headGroup.add(band);

  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.22, 0.43, 0);
    torso.add(shoulder);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 6, 10), hoodieMat);
    upperArm.position.y = -0.13;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.25;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.19, 6, 10), hoodieMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), trimMat);
    hand.position.y = -0.25;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const animState = {
    crouch: 0.35,
    lean: 0,
    slide: 0,
    air: 0,
    fall: 0,
    victory: 0,
    wheelAngle: 0,
  };

  function updateAnimation(dt, {
    speed = 18,
    steer = 0,
    tuck = false,
    sliding = false,
    grounded = true,
    fallen = false,
    victory = false,
    time = 0,
  }) {
    animState.wheelAngle += (speed / 0.04) * dt * 0.55;
    for (const w of wheels) {
      w.rotation.x = -animState.wheelAngle;
    }

    const lerpRate = Math.min(1, dt * 10);
    animState.crouch = THREE.MathUtils.lerp(animState.crouch, victory ? 0.05 : (sliding ? 0.92 : (tuck ? 0.85 : (!grounded ? 0.52 : 0.34))), lerpRate);
    animState.lean = THREE.MathUtils.lerp(animState.lean, victory ? 0 : steer, lerpRate);
    animState.slide = THREE.MathUtils.lerp(animState.slide, sliding && grounded ? 1 : 0, lerpRate);
    animState.air = THREE.MathUtils.lerp(animState.air, grounded ? 0 : 1, Math.min(1, dt * 12));
    animState.fall = THREE.MathUtils.lerp(animState.fall, fallen ? 1 : 0, lerpRate);
    animState.victory = THREE.MathUtils.lerp(animState.victory, victory ? 1 : 0, lerpRate);

    const c = animState.crouch;
    const l = animState.lean;
    const sl = animState.slide;
    const air = animState.air;
    const f = animState.fall;
    const v = animState.victory;

    boardPivot.rotation.y = sl * (l >= 0 ? -0.92 : 0.92);
    boardPivot.rotation.z = -l * 0.25 - sl * Math.sign(l || 1) * 0.14;
    boardPivot.rotation.x = air * 0.28 + Math.sin(time * 8) * 0.02 * (1 - sl);

    const waveFreq = 12 + speed * 0.42;
    const waveAmp = Math.min(0.42, 0.1 + speed * 0.011);
    scarf1.rotation.x = 0.12 + Math.sin(time * waveFreq) * waveAmp;
    scarf1.rotation.y = -l * 0.45 + Math.cos(time * waveFreq * 0.7) * 0.22;
    scarf2.rotation.x = Math.sin(time * waveFreq - 1.0) * waveAmp * 1.15;
    hemCloth.rotation.x = 0.24 + waveAmp * 0.8 + Math.sin(time * waveFreq * 1.1) * waveAmp * 0.35;

    hips.position.y = 0.8 - c * 0.24 - f * 0.34 + v * 0.06;
    hips.rotation.y = 0.56 - sl * 0.35 - v * 0.5;
    hips.rotation.z = f * 0.85;
    hips.rotation.x = f * 0.45;

    const kneeBend = 0.32 + c * 0.92 + air * 0.42;
    frontLeg.hipJoint.rotation.x = -kneeBend * 0.58;
    frontLeg.knee.rotation.x = kneeBend;
    backLeg.hipJoint.rotation.x = -kneeBend * 0.46 + sl * 0.28;
    backLeg.knee.rotation.x = kneeBend * 0.9;

    torso.rotation.x = 0.18 + c * 0.7 - v * 0.26;
    torso.rotation.z = -l * 0.3 - sl * 0.18;
    torso.rotation.y = -0.35 + l * 0.22 + sl * 0.42;

    headGroup.rotation.x = -(0.12 + c * 0.54 - v * 0.24);
    headGroup.rotation.y = 0.28 - l * 0.18;

    if (v > 0.2) {
      const pump = Math.sin(time * 9) * 0.18;
      leftArm.shoulder.rotation.x = -2.65 + pump;
      leftArm.shoulder.rotation.z = -0.35;
      leftArm.elbow.rotation.x = -0.4;
      rightArm.shoulder.rotation.x = -2.75 - pump;
      rightArm.shoulder.rotation.z = 0.35;
      rightArm.elbow.rotation.x = -0.4;
    } else if (sl > 0.25) {
      const dir = l >= 0 ? 1 : -1;
      leftArm.shoulder.rotation.x = dir > 0 ? -0.35 : -1.15;
      leftArm.shoulder.rotation.z = -0.78 - sl * 0.35;
      leftArm.elbow.rotation.x = -0.35;
      rightArm.shoulder.rotation.x = dir > 0 ? -1.15 : -0.35;
      rightArm.shoulder.rotation.z = 0.78 + sl * 0.35;
      rightArm.elbow.rotation.x = -0.35;
    } else if (tuck && grounded && Math.abs(l) < 0.35) {
      leftArm.shoulder.rotation.x = 0.85;
      leftArm.shoulder.rotation.z = -0.18;
      leftArm.elbow.rotation.x = -0.45;
      rightArm.shoulder.rotation.x = 0.85;
      rightArm.shoulder.rotation.z = 0.18;
      rightArm.elbow.rotation.x = -0.45;
    } else {
      const armSpread = 0.68 + Math.abs(l) * 0.55 + air * 0.45;
      leftArm.shoulder.rotation.x = -0.22 + l * 0.25;
      leftArm.shoulder.rotation.z = -armSpread;
      leftArm.elbow.rotation.x = -0.35;
      rightArm.shoulder.rotation.x = -0.22 - l * 0.25;
      rightArm.shoulder.rotation.z = armSpread;
      rightArm.elbow.rotation.x = -0.35;
    }
  }

  return { root, boardPivot, updateAnimation };
}
