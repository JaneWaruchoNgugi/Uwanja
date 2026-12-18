"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CuboidCollider, RigidBody, useAfterPhysicsStep, useBeforePhysicsStep, type RapierRigidBody, type CollisionEnterPayload } from "@react-three/rapier";
import { laneX } from "@uwanja/game-sdk";
import { useRuntime } from "../context";
import { NITRO, stepHandling } from "../physics/handling";
import { stepRun } from "../systems/gameplay";
import { applyFeedback, crash } from "../systems/feedback";
import { Matatu, matatuDims } from "./Matatu";

const START_X = laneX(1);
const IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: false };

/**
 * The player's matatu. A dynamic Rapier body with all rotations locked:
 * the arcade handling model sets its velocity and heading every fixed step,
 * Rapier resolves contacts with barriers and traffic. After each step the
 * pure gameplay rules run against the new position, on the same clock.
 */
export function PlayerMatatu() {
  const rt = useRuntime();
  const body = useRef<RapierRigidBody>(null);
  const quat = useMemo(() => new THREE.Quaternion(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const headTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 0, -30);
    return o;
  }, []);
  const spot = useRef<THREE.SpotLight>(null);

  useEffect(() => {
    if (spot.current) spot.current.target = headTarget;
  }, [headTarget]);

  useBeforePhysicsStep((world) => {
    const b = body.current;
    if (!b) return;
    const dt = world.timestep;
    const v = b.linvel();
    const running = rt.phase === "running";
    const input = running ? rt.input : IDLE;
    let vx = v.x;
    let vz = v.z;
    if (rt.crashSlowdown) {
      vx *= 0.35;
      vz *= 0.35;
      rt.crashSlowdown = false;
    }
    const boosting = running && rt.nitroBurning;
    if (boosting) {
      rt.nitro = Math.max(0, rt.nitro - dt / NITRO.burnSeconds);
      if (rt.nitro <= 0) rt.nitroBurning = false;
    }
    const out = stepHandling(input, vx, vz, rt.car.heading, dt, boosting);
    if (running && out.drifting) rt.addNitro(dt * NITRO.perDriftSecond);
    if (!running) {
      out.vx = 0;
      out.vz = 0;
    }
    b.setLinvel({ x: out.vx, y: Math.min(v.y, 0), z: out.vz }, true);
    quat.setFromAxisAngle(up, out.heading);
    b.setRotation(quat, true);
    b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    rt.car.heading = out.heading;
    rt.car.speed = out.speed;
    rt.car.slip = out.slip;
    rt.car.drifting = running && out.drifting;
    rt.car.braking = input.brake > 0 || input.handbrake;
    rt.car.boosting = boosting;
  });

  useAfterPhysicsStep((world) => {
    const b = body.current;
    if (!b) return;
    const p = b.translation();
    if (p.y < -4) {
      // Should never happen on a walled deck, but never leave a player stuck.
      b.setTranslation({ x: START_X, y: 0.6, z: p.z }, true);
      b.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
    const prevDistance = rt.car.distance;
    rt.car.x = p.x;
    rt.car.z = p.z;
    rt.car.distance = Math.max(0, -p.z);
    if (rt.phase !== "running") return;
    const dtMs = world.timestep * 1000;
    rt.t += dtMs;
    const now = performance.now();
    const fb = stepRun(rt.run, {
      t: rt.t,
      dtMs,
      prevDistance,
      distance: rt.car.distance,
      x: p.x,
      speed: rt.car.speed,
      drifting: rt.car.drifting,
    });
    for (const f of fb) applyFeedback(rt, f, now);
  });

  const onCollision = (e: CollisionEnterPayload) => {
    const kind = e.other.rigidBodyObject?.userData?.kind as string | undefined;
    const now = performance.now();
    if (kind === "traffic") {
      const ov = e.other.rigidBody?.linvel();
      const theirSpeed = ov ? -ov.z : 0;
      if (rt.car.speed - theirSpeed > 4) crash(rt, now);
      else rt.shake = Math.max(rt.shake, 0.3);
    } else if (kind === "barrier" && Math.abs(rt.car.slip) + rt.car.speed * Math.abs(Math.sin(rt.car.heading)) > 4) {
      rt.shake = Math.max(rt.shake, 0.45);
      rt.audio?.crash();
    }
  };

  const dims = matatuDims(rt.livery);
  const telemetry = () => ({ speed: rt.car.speed, braking: rt.car.braking, drifting: rt.car.drifting, steer: rt.input.steer, boosting: rt.car.boosting });

  return (
    <RigidBody
      ref={body}
      name="player"
      userData={{ kind: "player" }}
      type="dynamic"
      position={[START_X, 0.05, 0]}
      lockRotations
      colliders={false}
      ccd
      canSleep={false}
      linearDamping={0}
      onCollisionEnter={onCollision}
    >
      <CuboidCollider args={[dims.width / 2, dims.height / 2, dims.length / 2]} position={[0, dims.height / 2 + 0.08, 0]} friction={0} restitution={0.15} mass={2.4} />
      <group
        ref={(g) => {
          rt.playerObject = g;
        }}
      >
        <Matatu livery={rt.livery} telemetry={telemetry} player />
      </group>
      <primitive object={headTarget} />
      <spotLight ref={spot} position={[0, 1.2, -2.8]} angle={0.5} penumbra={0.6} distance={70} intensity={60} decay={1.4} color="#fff2d0" />
    </RigidBody>
  );
}
