"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { liveryStyle } from "@uwanja/economy";
import { Matatu } from "@/games/nganya-rush/vehicles/Matatu";

/**
 * Garage pictures of each nganya, rendered from the same 3D model the game
 * uses. One hidden canvas renders the liveries one after another and keeps
 * each as an image, so the page holds a single WebGL context however many
 * cards it shows. Images are cached for the session.
 */

const cache = new Map<string, string>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useNganyaSnapshot(liveryId: string): string | null {
  return useSyncExternalStore(subscribe, () => cache.get(liveryId) ?? null, () => null);
}

function hasWebgl() {
  if (typeof document === "undefined") return false;
  try {
    const probe = document.createElement("canvas");
    return !!(probe.getContext("webgl2") ?? probe.getContext("webgl"));
  } catch {
    return false;
  }
}

export function NganyaSnapshotStudio({ liveryIds }: { liveryIds: string[] }) {
  const [ready, setReady] = useState(false);
  const [webgl] = useState(hasWebgl);
  // Re-render as each picture lands, to move on to the next livery.
  useSyncExternalStore(subscribe, () => cache.size, () => 0);
  const queue = liveryIds.filter((id) => !cache.has(id));
  const current = queue[0];

  useEffect(() => {
    let alive = true;
    // Livery art uses the display font; wait for it before painting.
    void document.fonts.ready.then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  if (!ready || !webgl || !current) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed top-0 -left-[2000px] h-[440px] w-[720px] opacity-0">
      <Canvas
        frameloop="demand"
        dpr={1.5}
        gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
        camera={{ fov: 26, position: [0, 3, 10] }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
      >
        <Studio key={current} liveryId={current} />
      </Canvas>
    </div>
  );
}

function Studio({ liveryId }: { liveryId: string }) {
  const bus = liveryStyle(liveryId).body === "bus";
  return (
    <>
      <hemisphereLight args={["#ffe9d6", "#2a2238", 1.1]} />
      <directionalLight position={[-6, 9, 7]} intensity={2.2} color="#fff4e6" />
      <directionalLight position={[7, 4, -6]} intensity={1.2} color="#9ec8ff" />
      <Environment frames={1} resolution={128}>
        <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[14, 14, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#ffb070" position={[-10, 2, 4]} rotation-y={Math.PI / 2} scale={[12, 4, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#7aa8ff" position={[10, 2, -4]} rotation-y={-Math.PI / 2} scale={[12, 4, 1]} />
      </Environment>
      {/* Three-quarter front view, the way nganya builders photograph their work. */}
      <group rotation-y={Math.PI * 0.78}>
        <Matatu livery={liveryId} seed={0} underglow />
      </group>
      <ContactShadows position={[0, 0.01, 0]} opacity={0.65} scale={16} blur={2.4} far={4} frames={1} />
      <Capture liveryId={liveryId} distance={bus ? 14 : 11} height={bus ? 1.3 : 1.0} />
    </>
  );
}

function Capture({ liveryId, distance, height }: { liveryId: string; distance: number; height: number }) {
  const { gl, camera, invalidate } = useThree();
  const [frames, setFrames] = useState(0);
  useEffect(() => {
    camera.position.set(0, distance * 0.24, distance);
    camera.lookAt(0, height, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, distance, height, invalidate]);
  useFrame(() => {
    // Give textures and the environment map a few frames to settle.
    if (frames < 4) {
      setFrames((f) => f + 1);
      invalidate();
      return;
    }
    if (cache.has(liveryId)) return;
    cache.set(liveryId, gl.domElement.toDataURL("image/webp", 0.92));
    emit();
  });
  return null;
}
