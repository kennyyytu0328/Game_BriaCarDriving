import * as THREE from 'three';
import type { ActiveBikePose } from '../bikeModel';
import { CYCLIST_OUTFITS, type CyclistKit } from '../outfits';
import { TCR_GEO } from './frame';
import { buildCyclistHead } from './head';
import {
  createArm,
  createGrippingHand,
  createLeg,
  createShoe,
  createTorsoGeometry,
  NECK_BASE,
  SHOULDER,
  WRIST_OFFSET,
} from './riderBody';
import {
  ARM,
  createArmTexture,
  createJerseyTexture,
  createLegTexture,
  createShoeTexture,
  KIT,
  LEG,
} from './riderKit';

/** Where the leg ends inside the shoe, relative to the shoe origin. */
const ANKLE_IN_SHOE = new THREE.Vector3(0, 0.036, 0.026);
/** Shoe pitch with the legs trailing behind: toes back and down, sole up. */
const EXTENDED_SHOE_PITCH = -2.2;
/** Share of the bike's out-of-saddle rock that the upper body cancels. */
const ROCK_CANCEL = 0.65;
/** Share of the bar angle the shoulders follow, so the outer arm can reach. */
const SHOULDER_FOLLOW = 0.6;
/** Share of the torso lean kept by the neck; the skull joint levels the rest. */
const NECK_LEAN = 0.72;

export interface CyclistRigHandle {
  setKit: (kit: CyclistKit) => void;
  update: (
    dt: number,
    speed: number,
    steerYaw: number,
    crankAngle: number,
    activePedaling: boolean,
    rockAngle: number,
    pose: ActiveBikePose
  ) => { forceCoast: boolean; rockAmp: number };
}

/**
 * Young road cyclist in a race kit: white vented helmet, open face,
 * short-sleeved jersey, black bib shorts, fingerless gloves and white shoes.
 */
