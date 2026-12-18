"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { NGANYA, laneX } from "@uwanja/game-sdk";
import { useRuntime } from "../context";
import { checkerTexture, chevronTexture, coinTexture, signTexture } from "../environments/textures";

const ROAD_HALF = (NGANYA.laneCount * NGANYA.laneWidth) / 2;

/** Gold Shilling coins: one instanced mesh, spun and hidden per frame near the player. */
export function Coins() {
  const rt = useRuntime();
  const coins = rt.layout.coins;
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.CylinderGeometry(0.7, 0.7, 0.16, 28).rotateX(Math.PI / 2), []);
  const mats = useMemo(() => {
    const face = coinTexture();
    const rim = new THREE.MeshStandardMaterial({ color: "#ffb21a", emissive: "#ff9d00", emissiveIntensity: 0.8, metalness: 0.9, roughness: 0.25 });
    const front = new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: "#ffb347", emissiveIntensity: 0.7, metalness: 0.7, roughness: 0.3 });
    return [rim, front, front];
  }, []);
  useEffect(() => () => {
    geo.dispose();
    mats[1]!.map?.dispose();
    mats[0]!.dispose();
    mats[1]!.dispose();
  }, [geo, mats]);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), zero: new THREE.Vector3(0, 0, 0) }), []);

  useLayoutEffect(() => {
    const { m, q, p, s } = tmp;
    coins.forEach((c, i) => ref.current!.setMatrixAt(i, m.compose(p.set(laneX(c.lane), 1.2, -c.d), q.identity(), s)));
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [coins, tmp]);

  useFrame((state) => {
    const mesh = ref.current;
    if (!mesh) return;
    const { m, q, e, p, s, zero } = tmp;
    const pd = rt.car.distance;
    const spin = state.clock.elapsedTime * 3;
    let dirty = false;
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i]!;
      if (c.d < pd - 30) continue;
      if (c.d > pd + 260) break;
      const taken = rt.run.collected.has(c.id);
      q.setFromEuler(e.set(0, spin + c.d * 0.1, 0));
      mesh.setMatrixAt(i, m.compose(p.set(laneX(c.lane), 1.3 + Math.sin(spin + c.d) * 0.12, -c.d), q, taken ? zero : s));
      dirty = true;
    }
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[geo, mats, coins.length]} frustumCulled={false} />
  );
}

const JUDGEMENT_COLOR = { perfect: "#3ee63a", good: "#ffc928", miss: "#ff3b4e" } as const;

/** Beat gates: arches whose LED beam pulses on the music's beat. Hoot as you approach. */
export function BeatGates() {
  const rt = useRuntime();
  const gates = rt.layout.checkpoints;
  const labels = useMemo(() => gates.map((g, i) => signTexture(g.label, { sub: `Beat gate ${i + 1} · hoot on the beat`, bg: "#120a2a", fg: "#ffffff", border: "#7b2ff7", w: 768, h: 160 })), [gates]);
  useEffect(() => () => labels.forEach((t) => t.dispose()), [labels]);
  const beams = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const pulse = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const a = rt.audio;
    const phase = a ? a.beatPhase() : 0;
    const beat = Math.pow(1 - phase, 3);
    const now = performance.now();
    gates.forEach((cp, i) => {
      const mat = beams.current[i];
      if (!mat) return;
      const g = rt.run.gates.get(cp.id)!;
      const ahead = cp.d - rt.car.distance;
      const armed = !g.passed && ahead > 0 && ahead <= 120;
      const j = rt.lastJudgement;
      if (j && now - j.at < 220 && armed) pulse.set(JUDGEMENT_COLOR[j.kind]);
      else pulse.set(g.passed ? "#3a3a55" : armed ? "#b46bff" : "#7b2ff7");
      mat.emissive.copy(pulse);
      mat.emissiveIntensity = g.passed ? 0.4 : (armed ? 2.5 : 1.2) + beat * (armed ? 4 : 1.5);
    });
  });

  return (
    <>
      {gates.map((cp, i) => (
        <group key={cp.id} position={[0, 0, -cp.d]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (ROAD_HALF + 2.4), 4.2, 0]}>
              <boxGeometry args={[0.8, 8.4, 0.8]} />
              <meshStandardMaterial color="#1c1830" metalness={0.6} roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 8.3, 0]}>
            <boxGeometry args={[(ROAD_HALF + 2.8) * 2, 0.5, 0.5]} />
            <meshStandardMaterial
              ref={(m) => {
                beams.current[i] = m;
              }}
              color="#2a1a4a"
              emissive="#7b2ff7"
              emissiveIntensity={1.2}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 9.9, 0.05]}>
            <planeGeometry args={[9.6, 2]} />
            <meshStandardMaterial map={labels[i]} emissiveMap={labels[i]} emissive="#ffffff" emissiveIntensity={0.8} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Chevron road paint and an overhead banner for each drift zone. */
