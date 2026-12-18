"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { CuboidCollider, RigidBody, useBeforePhysicsStep, type RapierRigidBody } from "@react-three/rapier";
import { createRng, laneX } from "@uwanja/game-sdk";
import { CATALOG } from "@uwanja/economy";
import { useRuntime } from "../context";
import { Matatu, matatuDims } from "../vehicles/Matatu";

type Kind = "saloon" | "pickup" | "bus" | "lorry" | "matatu";
const SIZES: Record<Kind, [number, number, number]> = {
  saloon: [1.9, 1.45, 4.5],
  pickup: [2.0, 1.8, 5.2],
  bus: [2.55, 3.1, 11],
  lorry: [2.5, 3.2, 8.5],
  matatu: [2.1, 2.2, 5.15],
};
const PAINT = ["#c9ccd1", "#1f2a44", "#8a1c1c", "#f2f2f2", "#2d5a3a", "#3a3a3a", "#d9a21b", "#4a6fa5"];
const LANE_SPEED: [number, number][] = [
  [9, 13],
  [15, 20],
  [20, 26],
  [25, 31],
];

interface Car {
  kind: Kind;
  lane: number;
  d: number;
  speed: number;
}

/**
 * A pool of kinematic vehicles that cruise in their lanes, slower in the
 * left (slow) lane and faster on the right. Cars behind the player or too far
 * ahead are recycled ahead of the player. Traffic is cosmetic for scoring:
 * crashing into it is detected on the player's collider.
 */
export function Traffic() {
  const rt = useRuntime();
  const count = rt.quality.traffic;
  const cars = useMemo<Car[]>(() => {
    const rng = createRng(rt.layout.seed ^ 0x5eed);
    const out: Car[] = [];
    for (let i = 0; i < count; i++) {
      // Nairobi traffic: lots of other nganyas, plus saloons, pickups, buses and lorries.
      const kind: Kind = i % 3 === 0 ? "matatu" : i % 7 === 3 ? "bus" : i % 5 === 2 ? "lorry" : i % 4 === 1 ? "pickup" : "saloon";
      const d = 70 + i * (480 / count);
      let lane = i % 4;
      if (lane === 0 && rt.layout.stops.some((s) => Math.abs(s.d - d) < 90)) lane = 1;
      const [lo, hi] = LANE_SPEED[lane]!;
      out.push({ kind, lane, d, speed: lo + rng() * (hi - lo) });
    }
    return out;
  }, [count, rt]);
  const bodies = useRef<(RapierRigidBody | null)[]>([]);

  const respawn = (c: Car, near: number) => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const lane = Math.floor(Math.random() * 4);
      const d = near + 260 + Math.random() * 260;
      if (d > rt.layout.length + 40) {
        c.d = rt.layout.length + 400; // park beyond the finish
        return;
      }
      // Keep the left lane clear around passenger stages.
      if (lane === 0 && rt.layout.stops.some((s) => Math.abs(s.d - d) < 90)) continue;
      if (cars.some((o) => o !== c && o.lane === lane && Math.abs(o.d - d) < (o.kind === "bus" ? 30 : 22))) continue;
      const [lo, hi] = LANE_SPEED[lane]!;
      c.lane = lane;
      c.d = d;
      c.speed = c.kind === "bus" || c.kind === "lorry" ? Math.min(lo + 3, hi) : lo + Math.random() * (hi - lo);
      return;
    }
    c.d = near + 600;
  };

  useBeforePhysicsStep((world) => {
    const dt = world.timestep;
    const moving = rt.phase === "running";
    const pd = rt.car.distance;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]!;
      const b = bodies.current[i];
      if (!b) continue;
      if (moving) {
        // Simple car-following: don't drive into the vehicle ahead in your lane.
        let limit = c.speed;
        for (const o of cars) {
          if (o !== c && o.lane === c.lane && o.d > c.d && o.d - c.d < 18) limit = Math.min(limit, o.speed * 0.95);
        }
        c.d += limit * dt;
        if (c.d < pd - 40 || c.d > pd + 700) respawn(c, pd);
      }
      b.setNextKinematicTranslation({ x: laneX(c.lane), y: 0, z: -c.d });
    }
  });

  return (
    <>
      {cars.map((c, i) => (
        <RigidBody
          key={i}
          ref={(b) => {
            bodies.current[i] = b;
          }}
          type="kinematicPosition"
          colliders={false}
          position={[laneX(c.lane), 0, -c.d]}
          userData={{ kind: "traffic" }}
        >
          {(() => {
            const [w, h, l] = c.kind === "matatu" ? Object.values(matatuDims(liveryFor(i))) as [number, number, number] : SIZES[c.kind];
            return <CuboidCollider args={[w / 2, h / 2, l / 2]} position={[0, h / 2 + (c.kind === "matatu" ? 0.08 : 0.3), 0]} />;
          })()}
          {c.kind === "matatu" ? (
            <Matatu livery={liveryFor(i)} seed={i + 1} underglow={rt.quality.preset !== "low"} />
          ) : (
            <Vehicle kind={c.kind} paint={PAINT[(i * 3) % PAINT.length]!} castShadow={rt.quality.shadows} />
          )}
        </RigidBody>
      ))}
    </>
  );
}

