"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createRng, laneX } from "@uwanja/game-sdk";
import { useRuntime } from "../context";
import { PICKUP_HOLD_MS } from "../systems/gameplay";
import { passengerIconTexture, signTexture } from "../environments/textures";
import { Person, randomLook, type PersonHandle } from "./Person";

const SHELTER_X = -11.7;
/** Where people wait: the hard shoulder between the edge line and the barrier. */
const PAD_X = -9.0;
/** The matatu's kerbside door when it sits in the pickup bay. */
const DOOR_X = laneX(0) - 1.35;
const MAX_ALIGHT = 6;

/**
 * Passenger stages on the left: a shelter with the stage name, a kiosk, a
 * glowing pad where people wait, and a yellow pickup bay in the left lane.
 * Pull into the bay slowly and the waiting group walks to the door and
 * boards; riders whose stage this is step off and walk away.
 */
export function Stops() {
  const rt = useRuntime();
  const stops = rt.layout.stops;
  const signs = useMemo(() => stops.map((s) => signTexture(s.name, { sub: "Matatu stage", bg: "#0c3b1f", fg: "#ffffff", border: "#ffc928", w: 512, h: 160 })), [stops]);
  const bay = useMemo(() => signTexture("STAGE", { bg: "rgba(0,0,0,0)", fg: "#ffc928", w: 256, h: 96 }), []);
  const icon = useMemo(() => passengerIconTexture(), []);
  useEffect(() => () => {
    signs.forEach((t) => t.dispose());
    bay.dispose();
    icon.dispose();
  }, [signs, bay, icon]);

  const crowd = useMemo(() => {
    const rng = createRng(rt.layout.seed + 5);
    return stops.map((s) => ({
      waiting: Array.from({ length: s.waiting }, (_, k) => ({
        z: (k - (s.waiting - 1) / 2) * 0.9 + (rng() - 0.5) * 0.25,
        x: PAD_X + (rng() - 0.5) * 0.5,
        look: randomLook(rng),
        phase: rng() * 6,
      })),
      leaving: Array.from({ length: MAX_ALIGHT }, (_, k) => ({
        look: randomLook(rng),
        dir: k % 2 ? 1 : -1,
        spread: 1 + (k >> 1) * 1.3,
        phase: rng() * 6,
      })),
    }));
  }, [stops, rt.layout.seed]);

  const waitRefs = useRef<(PersonHandle | null)[][]>(stops.map(() => []));
  const leaveRefs = useRef<(PersonHandle | null)[][]>(stops.map(() => []));
  const pads = useRef<(THREE.Group | null)[]>([]);
  const boardedAt = useRef(new Map<string, number>());

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const now = performance.now();
    stops.forEach((s, i) => {
      const st = rt.run.stops.get(s.id);
      const phase = st?.phase ?? "waiting";
      if (phase === "boarded" && !boardedAt.current.has(s.id)) boardedAt.current.set(s.id, now);
      const sinceBoard = boardedAt.current.has(s.id) ? (now - boardedAt.current.get(s.id)!) / 1000 : -1;
      const pad = pads.current[i];
      if (pad) {
        pad.visible = phase !== "boarded" && phase !== "missed";
        pad.children[2]?.position.set(0, 3.2 + Math.sin(t * 2) * 0.15, 0);
        pad.rotation.y = t * 0.4;
      }

      // Waiting group: idle and waving, walking to the door while boarding.
      const progress = phase === "boarding" ? st!.holdMs / PICKUP_HOLD_MS : phase === "boarded" ? 1 : 0;
      const relZ = rt.car.z + s.d; // the car's offset from the stop, along the road
      crowd[i]!.waiting.forEach((p, k) => {
        const h = waitRefs.current[i]![k];
        const g = h?.group;
        if (!h || !g) return;
        if (phase === "boarded") {
          // Step in through the door, then gone.
          const k01 = Math.min(1, sinceBoard / 0.35);
          g.visible = k01 < 1;
          g.position.set(THREE.MathUtils.lerp(DOOR_X - 0.3, DOOR_X + 0.4, k01), 0, -s.d + relZ - 0.5);
          g.scale.setScalar(p.look.h * (1 - k01 * 0.6));
          return;
        }
        g.visible = true;
        const walk = Math.min(1, progress * 1.4);
        const tx = THREE.MathUtils.lerp(p.x, DOOR_X - 0.3, walk);
        const tz = THREE.MathUtils.lerp(p.z, relZ - 0.5 + k * 0.35, walk);
        g.position.set(tx, 0, -s.d + tz);
        g.rotation.y = walk > 0 ? Math.atan2(DOOR_X - p.x, relZ - 0.5 - p.z) : Math.PI / 2;
        const near = Math.abs(rt.car.distance - s.d) < 90 && phase === "waiting";
        h.pose(t * 7 + p.phase, walk > 0 && walk < 1 ? 1 : 0, near ? 1 : 0);
      });

      // Riders getting off here walk out from the door and along the shoulder.
      const off = rt.alighted.get(s.id);
      crowd[i]!.leaving.forEach((p, k) => {
        const h = leaveRefs.current[i]![k];
        const g = h?.group;
        if (!h || !g) return;
        if (!off || k >= off.count) {
          g.visible = false;
          return;
        }
        const age = (now - off.at) / 1000 - k * 0.25;
        g.visible = age > 0;
        if (age <= 0) return;
        const out = Math.min(1, age / 0.8);
        const along = Math.min(p.spread, Math.max(0, age - 0.8) * 1.3);
        g.position.set(THREE.MathUtils.lerp(DOOR_X, PAD_X - 0.2, out), 0, -s.d + p.dir * along);
        const walking = out < 1 || along < p.spread;
        g.rotation.y = out < 1 ? -Math.PI / 2 : p.dir > 0 ? 0 : Math.PI;
        if (!walking) g.rotation.y = Math.PI / 2;
        h.pose(t * 7 + p.phase, walking ? 1 : 0);
      });
    });
  });

  const lane0 = laneX(0);
  return (
    <>
      {stops.map((s, i) => (
        <group key={s.id}>
          <group position={[0, 0, -s.d]}>
            {/* Pickup bay in the left lane. */}
            <mesh rotation-x={-Math.PI / 2} position={[lane0, 0.025, 0]} renderOrder={2}>
              <planeGeometry args={[3.4, s.length]} />
              <meshBasicMaterial color="#ffc928" transparent opacity={0.12} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
            </mesh>
            {[-1, 1].map((e) => (
              <mesh key={e} rotation-x={-Math.PI / 2} position={[lane0, 0.03, (e * s.length) / 2]}>
                <planeGeometry args={[3.4, 0.3]} />
                <meshStandardMaterial color="#ffc928" emissive="#ffc928" emissiveIntensity={0.6} polygonOffset polygonOffsetFactor={-3} />
              </mesh>
            ))}
            <mesh rotation-x={-Math.PI / 2} position={[lane0, 0.035, s.length / 2 - 4]}>
              <planeGeometry args={[3, 1.1]} />
              <meshBasicMaterial map={bay} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} />
            </mesh>

            {/* Glowing waiting pad with a floating passenger marker. */}
            <group
              ref={(g) => {
                pads.current[i] = g;
              }}
              position={[PAD_X, 0, 0]}
            >
              <mesh rotation-x={-Math.PI / 2} position={[0, 0.06, 0]}>
                <ringGeometry args={[1.5, 1.75, 40]} />
                <meshBasicMaterial color="#4fb6ff" transparent opacity={0.95} toneMapped={false} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, 0.9, 0]}>
                <cylinderGeometry args={[1.7, 1.7, 1.8, 32, 1, true]} />
                <meshBasicMaterial color="#3a8dff" transparent opacity={0.16} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
              </mesh>
              <sprite scale={[1.3, 1.3, 1]}>
                <spriteMaterial map={icon} transparent depthWrite={false} toneMapped={false} />
              </sprite>
            </group>

            {/* Shelter. */}
            <group position={[SHELTER_X, 0, 0]}>
              <mesh position={[0, 2.9, 0]}>
                <boxGeometry args={[2.4, 0.18, 6.5]} />
                <meshStandardMaterial color="#1f6b3a" roughness={0.6} />
              </mesh>
              {[-2.9, 2.9].map((z) => (
                <mesh key={z} position={[-0.9, 1.45, z]}>
                  <boxGeometry args={[0.14, 2.9, 0.14]} />
                  <meshStandardMaterial color="#c9ccd1" metalness={0.8} roughness={0.3} />
                </mesh>
              ))}
              <mesh position={[-1, 1.5, 0]}>
                <boxGeometry args={[0.06, 2.2, 6]} />
                <meshStandardMaterial color="#9fd6ff" transparent opacity={0.18} roughness={0.05} />
              </mesh>
              <mesh position={[0.2, 3.55, 0]} rotation-y={Math.PI / 2}>
                <planeGeometry args={[3.4, 1.06]} />
                <meshStandardMaterial map={signs[i]} emissiveMap={signs[i]} emissive="#ffffff" emissiveIntensity={0.9} side={THREE.DoubleSide} />
              </mesh>
              {rt.quality.preset !== "low" && <pointLight position={[0.2, 2.6, 0]} color="#ffd08a" intensity={18} distance={9} decay={1.6} />}
            </group>

            {/* Kiosk next to the stage. */}
            <group position={[SHELTER_X, 0, -5.6]}>
              <mesh position={[0, 1.1, 0]}>
                <boxGeometry args={[1.9, 2.2, 2.2]} />
                <meshStandardMaterial color={i % 2 ? "#1e88e5" : "#e53935"} roughness={0.7} />
              </mesh>
              <mesh position={[0.95, 2.35, 0]} rotation-z={-0.35}>
                <boxGeometry args={[0.9, 0.06, 2.4]} />
                <meshStandardMaterial color="#ffc928" emissive="#ffc928" emissiveIntensity={0.25} />
              </mesh>
            </group>
          </group>

          {/* People (world positions set every frame). */}
          {crowd[i]!.waiting.map((p, k) => (
            <Person
              key={`w${k}`}
              look={p.look}
              position={[p.x, 0, -s.d + p.z]}
              rotationY={Math.PI / 2}
              ref={(h) => {
                waitRefs.current[i]![k] = h;
              }}
            />
          ))}
          {crowd[i]!.leaving.map((p, k) => (
            <Person
              key={`l${k}`}
              look={p.look}
              ref={(h) => {
                leaveRefs.current[i]![k] = h;
                if (h?.group) h.group.visible = false;
              }}
            />
          ))}
        </group>
      ))}
    </>
  );
}
