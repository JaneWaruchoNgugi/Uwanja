"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createRng } from "@uwanja/game-sdk";
import { windowMaterial } from "./City";
import { glowTexture } from "./textures";

const SKY_V = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_F = /* glsl */ `
varying vec3 vDir;
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uHorizon;
void main() {
  float h = clamp(vDir.y, -0.2, 1.0);
  vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.18, h));
  c = mix(c, uTop, smoothstep(0.18, 0.75, h));
  // Warm city glow on the horizon ahead.
  float ahead = max(0.0, -vDir.z);
  c += vec3(0.35, 0.12, 0.05) * pow(1.0 - abs(h), 12.0) * ahead;
  gl_FragColor = vec4(c, 1.0);
}`;

/**
 * Night sky over Nairobi: gradient dome, stars, a moon, a distant skyline
 * with a flared-top landmark tower and the knuckled silhouette of hills to
 * the south-west. Everything here follows the camera so it never gets closer.
 */
export function Sky() {
  const group = useRef<THREE.Group>(null);
  const sky = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_V,
        fragmentShader: SKY_F,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new THREE.Color("#07061a") },
          uMid: { value: new THREE.Color("#25124a") },
          uHorizon: { value: new THREE.Color("#7a2f5c") },
        },
      }),
    [],
  );
  const stars = useMemo(() => {
    const rng = createRng(99);
    const n = 1400;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = rng() * Math.PI * 2;
      const y = 0.12 + rng() * 0.88;
      const r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(th) * r * 850, y * 850, Math.sin(th) * r * 850], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  const glow = useMemo(() => glowTexture(), []);
  useEffect(() => () => {
    sky.dispose();
    stars.dispose();
    glow.dispose();
  }, [sky, stars, glow]);

  useFrame(({ camera }) => {
    group.current?.position.set(camera.position.x, 0, camera.position.z);
  });

  return (
    <group ref={group}>
      <mesh material={sky} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[900, 32, 16]} />
      </mesh>
      <points geometry={stars} frustumCulled={false}>
        <pointsMaterial color="#dfe8ff" size={1.6} sizeAttenuation={false} fog={false} transparent opacity={0.85} depthWrite={false} />
      </points>
      <sprite position={[-260, 300, -620]} scale={[90, 90, 1]}>
        <spriteMaterial map={glow} color="#ffe9c4" fog={false} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <mesh position={[-260, 300, -625]}>
        <circleGeometry args={[11, 32]} />
        <meshBasicMaterial color="#fff6e0" fog={false} toneMapped={false} />
      </mesh>
      <Skyline />
      <Hills />
    </group>
  );
}

function Skyline() {
  const mat = useMemo(() => windowMaterial({ color: "#0f0f1d", density: 0.28, fog: false, local: true }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  const towers = useMemo(() => {
    const rng = createRng(314);
    const out: { x: number; z: number; w: number; h: number }[] = [];
    // A cluster ahead (the CBD) and a thinner ring around.
    for (let i = 0; i < 70; i++) {
      const a = -Math.PI / 2 + (rng() - 0.5) * 1.3;
      const r = 520 + rng() * 120;
      out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, w: 14 + rng() * 22, h: 40 + rng() * (i < 25 ? 150 : 80) });
    }
    for (let i = 0; i < 60; i++) {
      const a = rng() * Math.PI * 2;
      const r = 560 + rng() * 100;
      out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, w: 16 + rng() * 20, h: 25 + rng() * 60 });
    }
    return out;
  }, []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    towers.forEach((t, i) => {
      m.makeScale(t.w, t.h, t.w).setPosition(t.x, GROUND_LEVEL + t.h / 2, t.z);
      ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [towers]);
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <>
      <instancedMesh ref={ref} args={[undefined, mat, towers.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      {/* Landmark: a round tower with a flared saucer top. */}
      <group position={[70, GROUND_LEVEL, -560]}>
        <mesh position={[0, 75, 0]} material={mat}>
          <cylinderGeometry args={[14, 16, 150, 24]} />
        </mesh>
        <mesh position={[0, 156, 0]}>
          <cylinderGeometry args={[30, 12, 12, 32]} />
          <meshStandardMaterial color="#20203a" emissive="#ff6b3d" emissiveIntensity={0.35} fog={false} />
        </mesh>
        <mesh position={[0, 163, 0]}>
          <cylinderGeometry args={[2, 2, 14, 8]} />
          <meshStandardMaterial color="#20203a" emissive="#ff2a40" emissiveIntensity={2} toneMapped={false} fog={false} />
        </mesh>
      </group>
    </>
  );
}

const GROUND_LEVEL = -14;

function Hills() {
  const geo = useMemo(() => {
    // Four knuckles rising out of a long ridge, sitting on the horizon.
    const pts: THREE.Vector2[] = [];
    const W = 900;
    for (let i = 0; i <= 120; i++) {
      const x = -W / 2 + (i / 120) * W;
      const u = (x + 120) / 90;
      let h = 30 + 10 * Math.sin(x / 70);
      for (let k = 0; k < 4; k++) h += 55 * Math.exp(-(((u - k * 0.55) / 0.32) ** 2));
      pts.push(new THREE.Vector2(x, h));
    }
    const shape = new THREE.Shape();
    shape.moveTo(-W / 2, -40);
    for (const p of pts) shape.lineTo(p.x, p.y);
    shape.lineTo(W / 2, -40);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} position={[-120, GROUND_LEVEL - 4, -760]}>
      <meshBasicMaterial color="#160f2c" fog={false} />
    </mesh>
  );
}
