"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import * as THREE from "three";
import type { QualitySettings } from "@/games/engine/PerformanceManager";
import { RuntimeContext, useRuntime } from "../context";
import type { NganyaRuntime } from "../runtime";
import { Highway } from "../environments/Highway";
import { City } from "../environments/City";
import { Sky } from "../environments/Sky";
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
  return (
    <Canvas
      shadows={quality.shadows ? "soft" : false}
      dpr={quality.dpr}
      gl={{ antialias: quality.antialias && !quality.bloom, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 62, near: 0.3, far: 1400, position: [0, 4, 9] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.1;
      }}
      aria-label="Nganya Rush game view"
      data-testid="nganya-canvas"
    >
      <RuntimeContext value={rt}>
        <color attach="background" args={["#0b0718"]} />
        <fogExp2 attach="fog" args={["#2a1840", 0.0028]} />
        <hemisphereLight args={["#9d86f0", "#2a2230", 1.25]} />
        <ambientLight intensity={0.35} color="#ffe6cc" />
        <Moonlight shadows={quality.shadows} mapSize={quality.shadowMapSize} />
        <Sky />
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
      </RuntimeContext>
    </Canvas>
  );
}

/** Moonlight that travels with the car so its shadow camera stays small and sharp. */
function Moonlight({ shadows, mapSize }: { shadows: boolean; mapSize: number }) {
  const rt = useRuntime();
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    target.position.set(0, 0, rt.car.z - 20);
    l.position.set(-30, 60, rt.car.z + 10);
    l.target = target;
    target.updateMatrixWorld();
  });
  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={light}
        color="#b8c4ff"
        intensity={1.3}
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
