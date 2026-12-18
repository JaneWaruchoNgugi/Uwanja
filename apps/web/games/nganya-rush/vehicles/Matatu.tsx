"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { liveryStyle } from "@uwanja/economy";
import { glowTexture, liveryTexture, rearTexture, rearWindowTexture } from "../environments/textures";

export const MATATU = { width: 2.25, height: 2.1, length: 5.4, wheelRadius: 0.42, rideHeight: 0.2 } as const;

interface MatatuProps {
  livery: string;
  /** Translucent rendering for ghost players. */
  ghost?: boolean;
  /** Called every frame to read live state (brake lights, wheel spin, drift glow). */
  telemetry?: () => { speed: number; braking: boolean; drifting: boolean; steer: number; boosting?: boolean };
  underglow?: boolean;
  /** The player's own nganya: roof sound system and nitro flames. */
  player?: boolean;
  /** Varies the spray-paint art between matatus that share a livery. */
  seed?: number;
}

/**
 * A nganya built from primitives: boxy minibus body with a canvas livery on
 * both sides, tinted window band, roof LED strip, chrome bars, emissive
 * lights and a coloured underglow. Origin sits on the road, facing -Z.
 */
export function Matatu({ livery, ghost = false, telemetry, underglow = true, player = false, seed = 0 }: MatatuProps) {
  const style = liveryStyle(livery);
  const wheels = useRef<THREE.Group[]>([]);
  const front = useRef<THREE.Group[]>([]);
  const brakeMat = useRef<THREE.MeshStandardMaterial>(null);
  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  const flames = useRef<THREE.Group>(null);

  const assets = useMemo(() => {
    const side = liveryTexture(style, livery.length * 7 + 3 + seed * 131);
    const opacity = ghost ? 0.42 : 1;
    const common = { transparent: ghost, opacity, depthWrite: !ghost };
    const sideMat = new THREE.MeshStandardMaterial({ map: side, roughness: 0.35, metalness: 0.25, ...common });
    const baseMat = new THREE.MeshStandardMaterial({ color: style.base, roughness: 0.4, metalness: 0.3, ...common });
    const rear = rearTexture(style, 5 + seed * 17);
    const rearMat = new THREE.MeshStandardMaterial({ map: rear, roughness: 0.35, metalness: 0.25, ...common });
    const glass = new THREE.MeshStandardMaterial({ color: "#0b1220", roughness: 0.08, metalness: 0.6, emissive: new THREE.Color(style.accents[0]), emissiveIntensity: 0.015, envMapIntensity: 0.7, ...common });
    const tyre = new THREE.MeshStandardMaterial({ color: "#121212", roughness: 0.9, ...common });
    const rim = new THREE.MeshStandardMaterial({ color: "#c8ccd2", roughness: 0.25, metalness: 0.9, ...common });
    const chrome = new THREE.MeshStandardMaterial({ color: "#dfe4ea", roughness: 0.15, metalness: 1, ...common });
    const led = new THREE.MeshStandardMaterial({ color: style.glow, emissive: new THREE.Color(style.glow), emissiveIntensity: 2.4, toneMapped: false, ...common });
    const head = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: new THREE.Color("#fff4d6"), emissiveIntensity: 3, toneMapped: false, ...common });
    const glow = new THREE.MeshBasicMaterial({ map: glowTexture(), color: style.glow, transparent: true, opacity: ghost ? 0.3 : 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    // BoxGeometry face order: +x, -x, +y, -y, +z (back), -z (front).
    const bodyMats = [sideMat, sideMat, baseMat, baseMat, rearMat, baseMat];
    const body = new THREE.BoxGeometry(MATATU.width, MATATU.height - 0.55, MATATU.length);
    const rearWin = rearWindowTexture(style);
    const rearWinMat = new THREE.MeshStandardMaterial({ map: rearWin, roughness: 0.15, metalness: 0.4, envMapIntensity: 0.6, ...common });
    const upperMats = [glass, glass, baseMat, baseMat, rearWinMat, glass];
    const upper = new THREE.BoxGeometry(MATATU.width - 0.06, 0.62, MATATU.length - 0.55);
    const roof = new THREE.BoxGeometry(MATATU.width - 0.1, 0.08, MATATU.length - 0.5);
    const wheel = new THREE.CylinderGeometry(MATATU.wheelRadius, MATATU.wheelRadius, 0.32, 20).rotateZ(Math.PI / 2);
    const hub = new THREE.CylinderGeometry(0.22, 0.22, 0.34, 12).rotateZ(Math.PI / 2);
    const box = new THREE.BoxGeometry(1, 1, 1);
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const cone = new THREE.CylinderGeometry(1, 0.6, 0.1, 16);
    const flame = new THREE.ConeGeometry(0.16, 1.1, 12, 1, true);
    const flameMat = new THREE.MeshBasicMaterial({ color: "#5ef2ff", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const speakerBox = new THREE.MeshStandardMaterial({ color: "#16161c", roughness: 0.5, metalness: 0.3 });
    return {
      cone,
      flame,
      flameMat,
      speakerBox, rearWin, rearWinMat, upperMats, side, rear, rearMat, bodyMats, sideMat, baseMat, glass, tyre, rim, chrome, led, head, glow, body, upper, roof, wheel, hub, box, plane };
  }, [style, livery, ghost, seed]);

  useEffect(
    () => () => {
      for (const v of Object.values(assets)) {
        if (Array.isArray(v)) continue;
        if (v && typeof (v as { dispose?: () => void }).dispose === "function") (v as { dispose: () => void }).dispose();
      }
      assets.glow.map?.dispose();
    },
    [assets],
  );

  useFrame((_, dt) => {
    if (!telemetry) return;
    const s = telemetry();
    const spin = (s.speed / MATATU.wheelRadius) * dt;
    for (const w of wheels.current) if (w) w.rotation.x -= spin;
    for (const w of front.current) if (w) w.rotation.y = -s.steer * 0.35;
    if (brakeMat.current) brakeMat.current.emissiveIntensity = s.braking ? 4 : 1.2;
    if (glowMat.current) glowMat.current.opacity = s.drifting || s.boosting ? 1 : 0.7;
    if (flames.current) {
      flames.current.visible = !!s.boosting;
      if (s.boosting) flames.current.scale.set(1, 1, 0.8 + Math.random() * 0.5);
    }
  });

  const bodyY = MATATU.rideHeight + MATATU.wheelRadius * 0.6 + (MATATU.height - 0.55) / 2;
  const topY = bodyY + (MATATU.height - 0.55) / 2;
  const hw = MATATU.width / 2;
  const hl = MATATU.length / 2;
  const wheelPos: [number, number, boolean][] = [
    [-hw + 0.12, -hl + 1.0, true],
    [hw - 0.12, -hl + 1.0, true],
    [-hw + 0.12, hl - 1.0, false],
    [hw - 0.12, hl - 1.0, false],
  ];

  return (
    <group>
      <mesh geometry={assets.body} material={assets.bodyMats} position={[0, bodyY, 0]} castShadow={!ghost} receiveShadow />
      <mesh geometry={assets.upper} material={assets.upperMats} position={[0, topY + 0.31, 0.12]} castShadow={!ghost} />
      <mesh geometry={assets.roof} material={assets.baseMat} position={[0, topY + 0.66, 0.12]} />
      {/* Roof LED strips, the nganya signature. */}
      <mesh geometry={assets.box} material={assets.led} position={[-hw + 0.06, topY + 0.7, 0.12]} scale={[0.06, 0.06, MATATU.length - 0.6]} />
      <mesh geometry={assets.box} material={assets.led} position={[hw - 0.06, topY + 0.7, 0.12]} scale={[0.06, 0.06, MATATU.length - 0.6]} />
      {/* Roof rack rails. */}
      {[-0.7, 0, 0.7].map((x) => (
        <mesh key={x} geometry={assets.box} material={assets.chrome} position={[x * hw, topY + 0.78, 0.3]} scale={[0.05, 0.05, 3.4]} />
      ))}
      {/* Chrome bull bar and bumpers. */}
      <mesh geometry={assets.box} material={assets.chrome} position={[0, MATATU.rideHeight + 0.45, -hl - 0.08]} scale={[MATATU.width - 0.1, 0.16, 0.14]} />
      <mesh geometry={assets.box} material={assets.chrome} position={[0, MATATU.rideHeight + 0.45, hl + 0.06]} scale={[MATATU.width - 0.1, 0.14, 0.1]} />
      {/* Headlights and tail lights. */}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh geometry={assets.box} material={assets.head} position={[sx * (hw - 0.35), bodyY - 0.1, -hl - 0.02]} scale={[0.46, 0.2, 0.05]} />
          <mesh geometry={assets.box} position={[sx * (hw - 0.28), bodyY - 0.05, hl + 0.02]} scale={[0.36, 0.42, 0.05]}>
            <meshStandardMaterial ref={sx === 1 ? brakeMat : undefined} color="#5a0008" emissive="#ff1a2e" emissiveIntensity={1.2} toneMapped={false} transparent={ghost} opacity={ghost ? 0.42 : 1} />
          </mesh>
        </group>
      ))}
      {wheelPos.map(([x, z, isFront], i) => (
        <group
          key={i}
          position={[x, MATATU.wheelRadius, z]}
          ref={(g) => {
            if (!g) return;
            if (isFront) front.current[i] = g;
          }}
        >
          <group ref={(g) => void (g && (wheels.current[i] = g))}>
            <mesh geometry={assets.wheel} material={assets.tyre} castShadow={!ghost} />
            <mesh geometry={assets.hub} material={assets.rim} />
          </group>
        </group>
      ))}
      {player && (
        <>
          {/* Roof sound system: the loudest nganya on the road. */}
          {[-0.62, -0.2, 0.2, 0.62].map((x, i) => (
            <group key={x} position={[x * hw * 1.2, topY + 0.98, 1.25]}>
              <mesh geometry={assets.box} material={assets.speakerBox} scale={[0.34, 0.36, 0.3]} />
              <mesh geometry={assets.cone} material={i % 2 ? assets.led : assets.chrome} position={[0, 0, 0.185]} rotation-x={Math.PI / 2} scale={0.13} />
            </group>
          ))}
          {/* Nitro flames from twin exhausts. */}
          <group ref={flames} position={[0, MATATU.rideHeight + 0.3, hl + 0.1]} visible={false}>
            {[-0.55, 0.55].map((x) => (
              <mesh key={x} geometry={assets.flame} material={assets.flameMat} position={[x, 0, 0.55]} rotation-x={Math.PI / 2} />
            ))}
          </group>
        </>
      )}
      {underglow && (
        <mesh geometry={assets.plane} position={[0, 0.03, 0]} scale={[MATATU.width * 2.4, 1, MATATU.length * 1.6]}>
          <meshBasicMaterial ref={glowMat} map={assets.glow.map} color={style.glow} transparent opacity={ghost ? 0.3 : 0.7} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}