export function DriftZones() {
  const rt = useRuntime();
  const zones = rt.layout.driftZones;
  const tex = useMemo(
    () =>
      zones.map((z) => {
        const t = chevronTexture();
        t.repeat.set(1, (z.end - z.start) / 8);
        return t;
      }),
    [zones],
  );
  const banner = useMemo(() => signTexture("Drift zone", { sub: "Hold drift and steer", bg: "#2a1400", fg: "#ff8a1f", border: "#ff8a1f", w: 512, h: 140 }), []);
  useEffect(() => () => {
    tex.forEach((t) => t.dispose());
    banner.dispose();
  }, [tex, banner]);
  return (
    <>
      {zones.map((z, i) => {
        const len = z.end - z.start;
        const t = tex[i];
        return (
          <group key={z.id}>
            <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, -(z.start + len / 2)]} renderOrder={2}>
              <planeGeometry args={[ROAD_HALF * 2 - 1, len]} />
              <meshStandardMaterial map={t} transparent opacity={0.75} emissive="#ff6a00" emissiveMap={t} emissiveIntensity={0.6} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
            </mesh>
            <group position={[0, 0, -z.start]}>
              <mesh position={[0, 7.4, 0]}>
                <planeGeometry args={[7, 1.9]} />
                <meshStandardMaterial map={banner} emissiveMap={banner} emissive="#ffffff" emissiveIntensity={0.8} />
              </mesh>
              {[-1, 1].map((s) => (
                <mesh key={s} position={[s * (ROAD_HALF + 2), 3.7, 0]}>
                  <boxGeometry args={[0.3, 7.4, 0.3]} />
                  <meshStandardMaterial color="#2b2f36" />
                </mesh>
              ))}
            </group>
          </group>
        );
      })}
    </>
  );
}

export function FinishLine() {
  const rt = useRuntime();
  const checker = useMemo(() => checkerTexture(), []);
  const sign = useMemo(() => signTexture("Kencom · Finish", { bg: "#04100f", fg: "#3ee63a", border: "#3ee63a", w: 768, h: 140 }), []);
  useEffect(() => () => {
    checker.dispose();
    sign.dispose();
  }, [checker, sign]);
  const z = -rt.layout.length;
  return (
    <group position={[0, 0, z]}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 0]}>
        <planeGeometry args={[ROAD_HALF * 2, 3]} />
        <meshStandardMaterial map={checker} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <mesh position={[0, 8.6, 0]}>
        <boxGeometry args={[ROAD_HALF * 2 + 5, 1.6, 0.4]} />
        <meshStandardMaterial map={checker} />
      </mesh>
      <mesh position={[0, 10.6, 0.1]}>
        <planeGeometry args={[11, 2]} />
        <meshStandardMaterial map={sign} emissiveMap={sign} emissive="#ffffff" emissiveIntensity={1} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (ROAD_HALF + 2.5), 4.5, 0]}>
          <boxGeometry args={[0.7, 9, 0.7]} />
          <meshStandardMaterial color="#e8e8e8" />
        </mesh>
      ))}
    </group>
  );
}