/** Traffic nganyas cycle through every catalogue livery, buses included. */
function liveryFor(i: number) {
  return CATALOG[(i + 1) % CATALOG.length]!.itemId;
}

const shared = (() => {
  let cache: ReturnType<typeof build> | null = null;
  function build() {
    return {
      box: new THREE.BoxGeometry(1, 1, 1),
      wheel: new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14).rotateZ(Math.PI / 2),
      glass: new THREE.MeshStandardMaterial({ color: "#0d131c", roughness: 0.1, metalness: 0.6 }),
      tyre: new THREE.MeshStandardMaterial({ color: "#111", roughness: 0.9 }),
      tail: new THREE.MeshStandardMaterial({ color: "#400", emissive: new THREE.Color("#ff2236"), emissiveIntensity: 2.2, toneMapped: false }),
      head: new THREE.MeshStandardMaterial({ color: "#fff", emissive: new THREE.Color("#fff3d1"), emissiveIntensity: 2, toneMapped: false }),
      paints: new Map<string, THREE.MeshStandardMaterial>(),
    };
  }
  return () => (cache ??= build());
})();

function paintMat(color: string) {
  const s = shared();
  let m = s.paints.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.45 });
    s.paints.set(color, m);
  }
  return m;
}

/** Low-poly traffic: saloons, pickups, city buses and lorries. */
function Vehicle({ kind, paint, castShadow }: { kind: Kind; paint: string; castShadow: boolean }) {
  const s = shared();
  const [w, h, l] = SIZES[kind];
  const body = paintMat(kind === "bus" ? "#e9e3d0" : paint);
  const hl = l / 2;
  const cabinH = kind === "saloon" ? 0.55 : kind === "pickup" ? 0.75 : 0;
  const lowerH = h - cabinH;
  return (
    <group>
      <mesh geometry={s.box} material={body} position={[0, 0.3 + lowerH / 2, 0]} scale={[w, lowerH, l]} castShadow={castShadow} />
      {cabinH > 0 && (
        <mesh geometry={s.box} material={s.glass} position={[0, 0.3 + lowerH + cabinH / 2, kind === "pickup" ? -hl * 0.35 : 0.1]} scale={[w * 0.9, cabinH, kind === "pickup" ? l * 0.35 : l * 0.55]} castShadow={castShadow} />
      )}
      {kind === "bus" && (
        <>
          <mesh geometry={s.box} material={s.glass} position={[0, 0.3 + h * 0.66, 0]} scale={[w + 0.02, h * 0.3, l * 0.92]} />
          <mesh geometry={s.box} material={paintMat(paint)} position={[0, 0.3 + h * 0.3, 0]} scale={[w + 0.03, 0.35, l * 0.96]} />
        </>
      )}
      {kind === "lorry" && <mesh geometry={s.box} material={s.glass} position={[0, 0.3 + h * 0.7, -hl + 0.9]} scale={[w + 0.02, h * 0.3, 1.2]} />}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh geometry={s.box} material={s.tail} position={[sx * (w / 2 - 0.25), 0.3 + lowerH * 0.55, hl + 0.01]} scale={[0.32, 0.18, 0.04]} />
          <mesh geometry={s.box} material={s.head} position={[sx * (w / 2 - 0.3), 0.3 + lowerH * 0.45, -hl - 0.01]} scale={[0.34, 0.14, 0.04]} />
          {[-hl + 1, hl - 1].map((z) => (
            <mesh key={z} geometry={s.wheel} material={s.tyre} position={[sx * (w / 2 - 0.1), 0.38, z]} />
          ))}
        </group>
      ))}
    </group>
  );
}
