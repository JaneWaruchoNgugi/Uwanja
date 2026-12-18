"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import type { QualitySettings } from "@/games/engine/PerformanceManager";
import { RuntimeContext, useRuntime } from "../context";
import type { NganyaRuntime } from "../runtime";
import { Highway } from "../environments/Highway";
import { City } from "../environments/City";
import { Sky, SUN_DIR } from "../environments/Sky";
import { Landmarks } from "../environments/Landmarks";
import { Greenery } from "../environments/Greenery";
import { WorldContext, type WorldInfo } from "../environments/world";
import { PlayerMatatu } from "../vehicles/PlayerMatatu";
import { Traffic } from "../traffic/Traffic";
import { Stops } from "../passengers/Stops";
import { BeatGates, Coins, DriftZones, FinishLine } from "./Track";
import { ChaseCamera } from "./ChaseCamera";
import { Ghosts } from "./Ghosts";
import { PostFx } from "../effects/PostFx";

interface SceneProps {
  rt: NganyaRuntime;
  quality: QualitySettings;
  paused: boolean;
  player: { uid: string; username: string } | null;
  onCountdownDone: () => void;
}

export function NganyaScene({ rt, quality, paused, player, onCountdownDone }: SceneProps) {
  const world = useMemo<WorldInfo>(() => ({ length: rt.layout.length, seed: rt.layout.seed, quality: rt.quality }), [rt]);
  return (
    <Canvas
      shadows={quality.shadows ? "soft" : false}
      dpr={quality.dpr}
      gl={{ antialias: quality.antialias && !quality.bloom, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 62, near: 0.3, far: 1400, position: [0, 4, 9] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      aria-label="Nganya Rush game view"
      data-testid="nganya-canvas"
    >
      <RuntimeContext value={rt}>
        <WorldContext value={world}>
        <color attach="background" args={["#3a2050"]} />
        <fogExp2 attach="fog" args={["#8a4a78", 0.0026]} />
        <hemisphereLight args={["#ffb79a", "#3a2a48", 1.3]} />
        <ambientLight intensity={0.3} color="#ffd9c0" />
        {/* Fill from behind the camera so the back of the matatu reads. */}
        <directionalLight position={[8, 14, 30]} intensity={0.9} color="#c7b4ff" />
        <SunLight shadows={quality.shadows} mapSize={quality.shadowMapSize} />
        <Environment frames={1} resolution={128}>
          <color attach="background" args={["#4a2a62"]} />
          {/* Sunset sky reflected in the wet road and the paintwork. */}
          <Lightformer form="rect" intensity={2.6} color="#ff9a52" position={[-8, 1.5, -40]} scale={[80, 6, 1]} />
          <Lightformer form="rect" intensity={1.6} color="#ff5fa2" position={[30, 6, -30]} rotation-y={-0.8} scale={[50, 10, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#8a6cff" position={[0, 40, 0]} rotation-x={Math.PI / 2} scale={[80, 80, 1]} />
          <Lightformer form="circle" intensity={5} color="#ffd9a0" position={[-12, 4, -45]} scale={6} />
        </Environment>
        <Sky />
        <Landmarks />
        <Greenery />
        <Physics timeStep={1 / 60} paused={paused} interpolate updatePriority={-50} gravity={[0, -20, 0]}>
          <Highway />
          <PlayerMatatu />
          <Traffic />
        </Physics>
        <City />
        <Coins />
        <BeatGates />
        <DriftZones />
        <FinishLine />
        <Stops />
        {player && <Ghosts uid={player.uid} username={player.username} />}
        <ChaseCamera />
        <Director onCountdownDone={onCountdownDone} />
        <PostFx quality={quality} />
        </WorldContext>
      </RuntimeContext>
    </Canvas>
  );
}

/** Low sunset sun that travels with the car so its shadow camera stays small and sharp. */
function SunLight({ shadows, mapSize }: { shadows: boolean; mapSize: number }) {
  const rt = useRuntime();
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    target.position.set(0, 0, rt.car.z - 20);
    l.position.set(SUN_DIR.x * 70, 26, rt.car.z + SUN_DIR.z * 70);
    l.target = target;
    target.updateMatrixWorld();
  });
  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={light}
        color="#ffc08a"
        intensity={2.2}
        castShadow={shadows}
        shadow-mapSize={[mapSize, mapSize]}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={50}
        shadow-camera-bottom={-50}
        shadow-camera-near={10}
        shadow-camera-far={140}
        shadow-bias={-0.0004}
      />
    </>
  );
}

/** Per-frame bookkeeping: countdown, engine audio and the throttled HUD snapshot. */
function Director({ onCountdownDone }: { onCountdownDone: () => void }) {
  const rt = useRuntime();
  const last = useRef(0);
  useFrame(() => {
    const now = performance.now();
    if (rt.phase === "countdown" && now >= rt.countdownEnds) onCountdownDone();
    if (rt.audio && rt.phase !== "paused") rt.audio.updateEngine(Math.max(0, rt.car.speed), rt.input.throttle, Math.min(1, Math.abs(rt.car.slip) / 6));
    if (now - last.current > 80) {
      last.current = now;
      rt.publish(now);
    }
  });
  return null;
}
