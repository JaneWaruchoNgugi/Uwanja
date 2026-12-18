"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useRuntime } from "../context";
import { GROUND_Y, roadSpan } from "./Highway";
import { DECK_HALF_WIDTH, directionSignTexture, hazardTexture } from "./textures";

const SIGNS: string[][] = [
  ["Nairobi CBD", "Mombasa Road", "Uhuru Highway"],
  ["Kencom", "Haile Selassie Ave", "Upper Hill"],
  ["Westlands", "Museum Hill", "Kenyatta Ave"],
];

/**
 * Road furniture that makes it read as a Nairobi expressway: green overhead
 * direction gantries and the older highway running alongside on the right,
 * up on its own flyover.
 */
export function Landmarks() {
  const rt = useRuntime();
  const span = roadSpan(rt.layout.length);
  const signs = useMemo(() => SIGNS.map((l) => directionSignTexture(l)), []);
  const hazard = useMemo(() => hazardTexture(span.len), [span.len]);
  useEffect(() => () => {
    signs.forEach((t) => t.dispose());
    hazard.dispose();
  }, [signs, hazard]);
  const gantries = useMemo(() => {
    const out: { z: number; i: number }[] = [];
    for (let d = 70, i = 0; d < rt.layout.length; d += 540, i++) out.push({ z: -d, i: i % SIGNS.length });
    return out;
  }, [rt.layout.length]);

  return (
    <group>
      {gantries.map((g) => (
        <group key={g.z} position={[0, 0, g.z]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (DECK_HALF_WIDTH - 0.6), 4.6, 0]}>
              <boxGeometry args={[0.45, 9.2, 0.45]} />
              <meshStandardMaterial color="#5c6066" metalness={0.7} roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 8.9, -0.3]}>
            <boxGeometry args={[DECK_HALF_WIDTH * 2 - 1, 0.35, 0.35]} />
            <meshStandardMaterial color="#5c6066" metalness={0.7} roughness={0.4} />
          </mesh>
          <mesh position={[-2.2, 8.9, 0]}>
            <planeGeometry args={[7.2, 7.2 * ((120 + SIGNS[g.i]!.length * 96) / 640)]} />
            <meshStandardMaterial map={signs[g.i]} emissiveMap={signs[g.i]} emissive="#ffffff" emissiveIntensity={0.35} roughness={0.5} />
          </mesh>
        </group>
      ))}
      <Flyover span={span} hazard={hazard} />
    </group>
  );
}

const X = 34;
const Y = 6.5;

/** The old highway on the right: a lower deck on round piers, with its own lights. */
function Flyover({ span, hazard }: { span: ReturnType<typeof roadSpan>; hazard: THREE.Texture }) {
  const piers = useRef<THREE.InstancedMesh>(null);
  const lamps = useRef<THREE.InstancedMesh>(null);
  const n = Math.ceil(span.len / 30);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const z = span.start - i * 30;
      m.makeScale(1.6, Y - GROUND_Y, 1.6).setPosition(X, (Y + GROUND_Y) / 2, z);
      piers.current!.setMatrixAt(i, m);
      m.makeScale(0.4, 0.25, 1.2).setPosition(X - 4, Y + 6, z);
      lamps.current!.setMatrixAt(i, m);
    }
    piers.current!.instanceMatrix.needsUpdate = true;
    lamps.current!.instanceMatrix.needsUpdate = true;
  }, [n, span.start]);
  return (
    <group>
      <mesh position={[X, Y - 0.6, span.mid]}>
        <boxGeometry args={[12, 1.2, span.len]} />
        <meshStandardMaterial color="#6a6670" roughness={0.9} />
      </mesh>
      <mesh position={[X, Y + 0.01, span.mid]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[11, span.len]} />
        <meshStandardMaterial color="#2a2830" roughness={0.4} metalness={0.2} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[X + s * 5.8, Y + 0.45, span.mid]}>
          <boxGeometry args={[0.4, 0.9, span.len]} />
          <meshStandardMaterial map={hazard} roughness={0.6} />
        </mesh>
      ))}
      <instancedMesh ref={piers} args={[undefined, undefined, n]} frustumCulled={false}>
        <cylinderGeometry args={[0.5, 0.6, 1, 10]} />
        <meshStandardMaterial color="#5a5660" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={lamps} args={[undefined, undefined, n]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffe2a8" emissive="#ffc46b" emissiveIntensity={4} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
