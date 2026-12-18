"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createRng } from "@uwanja/game-sdk";
import { useRuntime } from "../context";
import { GROUND_Y, roadSpan } from "./Highway";
import { AD_COUNT, billboardTexture } from "./textures";

/**
 * Lit office windows drawn in the shader from world position, so one
 * material covers every building at any size without textures. Each window
 * cell is randomly on or off from a hash of its cell coordinates.
 */
export function windowMaterial(opts: { color?: string; litColor?: string; density?: number; fog?: boolean; local?: boolean } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: opts.color ?? "#1a1d2a", roughness: 0.75, metalness: 0.2, fog: opts.fog ?? true });
  const lit = new THREE.Color(opts.litColor ?? "#ffd9a0");
  const density = opts.density ?? 0.42;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uLit = { value: lit };
    shader.uniforms.uDensity = { value: density };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        mat4 wm = ${opts.local ? "mat4(1.0)" : "modelMatrix"};
        #ifdef USE_INSTANCING
          wm = wm * instanceMatrix;
        #endif
        vWPos = (wm * vec4(transformed, 1.0)).xyz;
        vWNormal = normalize(mat3(wm) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;\nuniform vec3 uLit;\nuniform float uDensity;\nfloat wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        if (abs(vWNormal.y) < 0.5) {
          vec2 uvw = abs(vWNormal.x) > 0.5 ? vec2(vWPos.z, vWPos.y) : vec2(vWPos.x, vWPos.y);
          vec2 cell = floor(uvw / vec2(2.6, 3.4));
          vec2 f = fract(uvw / vec2(2.6, 3.4));
          float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.32, f.y) * step(f.y, 0.74);
          float on = step(1.0 - uDensity, wHash(cell + floor(vWPos.xz / 40.0)));
          float tint = wHash(cell * 1.7);
          vec3 c = mix(uLit, vec3(0.65, 0.85, 1.0), step(0.8, tint));
          totalEmissiveRadiance += c * win * on * 0.95;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.04, 0.07), win * (1.0 - on) * 0.8);
        }`,
      );
  };
  m.customProgramCacheKey = () => `uwanja-windows-${density}-${opts.fog ?? true}-${opts.local ?? false}`;
  return m;
}

/** Instanced city blocks on both sides of the expressway. */
export function City() {
  const rt = useRuntime();
  const span = roadSpan(rt.layout.length);
  const depth = rt.quality.cityDepth;
  const material = useMemo(() => windowMaterial(), []);
  const roofMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#14161f", roughness: 0.9 }), []);
  useEffect(() => () => {
    material.dispose();
    roofMat.dispose();
  }, [material, roofMat]);

  const blocks = useMemo(() => {
    const rng = createRng(2026);
    const out: { x: number; z: number; w: number; d: number; h: number }[] = [];
    for (const side of [-1, 1]) {
      for (let row = 0; row < depth; row++) {
        let z = span.start;
        while (z > span.end) {
          const w = 14 + rng() * 16;
          const d = 14 + rng() * 14;
          const gap = 4 + rng() * 10;
          const nearRoad = row === 0;
          const h = nearRoad ? 10 + rng() * 26 : 20 + rng() * (row === 1 ? 50 : 90);
          // The right side leaves room for the old highway's flyover.
          const x = side * (26 + (side > 0 ? 20 : 0) + row * 38 + rng() * 8 + w / 2);
          out.push({ x, z: z - d / 2, w, d, h });
          z -= d + gap;
        }
      }
    }
    return out;
  }, [depth, span.start, span.end]);

  const mesh = useRef<THREE.InstancedMesh>(null);
  const roofs = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    blocks.forEach((b, i) => {
      m.makeScale(b.w, b.h, b.d).setPosition(b.x, GROUND_Y + b.h / 2, b.z);
      mesh.current!.setMatrixAt(i, m);
      m.makeScale(b.w * 0.4, 2.2, b.d * 0.4).setPosition(b.x, GROUND_Y + b.h + 1.1, b.z);
      roofs.current!.setMatrixAt(i, m);
    });
    mesh.current!.instanceMatrix.needsUpdate = true;
    roofs.current!.instanceMatrix.needsUpdate = true;
    mesh.current!.computeBoundingSphere();
    roofs.current!.computeBoundingSphere();
  }, [blocks]);

  return (
    <group>
      <instancedMesh ref={mesh} args={[undefined, material, blocks.length]} frustumCulled={false} castShadow={false} receiveShadow={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={roofs} args={[undefined, roofMat, blocks.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <Billboards />
    </group>
  );
}

/** Fictional adverts on gantries beside the road, lit from below. */
function Billboards() {
  const rt = useRuntime();
  const textures = useMemo(() => Array.from({ length: AD_COUNT }, (_, i) => billboardTexture(i)), []);
  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);
  const boards = useMemo(() => {
    const out: { z: number; side: number; ad: number }[] = [];
    let k = 0;
    // Uwanja and Kenya Gaming Universe open the run, then the rest rotate.
    const order = [3, 6, 0, 1, 5, 2, 4];
    for (let d = 110; d < rt.layout.length + 200; d += 190) out.push({ z: -d, side: k % 2 ? 1 : -1, ad: order[k++ % order.length]! % AD_COUNT });
    return out;
  }, [rt.layout.length]);
  return (
    <>
      {boards.map((b) => (
        <group key={b.z} position={[b.side * 19, 0, b.z]} rotation-y={b.side * -0.35}>
          <mesh position={[0, GROUND_Y / 2 + 4, 0]}>
            <boxGeometry args={[0.6, -GROUND_Y + 8, 0.6]} />
            <meshStandardMaterial color="#2b2f36" metalness={0.6} roughness={0.5} />
          </mesh>
          <mesh position={[0, 10, 0.4]}>
            <planeGeometry args={[17, 7]} />
            <meshStandardMaterial map={textures[b.ad]} emissiveMap={textures[b.ad]} emissive="#ffffff" emissiveIntensity={0.9} roughness={0.6} />
          </mesh>
          <mesh position={[0, 10, 0.3]}>
            <boxGeometry args={[17.6, 7.6, 0.2]} />
            <meshStandardMaterial color="#1b1e24" />
          </mesh>
        </group>
      ))}
    </>
  );
}
