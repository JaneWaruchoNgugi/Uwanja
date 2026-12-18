"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { HATARI, createRng } from "@uwanja/game-sdk";
import type { QualitySettings } from "@/games/engine/PerformanceManager";
import { WorldContext, type WorldInfo } from "@/games/nganya-rush/environments/world";
import { Highway } from "@/games/nganya-rush/environments/Highway";
import { City } from "@/games/nganya-rush/environments/City";
import { Sky, SUN_DIR } from "@/games/nganya-rush/environments/Sky";
import { Landmarks } from "@/games/nganya-rush/environments/Landmarks";
import { Greenery } from "@/games/nganya-rush/environments/Greenery";
import { signTexture } from "@/games/nganya-rush/environments/textures";
import { Matatu } from "@/games/nganya-rush/vehicles/Matatu";
import { bodyFor, doorRect } from "@/games/nganya-rush/vehicles/bodies";
import { SHOWROOM_LIVERY_IDS, liveryStyle } from "@uwanja/economy";
import { Vehicle } from "@/games/nganya-rush/traffic/Traffic";
import { PAINT } from "@/games/nganya-rush/traffic/kinds";
import { Person, randomLook, type PersonHandle, type PersonLook } from "@/games/nganya-rush/passengers/Person";
import { PostFx } from "@/games/nganya-rush/effects/PostFx";
import { DRIVE, launch, matatuTelemetry, resetDrive, startCrash, stepDrive, type DriveEvent, type DriveState } from "./drive";
import type { HatariRound } from "./round";

/** The road is rebuilt from the start of every round, so it only needs to cover the longest one. */
export const HATARI_ROAD_LENGTH = 2400;
const STAGE_NAMES = ["Kencom", "Odeon", "Ngara", "Pangani", "Roysambu", "Githurai 45", "Kasarani", "Allsops"];
const MAX_CROWD = 6;

interface SceneProps {
  round: HatariRound;
  drive: DriveState;
  livery: string;
  quality: QualitySettings;
  onEvent: (e: DriveEvent) => void;
}

/**
 * Hatari's 3D view: the same Nairobi highway as Nganya Rush, with the
 * player's own matatu driving itself. The round object is the source of truth;
 * the scene only acts out its phases.
 */
