"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createRng } from "@uwanja/game-sdk";
import { useRuntime } from "../context";
import { GROUND_Y, roadSpan } from "./Highway";

const JACARANDA = ["#9b5de5", "#b57be0", "#8a4fd6", "#c08bf0"];
const LEAF = ["#2f7a3a", "#3c8a44", "#25602e"];

/**
 * Nairobi's roadside trees: jacarandas in purple bloom, leafy greens and a
 * few palms along both verges. Three instanced meshes cover every tree.
 */
export function Greenery() {
  const rt = useRuntime();
  const span = roadSpan(rt.layout.length);
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  const fronds = useRef<THREE.InstancedMesh>(null);

  const trees = useMemo(() => {
    const rng = createRng(rt.layout.seed + 77);
    const out: { x: number; z: number; h: number; palm: boolean; color: string }[] = [];
    for (const side of [-1, 1]) {
      for (let z = span.start; z > span.end; z -= 9 + rng() * 9) {
        const palm = rng() < 0.15;
        out.push({
          x: side * (15.5 + rng() * 12),
          z,
          h: palm ? 9 + rng() * 4 : 5 + rng() * 3,
          palm,
          color: rng() < 0.6 ? JACARANDA[Math.floor(rng() * JACARANDA.length)]! : LEAF[Math.floor(rng() * LEAF.length)]!,
        });
      }
    }
    return out;
  }, [rt.layout.seed, span.start, span.end]);
  const frond = useMemo(() => new THREE.BoxGeometry(0.5, 0.06, 3.4).translate(0, 0, 1.7), []);
  useEffect(() => () => frond.dispose(), [frond]);
  const leafy = trees.filter((t) => !t.palm);
  const palms = trees.filter((t) => t.palm);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    trees.forEach((t, i) => {
      trunks.current!.setMatrixAt(i, m.compose(p.set(t.x, GROUND_Y + t.h / 2, t.z), q.identity(), s.set(1, t.h, 1)));
    });
    let k = 0;
    leafy.forEach((t) => {
      // Three overlapping blobs make a canopy.
      for (const [dx, dy, dz, r] of [
        [0, 0, 0, 2.6],
        [1.5, -0.4, 0.6, 1.9],
        [-1.3, -0.3, -0.8, 2],
      ] as const) {
        crowns.current!.setMatrixAt(k, m.compose(p.set(t.x + dx, GROUND_Y + t.h + dy, t.z + dz), q.identity(), s.set(r, r * 0.8, r)));
        crowns.current!.setColorAt(k, c.set(t.color));
        k++;
      }
    });
    let f = 0;
    palms.forEach((t) => {
      for (let j = 0; j < 6; j++) {
        q.setFromEuler(new THREE.Euler(0.9, (j / 6) * Math.PI * 2, 0, "YXZ"));
        fronds.current!.setMatrixAt(f++, m.compose(p.set(t.x, GROUND_Y + t.h, t.z), q, s.set(1, 1, 1)));
      }
    });
    for (const r of [trunks, crowns, fronds]) r.current!.instanceMatrix.needsUpdate = true;
    if (crowns.current!.instanceColor) crowns.current!.instanceColor.needsUpdate = true;
  }, [trees, leafy, palms]);

  return (
    <group>
      <instancedMesh ref={trunks} args={[undefined, undefined, trees.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.18, 0.28, 1, 6]} />
        <meshStandardMaterial color="#4a3426" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, leafy.length * 3]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.85} flatShading />
      </instancedMesh>
      <instancedMesh ref={fronds} args={[frond, undefined, palms.length * 6]} frustumCulled={false}>
        <meshStandardMaterial color="#2f7a3a" roughness={0.85} />
      </instancedMesh>
    </group>
  );
}
