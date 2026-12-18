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
uniform vec3 uSunDir;
float n2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(n2(i), n2(i + vec2(1, 0)), f.x), mix(n2(i + vec2(0, 1)), n2(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float h = clamp(vDir.y, -0.2, 1.0);
  vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
  c = mix(c, uTop, smoothstep(0.22, 0.8, h));
  // Sunset: a hot glow around the low sun, a wide warm band along the horizon.
  float sd = max(0.0, dot(normalize(vDir), uSunDir));
  c += vec3(1.0, 0.55, 0.2) * pow(sd, 60.0) * 1.4;
  c += vec3(1.0, 0.42, 0.25) * pow(sd, 6.0) * 0.45;
  c += vec3(0.5, 0.18, 0.1) * pow(1.0 - abs(h), 10.0);
  // Long streaky clouds lit pink and gold from below.
  vec2 uv = vDir.xz / max(0.08, vDir.y + 0.12);
  float cl = vnoise(uv * vec2(1.2, 5.0)) * 0.6 + vnoise(uv * vec2(3.0, 11.0)) * 0.4;
  cl = smoothstep(0.55, 0.85, cl) * smoothstep(0.03, 0.12, h) * (1.0 - smoothstep(0.35, 0.6, h));
  vec3 cloudCol = mix(vec3(0.95, 0.45, 0.55), vec3(1.0, 0.75, 0.4), pow(sd, 3.0));
  c = mix(c, cloudCol, cl * 0.7);
  gl_FragColor = vec4(c, 1.0);
}`;

/** Direction to the low sun, ahead and a little left of the highway. */
export const SUN_DIR = new THREE.Vector3(-0.28, 0.07, -1).normalize();

/**
 * Sunset sky over Nairobi: gradient dome with clouds, a low sun, a few early stars, a distant skyline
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
          uTop: { value: new THREE.Color("#1c1250") },
          uMid: { value: new THREE.Color("#7a3a8c") },
          uHorizon: { value: new THREE.Color("#ff8a52") },
          uSunDir: { value: SUN_DIR },
        },
      }),
    [],
  );
  const stars = useMemo(() => {
    const rng = createRng(99);
    const n = 260;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = rng() * Math.PI * 2;
      const y = 0.55 + rng() * 0.45;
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
        <pointsMaterial color="#ffe8f4" size={1.4} sizeAttenuation={false} fog={false} transparent opacity={0.5} depthWrite={false} />
      </points>
      <sprite position={SUN_DIR.clone().multiplyScalar(820).toArray()} scale={[260, 260, 1]} renderOrder={-9}>
        <spriteMaterial map={glow} color="#ffb070" fog={false} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <mesh position={SUN_DIR.clone().multiplyScalar(830).toArray()} renderOrder={-9} onUpdate={(m) => m.lookAt(0, 0, 0)}>
        <circleGeometry args={[26, 40]} />
        <meshBasicMaterial color="#fff0c8" fog={false} toneMapped={false} />
      </mesh>
      <Skyline />
      <Hills />
    </group>
  );
}

function Skyline() {
  const mat = useMemo(() => windowMaterial({ color: "#3a2f55", density: 0.35, fog: false, local: true }), []);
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
          <meshStandardMaterial color="#4a3a60" emissive="#ff8a4a" emissiveIntensity={0.5} fog={false} />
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
      <meshBasicMaterial color="#4a2b5e" fog={false} />
    </mesh>
  );
}
