"use client";

import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import * as THREE from "three";

export interface PersonLook {
  shirt: string;
  trousers: string;
  skin: string;
  hair: string;
  /** Height scale, around 1. */
  h: number;
  /** 0 trousers, 1 skirt or dress. */
  skirt: boolean;
  /** Carries a bag on one shoulder. */
  bag: boolean;
  cap: boolean;
}

export interface PersonHandle {
  group: THREE.Group | null;
  /** Walk cycle: phase in radians, amount 0 (standing) to 1 (full stride). */
  pose(phase: number, amount: number, wave?: number): void;
}

const geo = (() => {
  let cache: ReturnType<typeof build> | null = null;
  function build() {
    return {
      limb: new THREE.CapsuleGeometry(0.075, 0.62, 3, 8).translate(0, -0.38, 0),
      arm: new THREE.CapsuleGeometry(0.06, 0.5, 3, 8).translate(0, -0.3, 0),
      torso: new THREE.CapsuleGeometry(0.19, 0.38, 4, 10),
      skirt: new THREE.ConeGeometry(0.3, 0.6, 12, 1, true),
      head: new THREE.SphereGeometry(0.13, 14, 12),
      hair: new THREE.SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      cap: new THREE.CylinderGeometry(0.14, 0.145, 0.08, 14),
      brim: new THREE.BoxGeometry(0.2, 0.02, 0.14),
      bag: new THREE.BoxGeometry(0.1, 0.28, 0.24),
      shoe: new THREE.BoxGeometry(0.11, 0.07, 0.22),
      mats: new Map<string, THREE.MeshStandardMaterial>(),
    };
  }
  return () => (cache ??= build());
})();

function mat(color: string) {
  const g = geo();
  let m = g.mats.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    g.mats.set(color, m);
  }
  return m;
}

/**
 * A low-poly commuter: legs, torso, arms, head with hair or a cap, shoes and
 * sometimes a bag. Faces +Z by default. Posed imperatively each frame so a
 * crowd never re-renders React.
 */
export const Person = forwardRef<PersonHandle, { look: PersonLook; position?: [number, number, number]; rotationY?: number }>(function Person({ look, position, rotationY = 0 }, ref) {
  const g = geo();
  const group = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const m = useMemo(
    () => ({ shirt: mat(look.shirt), trousers: mat(look.trousers), skin: mat(look.skin), hair: mat(look.hair), shoe: mat("#1a1a1a"), bag: mat("#5a3b22") }),
    [look],
  );

  useImperativeHandle(ref, () => ({
    get group() {
      return group.current;
    },
    pose(phase, amount, wave = 0) {
      const sw = Math.sin(phase) * 0.6 * amount;
      if (legL.current) legL.current.rotation.x = sw;
      if (legR.current) legR.current.rotation.x = -sw;
      if (armL.current) armL.current.rotation.x = -sw * 0.8;
      if (armR.current) {
        armR.current.rotation.x = wave > 0 ? -2.6 : sw * 0.8;
        armR.current.rotation.z = wave > 0 ? Math.sin(phase * 3) * 0.35 * wave - 0.2 : 0;
      }
      if (body.current) body.current.position.y = Math.abs(Math.cos(phase)) * 0.04 * amount;
    },
  }));

  const legH = 0.86;
  return (
    <group ref={group} position={position} rotation-y={rotationY} scale={look.h}>
      <group ref={body}>
        {[-1, 1].map((s) => (
          <group key={s} ref={s < 0 ? legL : legR} position={[s * 0.1, legH, 0]}>
            <mesh geometry={g.limb} material={m.trousers} />
            <mesh geometry={g.shoe} material={m.shoe} position={[0, -0.82, 0.04]} />
          </group>
        ))}
        {look.skirt && <mesh geometry={g.skirt} material={m.trousers} position={[0, legH - 0.1, 0]} />}
        <mesh geometry={g.torso} material={m.shirt} position={[0, legH + 0.33, 0]} scale={[1, 1, 0.7]} />
        {[-1, 1].map((s) => (
          <group key={s} ref={s < 0 ? armL : armR} position={[s * 0.25, legH + 0.56, 0]}>
            <mesh geometry={g.arm} material={m.shirt} />
          </group>
        ))}
        <mesh geometry={g.head} material={m.skin} position={[0, legH + 0.86, 0]} />
        {look.cap ? (
          <>
            <mesh geometry={g.cap} material={m.hair} position={[0, legH + 0.95, 0]} />
            <mesh geometry={g.brim} material={m.hair} position={[0, legH + 0.92, 0.12]} />
          </>
        ) : (
          <mesh geometry={g.hair} material={m.hair} position={[0, legH + 0.88, -0.01]} />
        )}
        {look.bag && <mesh geometry={g.bag} material={m.bag} position={[-0.26, legH + 0.2, 0]} />}
      </group>
    </group>
  );
});

const SHIRTS = ["#e2483d", "#2f6fdb", "#f2b134", "#1f9d6b", "#8e44ad", "#ec6a9c", "#f5f5f5", "#2c3e50", "#ff7a18", "#00a8a8"];
const TROUSERS = ["#1d2a44", "#2b2b2b", "#4a3b2a", "#6b6f78", "#1b3a8a", "#7a1f2b", "#3d5a3a"];
const SKIN = ["#5a3825", "#6b4430", "#7d4f35", "#4a2e1f", "#8a5a3c"];
const HAIR = ["#111111", "#1d1d1d", "#2a1a10", "#b5121b", "#0b7a3b", "#f2c230"];

export function randomLook(rng: () => number): PersonLook {
  const pick = <T,>(a: T[]) => a[Math.floor(rng() * a.length)]!;
  return {
    shirt: pick(SHIRTS),
    trousers: pick(TROUSERS),
    skin: pick(SKIN),
    hair: pick(HAIR),
    h: 0.92 + rng() * 0.16,
    skirt: rng() < 0.35,
    bag: rng() < 0.45,
    cap: rng() < 0.3,
  };
}