export function buildProRoadCyclist(leanGroup: THREE.Group): CyclistRigHandle {
  const riderGroup = new THREE.Group();
  leanGroup.add(riderGroup);

  const jerseyMat = new THREE.MeshStandardMaterial({ map: createJerseyTexture(CYCLIST_OUTFITS[0].kit), roughness: 0.7 });
  const legMat = new THREE.MeshStandardMaterial({ map: createLegTexture(), roughness: 0.62 });
  const armMat = new THREE.MeshStandardMaterial({ map: createArmTexture(CYCLIST_OUTFITS[0].kit), roughness: 0.62 });
  const skinMat = new THREE.MeshStandardMaterial({ color: KIT.SKIN, roughness: 0.6 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x16171b, roughness: 0.7 });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    map: createShoeTexture(),
    roughness: 0.36,
    clearcoat: 0.35,
  });

  // Torso
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.995, 0.275);
  riderGroup.add(pelvisGroup);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.015, -0.015);
  torsoPivot.rotation.x = -0.92;
  pelvisGroup.add(torsoPivot);

  const torsoMesh = new THREE.Mesh(createTorsoGeometry(), jerseyMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoPivot.add(torsoMesh);

  // Head
  const neckPivot = new THREE.Group();
  neckPivot.position.copy(NECK_BASE);
  torsoPivot.add(neckPivot);
  const headRig = buildCyclistHead(neckPivot, trimMat, skinMat);
  const { headPivot } = headRig;

  // Limbs
  const upperArmLen = ARM.UPPER;
  const forearmLen = ARM.FOREARM;
  const thighLen = LEG.THIGH;
  const shinLen = LEG.SHIN;

  const buildArm = (side: -1 | 1) => ({
    side,
    ...createArm(armMat, riderGroup),
    hand: createGrippingHand(side, trimMat, skinMat),
    shoulderLocal: new THREE.Vector3(side * SHOULDER.x, SHOULDER.y, SHOULDER.z),
  });
  const buildLeg = (side: -1 | 1) => ({
    side,
    ...createLeg(side, legMat, riderGroup),
    shoe: createShoe(side, shoeMat, trimMat),
  });
  const leftArmRig = buildArm(-1);
  const rightArmRig = buildArm(1);
  const leftLegRig = buildLeg(-1);
  const rightLegRig = buildLeg(1);
  riderGroup.add(leftArmRig.hand, rightArmRig.hand, leftLegRig.shoe, rightLegRig.shoe);

  // Six riding poses, anchored to the GIANT TCR geometry
  const hoodWorldY = TCR_GEO.HEAD_BOTTOM.y + TCR_GEO.STEM_TIP_LOCAL.y + 0.008;
  const hoodWorldZ = TCR_GEO.HEAD_BOTTOM.z + TCR_GEO.STEM_TIP_LOCAL.z - 0.105;
  const dropWorldY = TCR_GEO.HEAD_BOTTOM.y + TCR_GEO.STEM_TIP_LOCAL.y - 0.115;
  const dropWorldZ = TCR_GEO.HEAD_BOTTOM.z + TCR_GEO.STEM_TIP_LOCAL.z - 0.068;

  interface PoseParams {
    pelvisY: number;
    pelvisZ: number;
    torsoPitch: number;
    headWorldPitch: number;
    handY: number;
    handZ: number;
    handX: number;
    elbowFlare: number;
    elbowDrop: number;
    forceCoast: boolean;
    legsExtend: number;
    rockAmp: number;
  }

  const POSE_TABLE: Record<ActiveBikePose, PoseParams> = {
    seated: {
      pelvisY: 0.995,
      pelvisZ: 0.275,
      torsoPitch: -1.1,
      headWorldPitch: -0.14,
      handY: hoodWorldY,
      handZ: hoodWorldZ,
      handX: TCR_GEO.BAR_HALF_WIDTH,
      elbowFlare: 0.22,
      elbowDrop: 0.94,
      forceCoast: false,
      legsExtend: 0,
      rockAmp: 0,
    },
    standing: {
      pelvisY: 1.018,
      pelvisZ: 0.115,
      torsoPitch: -0.98,
      headWorldPitch: -0.12,
      handY: hoodWorldY + 0.012,
      handZ: hoodWorldZ,
      handX: TCR_GEO.BAR_HALF_WIDTH + 0.005,
      elbowFlare: 0.34,
      elbowDrop: 0.9,
      forceCoast: false,
      legsExtend: 0,
      rockAmp: 0.085,
    },
    tuck: {
      pelvisY: 0.985,
      pelvisZ: 0.285,
      torsoPitch: -1.24,
      headWorldPitch: -0.16,
      handY: dropWorldY,
      handZ: dropWorldZ,
      handX: TCR_GEO.BAR_HALF_WIDTH,
      elbowFlare: 0.16,
      elbowDrop: 0.96,
      forceCoast: true,
      legsExtend: 0,
      rockAmp: 0,
    },
    forearm: {
      pelvisY: 0.995,
      pelvisZ: 0.245,
      torsoPitch: -1.28,
      headWorldPitch: -0.16,
      handY: hoodWorldY + 0.022,
      handZ: hoodWorldZ - 0.045,
      handX: 0.06,
      elbowFlare: 0.04,
      elbowDrop: 1.0,
      forceCoast: true,
      legsExtend: 0,
      rockAmp: 0,
    },
    supertuck: {
      pelvisY: 0.815,
      pelvisZ: 0.035,
      torsoPitch: -1.22,
      headWorldPitch: -0.14,
      handY: hoodWorldY - 0.01,
      handZ: hoodWorldZ + 0.075,
      handX: 0.105,
      elbowFlare: 0.26,
      elbowDrop: 0.94,
      forceCoast: true,
      legsExtend: 0,
      rockAmp: 0,
    },
    superman: {
      pelvisY: 0.965,
      pelvisZ: 0.275,
      torsoPitch: -1.5,
      headWorldPitch: -0.08,
      handY: hoodWorldY,
      handZ: hoodWorldZ,
      handX: TCR_GEO.BAR_HALF_WIDTH - 0.01,
      elbowFlare: 0.14,
      elbowDrop: 0.95,
      forceCoast: true,
      legsExtend: 1.0,
      rockAmp: 0,
    },
  };

  const curPose: PoseParams = { ...POSE_TABLE.seated };

  // Reusable scratch math objects (zero GC in 60fps loop!)
  const tmpHip = new THREE.Vector3();
  const tmpKnee = new THREE.Vector3();
  const tmpFoot = new THREE.Vector3();
  const tmpFootExt = new THREE.Vector3();
  const tmpAnkle = new THREE.Vector3();
  const tmpSh = new THREE.Vector3();
  const tmpElbow = new THREE.Vector3();
  const tmpGrip = new THREE.Vector3();
  const tmpWrist = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpPole = new THREE.Vector3();
  const tmpPerp = new THREE.Vector3();
  const tmpAxisX = new THREE.Vector3();
  const tmpAxisY = new THREE.Vector3();
  const tmpAxisZ = new THREE.Vector3();
  const tmpMat = new THREE.Matrix4();

  /**
   * Sets a bone's position to `fromPos` and orients its local `-Y` axis cleanly along `(toPos - fromPos)`,
   * keeping `hintX` consistent across both bones of a limb so GPU skinning across the joint is 100% twist-free!
   */
  function orientLimbBone(
    bone: THREE.Bone,
    fromPos: THREE.Vector3,
    toPos: THREE.Vector3,
    hintX: THREE.Vector3
  ): void {
    bone.position.copy(fromPos);
    // Local +Y points from child back to parent (opposite of bone direction -Y)
    tmpAxisY.subVectors(fromPos, toPos).normalize();
    // Orthonormalize X against Y
    tmpAxisX.copy(hintX).addScaledVector(tmpAxisY, -hintX.dot(tmpAxisY));
    if (tmpAxisX.lengthSq() < 1e-5) tmpAxisX.set(1, 0, 0);
    else tmpAxisX.normalize();
    // Right-handed Z = X × Y
    tmpAxisZ.crossVectors(tmpAxisX, tmpAxisY).normalize();
    tmpMat.makeBasis(tmpAxisX, tmpAxisY, tmpAxisZ);
    bone.quaternion.setFromRotationMatrix(tmpMat);
  }

  const worldX = new THREE.Vector3(1, 0, 0);
  const worldZ = new THREE.Vector3(0, 0, 1);
  // Hands and feet stay on the bike while the rider group rocks, so their targets rotate back
  let counterRock = 0;
  const headEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const headTurn = new THREE.Quaternion();
  const frameState = { forceCoast: false, rockAmp: 0 };
  const armHingeX = new THREE.Vector3();
  let idleTime = 0;

  function solveArmIK(
    arm: typeof leftArmRig,
    steerYaw: number,
    handX: number,
    handY: number,
    handZ: number,
    elbowFlare: number,
    elbowDrop: number
  ): void {
    tmpSh.copy(arm.shoulderLocal);
    tmpSh.applyEuler(torsoPivot.rotation);
    tmpSh.add(torsoPivot.position);
    tmpSh.add(pelvisGroup.position);

    const relX = arm.side * handX;
    const relY = handY - TCR_GEO.HEAD_BOTTOM.y;
    const relZ = handZ - TCR_GEO.HEAD_BOTTOM.z;
    const cosS = Math.cos(steerYaw);
    const sinS = Math.sin(steerYaw);
    tmpGrip.set(
      TCR_GEO.HEAD_BOTTOM.x + relX * cosS + relZ * sinS,
      TCR_GEO.HEAD_BOTTOM.y + relY,
      TCR_GEO.HEAD_BOTTOM.z - relX * sinS + relZ * cosS
    );

    // The arm ends at the wrist, which sits above and behind the gripped bar
    tmpWrist.set(
      tmpGrip.x + arm.side * WRIST_OFFSET.x * cosS + WRIST_OFFSET.z * sinS,
      tmpGrip.y + WRIST_OFFSET.y,
      tmpGrip.z - arm.side * WRIST_OFFSET.x * sinS + WRIST_OFFSET.z * cosS
    );

    tmpGrip.applyAxisAngle(worldZ, counterRock);
    tmpWrist.applyAxisAngle(worldZ, counterRock);

    tmpDir.subVectors(tmpWrist, tmpSh);
    const dist = THREE.MathUtils.clamp(tmpDir.length(), 0.12, upperArmLen + forearmLen - 0.012);
    tmpDir.normalize();

    tmpPole.set(arm.side * elbowFlare, -elbowDrop, 0.28).normalize();
    tmpPerp.copy(tmpPole).addScaledVector(tmpDir, -tmpPole.dot(tmpDir));
    if (tmpPerp.lengthSq() < 1e-5) tmpPerp.set(arm.side, -1, 0).normalize();
    else tmpPerp.normalize();

    const cosA = THREE.MathUtils.clamp(
      (upperArmLen * upperArmLen + dist * dist - forearmLen * forearmLen) / (2 * upperArmLen * dist),
      -1,
      1
    );
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

    tmpElbow
      .copy(tmpSh)
      .addScaledVector(tmpDir, upperArmLen * cosA)
      .addScaledVector(tmpPerp, upperArmLen * sinA);

    // Consistent twist-free elbow hinge axis perpendicular to the shoulder-elbow-wrist plane
    armHingeX.crossVectors(tmpDir, tmpPerp).normalize();
    if (armHingeX.x < 0) armHingeX.negate();

    orientLimbBone(arm.upperBone, tmpSh, tmpElbow, armHingeX);
    orientLimbBone(arm.lowerBone, tmpElbow, tmpWrist, armHingeX);

    arm.hand.position.copy(tmpGrip);
    arm.hand.rotation.set(0, steerYaw, counterRock, 'ZYX');
  }

  function solveLegIK(
    leg: typeof leftLegRig,
    pedalAngle: number,
    legsExtend: number
  ): void {
    tmpHip.set(
      leg.side * 0.088,
      pelvisGroup.position.y - 0.022,
      pelvisGroup.position.z - 0.012
    );

    const px = leg.side * 0.098;
    const py = TCR_GEO.BB_POS.y + Math.cos(pedalAngle) * TCR_GEO.CRANK_LEN + 0.028;
    const pz = TCR_GEO.BB_POS.z - Math.sin(pedalAngle) * TCR_GEO.CRANK_LEN;
    const pedalShoePitch = 0.06 + Math.sin(pedalAngle) * 0.14;

    // Foot clipped to the pedal, or trailing behind with toes pointed when the legs extend
    tmpAnkle.copy(ANKLE_IN_SHOE).applyAxisAngle(worldX, pedalShoePitch);
    tmpFoot.set(px, py - 0.018, pz - 0.032).applyAxisAngle(worldZ, counterRock).add(tmpAnkle);
    if (legsExtend > 0.001) {
      tmpFootExt.set(leg.side * 0.095, pelvisGroup.position.y - 0.02, pelvisGroup.position.z + 0.82);
      tmpFoot.lerp(tmpFootExt, legsExtend);
    }
    const shoePitch = THREE.MathUtils.lerp(pedalShoePitch, EXTENDED_SHOE_PITCH, legsExtend);
    tmpAnkle.copy(ANKLE_IN_SHOE).applyAxisAngle(worldX, shoePitch);
    leg.shoe.position.copy(tmpFoot).sub(tmpAnkle);
    leg.shoe.rotation.set(shoePitch, 0, counterRock, 'ZYX');

    const dz = tmpFoot.z - tmpHip.z;
    const dy = tmpFoot.y - tmpHip.y;
    const d = THREE.MathUtils.clamp(Math.hypot(dz, dy), 0.16, thighLen + shinLen - 0.004);

    const cosAlpha = THREE.MathUtils.clamp(
      (thighLen * thighLen + d * d - shinLen * shinLen) / (2 * thighLen * d),
      -1,
      1
    );
    const alpha = Math.acos(cosAlpha);
    const baseAngle = Math.atan2(dy, dz);
    const kneeAngle = baseAngle - alpha;

    const kz = tmpHip.z + Math.cos(kneeAngle) * thighLen;
    const ky = tmpHip.y + Math.sin(kneeAngle) * thighLen;
    tmpKnee.set(leg.side * 0.095, ky, kz);

    // Pure sagittal bending around world +X -> zero twist, seamless GPU-skinned knee bend!
    orientLimbBone(leg.upperBone, tmpHip, tmpKnee, worldX);
    orientLimbBone(leg.lowerBone, tmpKnee, tmpFoot, worldX);
  }

  // Initial pose evaluation
  solveLegIK(rightLegRig, 0, 0);
  solveLegIK(leftLegRig, Math.PI, 0);
  solveArmIK(leftArmRig, 0, curPose.handX, curPose.handY, curPose.handZ, curPose.elbowFlare, curPose.elbowDrop);
  solveArmIK(rightArmRig, 0, curPose.handX, curPose.handY, curPose.handZ, curPose.elbowFlare, curPose.elbowDrop);

  return {
    setKit(kit) {
      jerseyMat.map?.dispose();
      armMat.map?.dispose();
      jerseyMat.map = createJerseyTexture(kit);
      armMat.map = createArmTexture(kit);
    },
    update(dt, speed, steerYaw, crankAngle, activePedaling, rockAngle, pose) {
      const targetPose = POSE_TABLE[pose];
      const poseLerp = 1 - Math.exp(-7.5 * dt);
      idleTime += Math.min(dt, 0.1);

      curPose.pelvisY += (targetPose.pelvisY - curPose.pelvisY) * poseLerp;
      curPose.pelvisZ += (targetPose.pelvisZ - curPose.pelvisZ) * poseLerp;
      curPose.torsoPitch += (targetPose.torsoPitch - curPose.torsoPitch) * poseLerp;
      curPose.headWorldPitch += (targetPose.headWorldPitch - curPose.headWorldPitch) * poseLerp;
      curPose.handY += (targetPose.handY - curPose.handY) * poseLerp;
      curPose.handZ += (targetPose.handZ - curPose.handZ) * poseLerp;
      curPose.handX += (targetPose.handX - curPose.handX) * poseLerp;
      curPose.elbowFlare += (targetPose.elbowFlare - curPose.elbowFlare) * poseLerp;
      curPose.elbowDrop += (targetPose.elbowDrop - curPose.elbowDrop) * poseLerp;
      curPose.legsExtend += (targetPose.legsExtend - curPose.legsExtend) * poseLerp;
      curPose.rockAmp += (targetPose.rockAmp - curPose.rockAmp) * poseLerp;

      counterRock = rockAngle * ROCK_CANCEL;
      riderGroup.rotation.z = -counterRock;

      const bob = activePedaling ? Math.sin(crankAngle * 2) * 0.018 : 0;
      pelvisGroup.position.set(0, curPose.pelvisY + bob * 0.3, curPose.pelvisZ);
      torsoPivot.rotation.x = curPose.torsoPitch + bob;
      torsoPivot.rotation.y = steerYaw * SHOULDER_FOLLOW;
      torsoPivot.rotation.z = activePedaling ? Math.sin(crankAngle) * 0.036 : 0;
      neckPivot.rotation.x = torsoPivot.rotation.x * (NECK_LEAN - 1);
      // Level the head whatever the torso does, looking into the turn with subtle living micro-motion
      const calm = 1 - THREE.MathUtils.clamp(speed / 12, 0, 1);
      const microPitch = Math.sin(idleTime * 1.45) * 0.016 * calm;
      const microYaw = Math.sin(idleTime * 0.72 + 0.9) * 0.032 * calm;
      const microRoll = Math.sin(idleTime * 0.58 + 2.1) * 0.015 * calm;
      headEuler.set(
        curPose.headWorldPitch + microPitch,
        steerYaw * SHOULDER_FOLLOW + microYaw,
        microRoll
      );
      headPivot.quaternion
        .copy(torsoPivot.quaternion)
        .multiply(neckPivot.quaternion)
        .invert()
        .multiply(headTurn.setFromEuler(headEuler));

      headRig.updateExpression(dt, speed, steerYaw, activePedaling, pose);

      solveLegIK(rightLegRig, crankAngle, curPose.legsExtend);
      solveLegIK(leftLegRig, crankAngle + Math.PI, curPose.legsExtend);
      solveArmIK(
        leftArmRig,
        steerYaw,
        curPose.handX,
        curPose.handY,
        curPose.handZ,
        curPose.elbowFlare,
        curPose.elbowDrop
      );
      solveArmIK(
        rightArmRig,
        steerYaw,
        curPose.handX,
        curPose.handY,
        curPose.handZ,
        curPose.elbowFlare,
        curPose.elbowDrop
      );

      frameState.forceCoast = targetPose.forceCoast;
      frameState.rockAmp = curPose.rockAmp;
      return frameState;
    },
  };
}
