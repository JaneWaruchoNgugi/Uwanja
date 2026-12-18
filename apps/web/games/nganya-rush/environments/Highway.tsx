"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useRuntime } from "../context";
import { DECK_HALF_WIDTH, glowTexture, hazardTexture, roadTexture } from "./textures";

export const ROAD_START = 60;
/** The city floor sits just below the road: the expressway runs at street level here. */
export const GROUND_Y = -0.4;
const BARRIER_X = 9.8;

/** Road extent in world Z for a stage of `length` metres. */
export function roadSpan(length: number) {
  const end = -(length + 320);
  return { start: ROAD_START, end, len: ROAD_START - end, mid: (ROAD_START + end) / 2 };
}

/**
 * The elevated expressway: wet textured deck, yellow-and-black jersey barriers with amber
 * reflectors and streetlights with light pools, at street level.
 * Physics: one road slab and two barrier walls, all fixed.
 */
export function Highway() {
  const rt = useRuntime();
  const span = roadSpan(rt.layout.length);
  const road = useMemo(() => roadTexture(span.len), [span.len]);
  const glow = useMemo(() => glowTexture(), []);
  const hazard = useMemo(() => hazardTexture(span.len), [span.len]);
  useEffect(() => () => {
    road.dispose();
    glow.dispose();
    hazard.dispose();
  }, [road, glow, hazard]);

  const lampSpacing = 36;
  const lamps = Math.ceil(span.len / lampSpacing);

  return (
    <group>
      <RigidBody type="fixed" colliders={false} userData={{ kind: "road" }}>
        <CuboidCollider args={[DECK_HALF_WIDTH, 0.5, span.len / 2]} position={[0, -0.5, span.mid]} friction={0} />
      </RigidBody>
      <RigidBody type="fixed" colliders={false} userData={{ kind: "barrier" }}>
        <CuboidCollider args={[0.3, 1.5, span.len / 2]} position={[-BARRIER_X, 1.5, span.mid]} friction={0} restitution={0.2} />
        <CuboidCollider args={[0.3, 1.5, span.len / 2]} position={[BARRIER_X, 1.5, span.mid]} friction={0} restitution={0.2} />
        {/* End walls so nobody leaves the deck by reversing. */}
        <CuboidCollider args={[DECK_HALF_WIDTH, 2, 0.5]} position={[0, 2, span.start]} />
        <CuboidCollider args={[DECK_HALF_WIDTH, 2, 0.5]} position={[0, 2, span.end]} />
      </RigidBody>

      {/* Deck surface and slab. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, span.mid]} receiveShadow>
        <planeGeometry args={[DECK_HALF_WIDTH * 2, span.len]} />
        {/* Wet tarmac after an afternoon shower: glossy, so the sunset and the lights reflect. */}
        <meshStandardMaterial map={road} roughness={0.32} metalness={0.25} envMapIntensity={1.4} />
      </mesh>
      <mesh position={[0, -0.9, span.mid]}>
        <boxGeometry args={[DECK_HALF_WIDTH * 2 + 0.6, 1.75, span.len]} />
        <meshStandardMaterial color="#56595c" roughness={0.9} />
      </mesh>

      {/* Jersey barriers with reflector strips. */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * BARRIER_X, 0, span.mid]}>
          <mesh position={[0, 0.45, 0]} receiveShadow castShadow={rt.quality.shadows}>
            <boxGeometry args={[0.6, 0.9, span.len]} />
            <meshStandardMaterial map={hazard} roughness={0.6} />
          </mesh>
          <mesh position={[-s * 0.31, 0.62, 0]}>
            <boxGeometry args={[0.02, 0.06, span.len]} />
            <meshStandardMaterial color="#ffb21a" emissive="#ffb21a" emissiveIntensity={1.4} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* Outer parapet at the deck edges. */}
      {[-1, 1].map((s) => (
        <mesh key={`p${s}`} position={[s * (DECK_HALF_WIDTH - 0.15), 0.55, span.mid]}>
          <boxGeometry args={[0.3, 1.1, span.len]} />
          <meshStandardMaterial color="#6e7175" roughness={0.9} />
        </mesh>
      ))}

      <StreetLights count={lamps} spacing={lampSpacing} start={span.start} glow={glow} />

      {/* City floor far below the deck. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, GROUND_Y, span.mid]}>
        <planeGeometry args={[1400, span.len + 1400]} />
        <meshStandardMaterial color="#2a2630" roughness={0.95} />
      </mesh>
      {/* Grass verges with the trees, between the road and the buildings. */}
      {[-1, 1].map((s) => (
        <mesh key={s} rotation-x={-Math.PI / 2} position={[s * 22, GROUND_Y + 0.02, span.mid]}>
          <planeGeometry args={[18, span.len]} />
          <meshStandardMaterial color="#2e5a34" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function StreetLights({ count, spacing, start, glow }: { count: number; spacing: number; start: number; glow: THREE.Texture }) {
  const poles = useRef<THREE.InstancedMesh>(null);
  const arms = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);
  const pools = useRef<THREE.InstancedMesh>(null);
  const n = count * 2;
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i < count; i++) {
      for (const side of [-1, 1]) {
        // Staggered sides, like the real expressway lighting.
        const z = start - i * spacing - (side > 0 ? spacing / 2 : 0);
        const x = side * (DECK_HALF_WIDTH - 0.5);
        poles.current!.setMatrixAt(k, m.compose(p.set(x, 5, z), q.identity(), s.set(0.18, 10, 0.18)));
        arms.current!.setMatrixAt(k, m.compose(p.set(x - side * 1.6, 9.9, z), q.identity(), s.set(3.2, 0.14, 0.14)));
        heads.current!.setMatrixAt(k, m.compose(p.set(x - side * 3, 9.75, z), q.identity(), s.set(0.9, 0.16, 0.45)));
        pools.current!.setMatrixAt(k, m.compose(p.set(x - side * 4.2, 0.02, z), q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), s.set(11, 13, 1)));
        k++;
      }
    }
    for (const r of [poles, arms, heads, pools]) r.current!.instanceMatrix.needsUpdate = true;
  }, [count, spacing, start]);
  return (
    <>
      <instancedMesh ref={poles} args={[undefined, undefined, n]} frustumCulled={false}>
        <cylinderGeometry args={[0.5, 0.5, 1, 8]} />
        <meshStandardMaterial color="#3c4046" roughness={0.6} metalness={0.5} />
      </instancedMesh>
      <instancedMesh ref={arms} args={[undefined, undefined, n]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#3c4046" roughness={0.6} metalness={0.5} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, n]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffe2a8" emissive="#ffc46b" emissiveIntensity={4} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={pools} args={[undefined, undefined, n]} frustumCulled={false} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glow} color="#ffcf8a" transparent opacity={0.11} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>
    </>
  );
}
