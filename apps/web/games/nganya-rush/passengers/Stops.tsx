"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createRng, laneX } from "@uwanja/game-sdk";
import { useRuntime } from "../context";
import { signTexture } from "../environments/textures";

const SHELTER_X = -11.7;
const CLOTHES = ["#e2483d", "#2f6fdb", "#f2b134", "#1f9d6b", "#8e44ad", "#ec6a9c", "#f5f5f5", "#2c3e50"];
const SKIN = ["#5a3825", "#6b4430", "#7d4f35", "#4a2e1f"];

/**
 * Passenger stages on the left pavement: a shelter with the stage name, a
 * kiosk, people waiting, and a yellow pickup bay painted in the left lane.
 * Pull into the bay slowly and the passengers board.
 */
export function Stops() {
  const rt = useRuntime();
  const stops = rt.layout.stops;
  const signs = useMemo(() => stops.map((s) => signTexture(s.name, { sub: "Matatu stage", bg: "#0c3b1f", fg: "#ffffff", border: "#ffc928", w: 512, h: 160 })), [stops]);
  const bay = useMemo(() => signTexture("STAGE", { bg: "rgba(0,0,0,0)", fg: "#ffc928", w: 256, h: 96 }), []);
  useEffect(() => () => {
    signs.forEach((t) => t.dispose());
    bay.dispose();
  }, [signs, bay]);

  const people = useMemo(() => {
    const rng = createRng(rt.layout.seed + 5);
    return stops.map((s) =>
      Array.from({ length: s.waiting }, (_, k) => ({
        z: (k - (s.waiting - 1) / 2) * 1.1 + (rng() - 0.5) * 0.3,
        x: SHELTER_X + 0.4 + rng() * 0.6,
        shirt: CLOTHES[Math.floor(rng() * CLOTHES.length)]!,
        skin: SKIN[Math.floor(rng() * SKIN.length)]!,
        h: 0.9 + rng() * 0.15,
        phase: rng() * 6,
      })),
    );
  }, [stops, rt.layout.seed]);
  const groups = useRef<(THREE.Group | null)[]>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    stops.forEach((s, i) => {
      const g = groups.current[i];
      if (!g) return;
      const st = rt.run.stops.get(s.id);
      g.visible = st?.phase !== "boarded";
      const waving = st?.phase === "boarding";
      g.children.forEach((p, k) => {
        p.position.y = waving ? Math.abs(Math.sin(t * 8 + k)) * 0.15 : Math.sin(t * 1.5 + (people[i]![k]?.phase ?? 0)) * 0.02;
      });
    });
  });

  const lane0 = laneX(0);
  return (
    <>
      {stops.map((s, i) => (
        <group key={s.id} position={[0, 0, -s.d]}>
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

          {/* Waiting passengers. */}
          <group
            ref={(g) => {
              groups.current[i] = g;
            }}
          >
            {people[i]!.map((p, k) => (
              <group key={k} position={[p.x, 0, p.z]}>
                <mesh position={[0, 0.85 * p.h, 0]} scale={[1, p.h, 1]}>
                  <capsuleGeometry args={[0.24, 0.9, 4, 8]} />
                  <meshStandardMaterial color={p.shirt} roughness={0.8} />
                </mesh>
                <mesh position={[0, 1.62 * p.h, 0]}>
                  <sphereGeometry args={[0.17, 12, 10]} />
                  <meshStandardMaterial color={p.skin} roughness={0.7} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      ))}
    </>
  );
}