export function HatariScene({ round, drive, livery, quality, onEvent }: SceneProps) {
  const world = useMemo<WorldInfo>(() => ({ length: HATARI_ROAD_LENGTH, seed: 254, quality }), [quality]);
  return (
    <Canvas
      shadows={quality.shadows ? "soft" : false}
      dpr={quality.dpr}
      gl={{ antialias: quality.antialias && !quality.bloom, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 58, near: 0.3, far: 1400, position: [8, 4, 8] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      aria-label="Hatari game view"
      data-testid="hatari-canvas"
    >
      <WorldContext value={world}>
        <color attach="background" args={["#3a2050"]} />
        <fogExp2 attach="fog" args={["#8a4a78", 0.0026]} />
        <hemisphereLight args={["#ffb79a", "#3a2a48", 1.3]} />
        <ambientLight intensity={0.3} color="#ffd9c0" />
        <directionalLight position={[8, 14, 30]} intensity={0.9} color="#c7b4ff" />
        <SunLight drive={drive} shadows={quality.shadows} mapSize={quality.shadowMapSize} />
        <Environment frames={1} resolution={128}>
          <color attach="background" args={["#4a2a62"]} />
          <Lightformer form="rect" intensity={2.6} color="#ff9a52" position={[-8, 1.5, -40]} scale={[80, 6, 1]} />
          <Lightformer form="rect" intensity={1.6} color="#ff5fa2" position={[30, 6, -30]} rotation-y={-0.8} scale={[50, 10, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#8a6cff" position={[0, 40, 0]} rotation-x={Math.PI / 2} scale={[80, 80, 1]} />
        </Environment>
        <Sky />
        <Landmarks />
        <Greenery />
        {/* The highway brings its colliders; nothing here is simulated by Rapier. */}
        <Physics paused>
          <Highway />
        </Physics>
        <City />
        <Director round={round} drive={drive} onEvent={onEvent} />
        <AutoMatatu drive={drive} livery={livery} />
        <TrafficCars drive={drive} quality={quality} />
        <Stages drive={drive} round={round} livery={livery} />
        <Wreckage drive={drive} />
        <DirectorCamera drive={drive} />
        <PostFx quality={quality} />
      </WorldContext>
    </Canvas>
  );
}

/** Keeps the drive in step with the round: park for betting, launch, crash. */
function Director({ round, drive, onEvent }: { round: HatariRound; drive: DriveState; onEvent: (e: DriveEvent) => void }) {
  const nonce = useRef(-1);
  useFrame((_, rawDt) => {
    const now = performance.now();
    if (round.phase === "betting" && round.nonce !== nonce.current) {
      nonce.current = round.nonce;
      resetDrive(drive);
    }
    if (round.phase === "running" && drive.mode === "parked") launch(drive);
    if (round.phase === "crashed" && (drive.mode === "driving" || drive.mode === "parked")) startCrash(drive);
    // Small fixed steps so a slow frame can't tunnel the matatu through the car it hits.
    const dt = Math.min(rawDt, 0.1);
    const steps = Math.ceil(dt / (1 / 60));
    for (let i = 0; i < steps; i++) {
      for (const e of stepDrive(drive, dt / steps, round.elapsed(now) / 1000)) onEvent(e);
    }
  });
  return null;
}

function AutoMatatu({ drive, livery }: { drive: DriveState; livery: string }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.position.set(drive.x, 0, -drive.d);
    g.rotation.y = drive.yaw;
    // Lean out of the drift, and rock on impact.
    if (body.current) body.current.rotation.z = drive.mode === "wreck" ? Math.sin(drive.yaw * 3) * 0.05 : -drive.yaw * 0.12;
  });
  const telemetry = useMemo(() => () => matatuTelemetry(drive), [drive]);
  const door = useMemo(() => () => drive.door, [drive]);
  return (
    <group ref={group}>
      <group ref={body}>
        <Matatu livery={livery} telemetry={telemetry} door={door} player seed={7} />
      </group>
    </group>
  );
}

function TrafficCars({ drive, quality }: { drive: DriveState; quality: QualitySettings }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  // Each nganya in traffic wears the next showroom skin in turn.
  const liveries = useMemo(() => {
    let m = 0;
    return drive.cars.map((c) => (c.kind === "matatu" ? SHOWROOM_LIVERY_IDS[m++ % SHOWROOM_LIVERY_IDS.length]! : ""));
  }, [drive]);
  useFrame(() => {
    drive.cars.forEach((c, i) => {
      const g = refs.current[i];
      if (!g) return;
      g.position.set(c.x, 0, -c.d);
      g.rotation.y = c.yaw;
    });
  });
  return (
    <>
      {drive.cars.map((c, i) => (
        <group
          key={i}
          ref={(g) => {
            refs.current[i] = g;
          }}
        >
          {c.kind === "matatu" ? (
            <Matatu livery={liveries[i]!} seed={i + 1} underglow={quality.preset !== "low"} />
          ) : (
            <Vehicle kind={c.kind} paint={PAINT[(i * 3) % PAINT.length]!} castShadow={quality.shadows} />
          )}
        </group>
      ))}
    </>
  );
}

interface CrowdMember {
  look: PersonLook;
  dx: number;
  dz: number;
  /** Place in the boarding queue: nearest the door goes first. */
  order: number;
  phase: number;
  waves: boolean;
}

/** Walking pace to the door, m/s, and the time to climb the step. */
const WALK_SPEED = 1.5;
const STEP_S = 0.55;

/**
 * Stage shelters with people waiting. The matatu pulls up with its sliding
 * door beside them, the door opens, and they queue to it and climb in one by
 * one. At the first stage this happens while bets are open.
 */
function Stages({ drive, round, livery }: { drive: DriveState; round: HatariRound; livery: string }) {
  const signs = useMemo(() => STAGE_NAMES.map((n) => signTexture(n.toUpperCase(), { sub: "MATATU STAGE", bg: "#0c3b1f", border: "#ffc928" })), []);
  useEffect(() => () => signs.forEach((t) => t.dispose()), [signs]);
  const crowds = useMemo<CrowdMember[][]>(() => {
    const rng = createRng(9);
    return drive.stages.map(() => {
      const group = Array.from({ length: MAX_CROWD }, (_, k) => ({
        look: randomLook(rng),
        dx: (rng() - 0.5) * 1.2,
        dz: (k - MAX_CROWD / 2) * 0.8 + (rng() - 0.5) * 0.3,
        order: 0,
        phase: rng() * 40,
        waves: rng() < 0.5,
      }));
      return group;
    });
  }, [drive]);
  // Where the door is on this matatu, from its body.
  const doorAt = useMemo(() => {
    const b = bodyFor(liveryStyle(livery).body);
    const d = doorRect(b);
    return { halfW: b.width / 2, z: b.length / 2 - (d.u0 + d.u1) / 2 };
  }, [livery]);
  const slots = useRef<(THREE.Group | null)[]>([]);
  const people = useRef<(PersonHandle | null)[][]>(drive.stages.map(() => []));
  /** When each stage's group started walking to the door. */
  const boardingSince = useRef<number[]>(drive.stages.map(() => -1));
  const signRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const stageName = useRef<number[]>(drive.stages.map((_, i) => i));
  const lastD = useRef<number[]>(drive.stages.map(() => NaN));

  useFrame((state) => {
    const now = performance.now();
    const t = state.clock.elapsedTime;
    // Kerbside door, from outside: where people queue, and where they end up inside.
    const doorX = drive.x - doorAt.halfW;
    const doorZ = -drive.d + doorAt.z;
    drive.stages.forEach((st, i) => {
      const slot = slots.current[i];
      if (!slot) return;
      slot.position.z = -st.d;
      // A recycled stage gets a new name.
      if (st.d !== lastD.current[i]) {
        if (!Number.isNaN(lastD.current[i]!)) stageName.current[i] = (stageName.current[i]! + drive.stages.length) % STAGE_NAMES.length;
        lastD.current[i] = st.d;
        boardingSince.current[i] = -1;
        const m = signRefs.current[i];
        if (m) {
          m.map = signs[stageName.current[i]!]!;
          m.emissiveMap = m.map;
          m.needsUpdate = true;
        }
      }
      // Queue order: whoever stands nearest the door goes first.
      crowds[i]!
        .slice(0, st.waiting)
        .sort((a, b) => Math.abs(a.dz - doorAt.z) - Math.abs(b.dz - doorAt.z))
        .forEach((m, k) => (m.order = k));
      if (st.boarded && boardingSince.current[i]! < 0) boardingSince.current[i] = now;

      const near = st.d - drive.d;
      const inRange = near > -60 && near < 220;
      // The first stage boards across the betting countdown.
      const firstStageBoarding = i === 0 && drive.mode === "parked";
      let base = -1;
      let gap = 620;
      if (firstStageBoarding && round.phase === "betting") {
        base = round.bettingEnds - HATARI.bettingMs + 700;
        gap = Math.max(450, (HATARI.bettingMs - 3800) / Math.max(1, st.waiting - 1));
      } else if (!firstStageBoarding && st.boarded && boardingSince.current[i]! >= 0) base = boardingSince.current[i]! + 450;
      // People still outside when the matatu moves off are left behind out of shot.
      const left = st.boarded && (i === 0 ? drive.mode !== "parked" : Math.abs(st.d - drive.d) > 2.5);

      people.current[i]!.forEach((p, k) => {
        if (!p?.group) return;
        const m = crowds[i]![k]!;
        const home = { x: DRIVE.stageX + m.dx, z: -st.d + m.dz };
        p.group.visible = inRange && k < st.waiting && !left;
        if (!p.group.visible) return;
        const sinceStart = base < 0 ? -1 : (now - (base + m.order * gap)) / 1000;
        const ax = doorX - 0.45;
        const dist = Math.hypot(ax - home.x, doorZ - home.z);
        const walkS = dist / WALK_SPEED;
        if (sinceStart < 0) {
          // Waiting: some wave at the matatu as it comes in.
          p.group.position.set(home.x, 0, home.z);
          p.group.rotation.y = Math.PI / 2;
          const wave = m.waves && Math.abs(near) < 90 && !st.boarded && drive.door < 0.5 ? 1 : 0;
          p.pose(t * 7 + m.phase, 0, wave);
        } else if (sinceStart < walkS) {
          const k01 = sinceStart / walkS;
          p.group.position.set(home.x + (ax - home.x) * k01, 0, home.z + (doorZ - home.z) * k01);
          p.group.rotation.y = Math.atan2(ax - home.x, doorZ - home.z);
          p.pose(sinceStart * WALK_SPEED * 4.2 + m.phase, Math.min(1, sinceStart * 4, (walkS - sinceStart) * 5 + 0.4), 0);
        } else if (sinceStart < walkS + STEP_S) {
          // Up the step and in through the door.
          const k01 = (sinceStart - walkS) / STEP_S;
          p.group.position.set(ax + k01 * 1.0, Math.min(1, k01 * 2) * 0.36, doorZ);
          p.group.rotation.y = Math.PI / 2;
          p.pose(sinceStart * WALK_SPEED * 4.2 + m.phase, 0.7, 0);
        } else p.group.visible = false;
      });
    });
  });

  return (
    <>
      {drive.stages.map((st, i) => (
        <group key={i}>
          <group
            ref={(g) => {
              slots.current[i] = g;
            }}
            position={[0, 0, -st.d]}
          >
            <mesh rotation-x={-Math.PI / 2} position={[DRIVE.stageX, 0.05, 0]}>
              <ringGeometry args={[1.6, 1.85, 40]} />
              <meshBasicMaterial color="#ffc928" transparent opacity={0.9} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
            <group position={[-11.7, 0, 0]}>
              <mesh position={[0, 2.9, 0]}>
                <boxGeometry args={[2.4, 0.18, 6.5]} />
                <meshStandardMaterial color="#1f6b3a" roughness={0.6} />
              </mesh>
              {[-2.9, 2.9].map((z) => (
                <mesh key={z} position={[-0.9, 1.45, z]}>
                  <boxGeometry args={[0.14, 2.9, 0.14]} />
                  <meshStandardMaterial color="#c9ccd1" metalness={0.8} roughness={0.3} />
                </mesh>
              ))}
              <mesh position={[0.2, 3.55, 0]} rotation-y={Math.PI / 2}>
                <planeGeometry args={[3.4, 0.85]} />
                <meshStandardMaterial
                  ref={(m) => {
                    signRefs.current[i] = m;
                  }}
                  map={signs[i % signs.length]}
                  emissiveMap={signs[i % signs.length]}
                  emissive="#ffffff"
                  emissiveIntensity={0.9}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          </group>
          {crowds[i]!.map((m, k) => (
            <Person
              key={k}
              look={m.look}
              position={[DRIVE.stageX + m.dx, 0, -st.d + m.dz]}
              rotationY={Math.PI / 2}
              ref={(h) => {
                people.current[i]![k] = h;
              }}
            />
          ))}
        </group>
      ))}
    </>
  );
}

const SPARKS = 90;

/** Sparks, smoke and broken glass where the matatu hits. */
function Wreckage({ drive }: { drive: DriveState }) {
  const points = useRef<THREE.Points>(null);
  const smoke = useRef<THREE.Group>(null);
  const state = useMemo(
    () => ({
      pos: new Float32Array(SPARKS * 3),
      vel: new Float32Array(SPARKS * 3),
      age: 99,
      wasWreck: false,
    }),
    [],
  );
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(state.pos, 3));
    return g;
  }, [state]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const wreck = drive.mode === "wreck";
    if (wreck && !state.wasWreck) {
      // Burst from the impact point.
      const v = drive.cars[drive.victim];
      const cx = v ? (drive.x + v.x) / 2 : drive.x;
      const cz = v ? -(drive.d + v.d) / 2 : -drive.d - 2;
      for (let i = 0; i < SPARKS; i++) {
        state.pos.set([cx, 1 + Math.random(), cz], i * 3);
        const a = Math.random() * Math.PI * 2;
        const s = 4 + Math.random() * 10;
        state.vel.set([Math.cos(a) * s, 3 + Math.random() * 7, Math.sin(a) * s - 6], i * 3);
      }
      state.age = 0;
      smoke.current?.position.set(cx, 0.8, cz);
    }
    state.wasWreck = wreck;
    state.age += dt;
    const p = points.current;
    if (!p) return;
    p.visible = state.age < 1.6;
    if (p.visible) {
      for (let i = 0; i < SPARKS; i++) {
        state.vel[i * 3 + 1]! -= 18 * dt;
        for (let k = 0; k < 3; k++) state.pos[i * 3 + k]! += state.vel[i * 3 + k]! * dt;
        if (state.pos[i * 3 + 1]! < 0.05) {
          state.pos[i * 3 + 1] = 0.05;
          state.vel[i * 3 + 1] = -state.vel[i * 3 + 1]! * 0.3;
        }
      }
      geometry.attributes.position!.needsUpdate = true;
      (p.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - state.age / 1.6);
    }
    const sm = smoke.current;
    if (sm) {
      sm.visible = wreck;
      sm.children.forEach((c, i) => {
        const life = (state.age * 0.5 + i / sm.children.length) % 1;
        c.position.set(Math.sin(i * 2.3) * 1.2, life * 5, Math.cos(i * 1.7) * 1.2);
        c.scale.setScalar(0.8 + life * 2.6);
        ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - life);
      });
    }
  });

  return (
    <>
      <points ref={points} geometry={geometry} visible={false} frustumCulled={false}>
        <pointsMaterial color="#ffb347" size={0.22} transparent toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      <group ref={smoke} visible={false}>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.6, 10, 8]} />
            <meshBasicMaterial color="#3b3540" transparent opacity={0.3} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}

