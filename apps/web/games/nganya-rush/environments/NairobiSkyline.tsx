"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { windowMaterial } from "./City";

/**
 * Nairobi's CBD landmarks on the horizon, modelled simply from their public
 * silhouettes: the KICC tower with its round helipad top and the cone of the
 * plenary hall, Times Tower with its stepped crown, the glass tower with a
 * pyramid spire, the twin Teleposta slabs and the round Hilton. Plus a hot-air
 * balloon and a plane crossing the sunset.
 */
export function NairobiSkyline({ ground }: { ground: number }) {
  const glass = useMemo(() => windowMaterial({ color: "#3d4a6e", litColor: "#ffe2b0", density: 0.45, fog: false, local: true }), []);
  const concrete = useMemo(() => windowMaterial({ color: "#6a5a70", litColor: "#ffd9a0", density: 0.3, fog: false, local: true }), []);
  const kiccWall = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b4683e", roughness: 0.8, fog: false }), []);
  const kiccDark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3a2a2e", roughness: 0.6, emissive: new THREE.Color("#ffb070"), emissiveIntensity: 0.25, fog: false }), []);
  useEffect(() => () => [glass, concrete, kiccWall, kiccDark].forEach((m) => m.dispose()), [glass, concrete, kiccWall, kiccDark]);

  const ribs = useRef<THREE.InstancedMesh>(null);
  const RIBS = 28;
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < RIBS; i++) {
      const a = (i / RIBS) * Math.PI * 2;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
      m.compose(new THREE.Vector3(Math.cos(a) * 13.4, 52, Math.sin(a) * 13.4), q, new THREE.Vector3(1.6, 104, 1.6));
      ribs.current!.setMatrixAt(i, m);
    }
    ribs.current!.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group position={[0, ground, 0]}>
      {/* KICC: ribbed round tower, saucer helipad, and the cone of the plenary hall beside it. */}
      <group position={[95, 0, -430]}>
        <mesh position={[0, 52, 0]} material={kiccDark}>
          <cylinderGeometry args={[13, 13, 104, 28]} />
        </mesh>
        <instancedMesh ref={ribs} args={[undefined, kiccWall, RIBS]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
        <mesh position={[0, 106, 0]} material={kiccWall}>
          <cylinderGeometry args={[22, 15, 5, 36]} />
        </mesh>
        <mesh position={[0, 109, 0]} material={kiccDark}>
          <cylinderGeometry args={[22.5, 22.5, 1.2, 36]} />
        </mesh>
        <mesh position={[0, 113, 0]}>
          <cylinderGeometry args={[0.6, 0.6, 8, 6]} />
          <meshStandardMaterial color="#222" emissive="#ff2a40" emissiveIntensity={2} toneMapped={false} fog={false} />
        </mesh>
        <mesh position={[42, 11, 10]} material={kiccWall}>
          <coneGeometry args={[26, 22, 32]} />
        </mesh>
        <mesh position={[24, 9, 0]} material={kiccDark}>
          <boxGeometry args={[60, 18, 34]} />
        </mesh>
      </group>

      {/* Times Tower: tall slab with a stepped crown and a mast. */}
      <group position={[-55, 0, -490]}>
        <mesh position={[0, 70, 0]} material={concrete}>
          <boxGeometry args={[34, 140, 26]} />
        </mesh>
        <mesh position={[0, 145, 0]} material={concrete}>
          <boxGeometry args={[26, 10, 20]} />
        </mesh>
        <mesh position={[0, 154, 0]} material={concrete}>
          <boxGeometry args={[16, 8, 12]} />
        </mesh>
        <mesh position={[0, 168, 0]}>
          <cylinderGeometry args={[0.6, 0.8, 22, 6]} />
          <meshStandardMaterial color="#cfd3da" fog={false} />
        </mesh>
      </group>

      {/* Glass tower with a pyramid spire. */}
      <group position={[18, 0, -540]}>
        <mesh position={[0, 80, 0]} material={glass}>
          <boxGeometry args={[26, 160, 26]} />
        </mesh>
        <mesh position={[0, 175, 0]} rotation-y={Math.PI / 4}>
          <coneGeometry args={[19, 30, 4]} />
          <meshStandardMaterial color="#4f6a8f" metalness={0.6} roughness={0.25} emissive="#ff9a5a" emissiveIntensity={0.15} fog={false} />
        </mesh>
      </group>

      {/* Teleposta: two linked slabs. */}
      <group position={[-140, 0, -450]}>
        <mesh position={[0, 55, 0]} material={concrete}>
          <boxGeometry args={[22, 110, 22]} />
        </mesh>
        <mesh position={[24, 47, 6]} material={concrete}>
          <boxGeometry args={[20, 94, 20]} />
        </mesh>
      </group>

      {/* The round hotel tower. */}
      <mesh position={[165, 42, -500]} material={glass}>
        <cylinderGeometry args={[14, 14, 84, 28]} />
      </mesh>

      <Balloon />
      <Plane />
    </group>
  );
}

function Balloon() {
  const ref = useRef<THREE.Group>(null);
  const stripes = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 32;
    const g = c.getContext("2d")!;
    ["#ff3d57", "#ffd21f", "#2bff88", "#3ad7ff", "#ff8a1f", "#b26bff", "#ff3d57", "#ffd21f"].forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect(i * 32, 0, 32, 32);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => stripes.dispose(), [stripes]);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = 120 + Math.sin(clock.elapsedTime * 0.3) * 3;
  });
  return (
    <group ref={ref} position={[-110, 120, -360]}>
      <mesh scale={[1, 1.2, 1]}>
        <sphereGeometry args={[9, 24, 16]} />
        <meshStandardMaterial map={stripes} roughness={0.7} fog={false} />
      </mesh>
      <mesh position={[0, -14, 0]}>
        <boxGeometry args={[3, 2.4, 3]} />
        <meshStandardMaterial color="#6b4a2a" fog={false} />
      </mesh>
    </group>
  );
}

function Plane() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = (clock.elapsedTime * 0.02) % 1;
    if (ref.current) ref.current.position.set(-300 + t * 600, 190 + t * 25, -420);
  });
  return (
    <group ref={ref} rotation-y={-Math.PI / 2}>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[1.2, 0.8, 16, 8]} />
        <meshStandardMaterial color="#222230" fog={false} />
      </mesh>
      <mesh>
        <boxGeometry args={[18, 0.3, 3]} />
        <meshStandardMaterial color="#222230" fog={false} />
      </mesh>
      <mesh position={[0, 2, 7]}>
        <boxGeometry args={[0.3, 4, 2]} />
        <meshStandardMaterial color="#222230" fog={false} />
      </mesh>
      <mesh position={[9, 0, 0]}>
        <sphereGeometry args={[0.5, 6, 6]} />
        <meshBasicMaterial color="#ff3040" toneMapped={false} fog={false} />
      </mesh>
    </group>
  );
}