/**
 * Camera: circles the matatu while bets are open, chases it during the
 * round, and pulls up beside the wreck after the crash.
 */
function DirectorCamera({ drive }: { drive: DriveState }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const v = useMemo(() => ({ want: new THREE.Vector3(), look: new THREE.Vector3(), lookNow: new THREE.Vector3(0, 1.4, -10), shake: 0, wasWreck: false, orbit: 0 }), []);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.12);
    const z = -drive.d;
    const speed01 = Math.min(1, drive.speed / DRIVE.cruise);
    if (drive.mode === "parked") {
      // Front-left three-quarter view: the nose, the kerbside door and the queue boarding.
      v.orbit += dt * 0.2;
      const a = 2.8 + Math.sin(v.orbit) * 0.22;
      v.want.set(drive.x - Math.sin(a) * 13, 5, z + Math.cos(a) * 13);
      v.look.set(drive.x - 1.5, 1.4, z);
    } else if (drive.mode === "wreck") {
      if (!v.wasWreck) v.shake = 1;
      v.want.set(drive.x + 7, 4.5, z + 9);
      v.look.set(drive.x, 1, z - 3);
    } else {
      const back = 8 + speed01 * 1.5;
      v.want.set(drive.x * 0.85 + Math.sin(drive.yaw) * 2, 3.8 + speed01 * 0.4, z + back);
      v.look.set(drive.x * 0.8, 1.2, z - 14);
    }
    v.wasWreck = drive.mode === "wreck";
    camera.position.lerp(v.want, 1 - Math.exp(-(drive.mode === "parked" ? 2 : 6) * dt));
    // Never fall far behind at speed.
    if (drive.mode !== "parked" && camera.position.z - z > 14) camera.position.z = z + 14;
    v.lookNow.lerp(v.look, 1 - Math.exp(-8 * dt));
    if (v.shake > 0.01) {
      camera.position.x += (Math.random() - 0.5) * v.shake * 0.6;
      camera.position.y += (Math.random() - 0.5) * v.shake * 0.6;
      v.shake *= Math.exp(-4 * dt);
    }
    camera.lookAt(v.lookNow);
    const fov = 58 + speed01 * 16;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-3 * dt));
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

function SunLight({ drive, shadows, mapSize }: { drive: DriveState; shadows: boolean; mapSize: number }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    target.position.set(0, 0, -drive.d - 20);
    l.position.set(SUN_DIR.x * 70, 26, -drive.d + SUN_DIR.z * 70);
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
