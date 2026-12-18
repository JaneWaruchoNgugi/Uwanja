"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { liveryStyle } from "@uwanja/economy";
import { glowTexture } from "../environments/textures";
import { bodyFor, doorRect, type BodySpec } from "./bodies";
import { detailLevel, doorwayTexture, emojiVisorTexture, noseTexture, rearTexture, sideTexture, windscreenStripTexture } from "./nganyaArt";

/** Van dimensions, kept for callers that only need a typical matatu size. */
export const MATATU = { width: 2.0, height: 2.2, length: 5.0, wheelRadius: 0.36, rideHeight: 0.0 } as const;

/** Collision box for a livery's body: vans and the bigger buses differ. */
export function matatuDims(livery: string) {
  const b = bodyFor(liveryStyle(livery).body);
  return { width: b.width + 0.1, height: b.height, length: noseU(b) + 0.15 };
}

/** The side outline with wheel arches cut into the bottom edge. */
function withArches(b: BodySpec): [number, number][] {
  const out: [number, number][] = [...b.profile];
  const R = b.wheelRadius + 0.07;
  for (const u of [...b.axles].sort((x, y) => y - x)) {
    for (let k = 0; k <= 10; k++) {
      const t = (k / 10) * Math.PI;
      out.push([u + R * Math.cos(t), Math.max(b.floor, b.wheelRadius + R * Math.sin(t) - 0.04)]);
    }
  }
  return out;
}

function noseU(b: BodySpec) {
  return Math.max(...b.profile.map((p) => p[0]));
}

interface MatatuProps {
  livery: string;
  /** Translucent rendering for ghost players. */
  ghost?: boolean;
  /** Called every frame to read live state (brake lights, wheel spin, drift glow). */
  telemetry?: () => { speed: number; braking: boolean; drifting: boolean; steer: number; boosting?: boolean };
  underglow?: boolean;
  /** The player's own nganya: nitro flames. */
  player?: boolean;
  /** Varies the art between matatus that share a livery. */
  seed?: number;
  /**
   * How far the kerbside sliding door is open, 0 shut to 1 fully back, read
   * every frame. Without it the door is painted on and never moves.
   */
  door?: () => number;
}

/**
 * A Kenyan nganya: a 14-seat van or a 33-seat bus extruded from its side
 * profile, wrapped in canvas-painted art on both sides, the rear and the
 * nose. What it carries follows the livery's tier: everyday matatus are plain,
 * rare ones get a body kit and candy paint, epic ones murals, chrome rims and
 * a roof sound system, legendary ones roof light bars and an emoji LED visor.
 * Origin sits on the road, facing -Z.
 */
export function Matatu({ livery, ghost = false, telemetry, underglow = true, player = false, seed = 0, door }: MatatuProps) {
  const style = liveryStyle(livery);
  const body = bodyFor(style.body);
  const level = detailLevel(style);
  const wheels = useRef<THREE.Group[]>([]);
  const front = useRef<THREE.Group[]>([]);
  const brakeMat = useRef<THREE.MeshStandardMaterial>(null);
  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  const flames = useRef<THREE.Group>(null);
  const leds = useRef<THREE.InstancedMesh>(null);
  const doorPanel = useRef<THREE.Group>(null);
  const doorway = useRef<THREE.Mesh>(null);
  const hasDoor = !!door;

  const L = noseU(body);
  const W = body.width;

  const a = useMemo(() => {
    const disposables: { dispose(): void }[] = [];
    const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);
    const ghostOpts = ghost ? { transparent: true, opacity: 0.42, depthWrite: false } : {};
    const std = (p: THREE.MeshStandardMaterialParameters) => keep(new THREE.MeshStandardMaterial({ ...p, ...ghostOpts }));

    // Body shell from the side profile.
    const outline = withArches(body);
    const shape = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
    const shell = keep(new THREE.ExtrudeGeometry(shape, { depth: W - 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.05, bevelSegments: 2, curveSegments: 4 }));
    shell.rotateY(Math.PI / 2).translate(-(W - 0.06) / 2, 0, L / 2);

    // Side skins: separate shapes so the art reads correctly from both sides.
    const right = keep(new THREE.ShapeGeometry(shape));
    right.rotateY(Math.PI / 2).translate(W / 2 + 0.005, 0, L / 2);
    const mirrored = new THREE.Shape(
      [...outline].reverse().map(([u, v]) => new THREE.Vector2(L - u, v)),
    );
    const left = keep(new THREE.ShapeGeometry(mirrored));
    left.rotateY(-Math.PI / 2).translate(-W / 2 - 0.005, 0, -L / 2);
    const sideOpts = (t: THREE.Texture) => {
      t.repeat.set(1 / body.length, 1 / body.height);
      return t;
    };
    const rightTex = keep(sideOpts(sideTexture(style, body, false, seed + livery.length)));
    const leftTex = keep(sideOpts(sideTexture(style, body, true, seed + livery.length)));
    const paintParams = { roughness: level >= 1 ? 0.28 : 0.45, metalness: level >= 1 ? 0.35 : 0.2, envMapIntensity: 1.1 };
    const rightMat = std({ map: rightTex, ...paintParams });
    const leftMat = std({ map: leftTex, ...paintParams });
    const paint = std({ color: style.base, ...paintParams });

    const rearTex = keep(rearTexture(style, body, seed + 3));
    const rearMat = std({ map: rearTex, ...paintParams });
    const noseTex = keep(noseTexture(style, body));
    const noseMat = std({ map: noseTex, ...paintParams });
    const glass = std({ color: "#0b1018", roughness: 0.06, metalness: 0.7, envMapIntensity: 1.2 });
    const stripTex = keep(windscreenStripTexture(style));
    const strip = std({ map: stripTex, emissiveMap: stripTex, emissive: new THREE.Color("#ffffff"), emissiveIntensity: style.visorText ? 1.1 : 0.25 });
    const chrome = std({ color: "#e6eaef", roughness: 0.12, metalness: 1 });
    const black = std({ color: "#111216", roughness: 0.6, metalness: 0.3 });
    const accent = std({ color: style.accents[0], roughness: 0.3, metalness: 0.4 });
    const tyre = std({ color: "#121212", roughness: 0.9 });
    const rim = style.rims === "chrome" ? chrome : std({ color: "#2b2d33", roughness: 0.5, metalness: 0.6 });
    const whitewall = std({ color: "#f4f4f4", roughness: 0.6 });
    const led = std({ color: style.glow, emissive: new THREE.Color(style.glow), emissiveIntensity: 2.4, toneMapped: false });
    const head = std({ color: "#ffffff", emissive: new THREE.Color("#fff4d6"), emissiveIntensity: 3, toneMapped: false });
    const ledWhite = std({ color: "#ffffff", emissive: new THREE.Color("#e9f4ff"), emissiveIntensity: 3, toneMapped: false });
    const speakerBox = std({ color: "#16161c", roughness: 0.5, metalness: 0.3 });
    const visorTex = style.emojiVisor ? keep(emojiVisorTexture(seed)) : null;
    const visor = visorTex ? std({ map: visorTex, emissiveMap: visorTex, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 1.6, toneMapped: false }) : null;
    const glowTex = keep(glowTexture());
    const flameMat = keep(new THREE.MeshBasicMaterial({ color: "#5ef2ff", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));

    const wheel = keep(new THREE.CylinderGeometry(body.wheelRadius, body.wheelRadius, 0.3, 24).rotateZ(Math.PI / 2));
    const hub = keep(new THREE.CylinderGeometry(body.wheelRadius * 0.62, body.wheelRadius * 0.62, 0.32, 18).rotateZ(Math.PI / 2));
    const ring = keep(new THREE.TorusGeometry(body.wheelRadius * 0.8, body.wheelRadius * 0.08, 6, 24).rotateY(Math.PI / 2));
    const box = keep(new THREE.BoxGeometry(1, 1, 1));
    const plane = keep(new THREE.PlaneGeometry(1, 1));
    const flat = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    const cone = keep(new THREE.CylinderGeometry(1, 0.6, 0.1, 16));
    const flame = keep(new THREE.ConeGeometry(0.16, 1.1, 12, 1, true));
    const ledDot = keep(new THREE.BoxGeometry(0.09, 0.07, 0.05));

    // Kerbside sliding door: a panel cut from the left skin, so its art lines up
    // with the body around it, and the lit interior behind it.
    let doorGeo: THREE.PlaneGeometry | null = null;
    let doorwayGeo: THREE.PlaneGeometry | null = null;
    let doorwayMat: THREE.MeshStandardMaterial | null = null;
    if (hasDoor) {
      const d = doorRect(body);
      doorGeo = keep(new THREE.PlaneGeometry(d.u1 - d.u0, d.v1 - d.v0));
      // Profile-unit UVs (s = L - u across, v up), as on the left skin.
      const uv = doorGeo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) > 0.5 ? L - d.u0 : L - d.u1, uv.getY(i) > 0.5 ? d.v1 : d.v0);
      uv.needsUpdate = true;
      doorGeo.rotateY(-Math.PI / 2);
      doorwayGeo = keep(new THREE.PlaneGeometry(d.u1 - d.u0, d.v1 - d.v0).rotateY(-Math.PI / 2));
      const t = keep(doorwayTexture(style));
      doorwayMat = std({ map: t, emissiveMap: t, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.35, roughness: 0.8 });
    }

    return {
      disposables,
      shell,
      right,
      left,
      rightMat,
      leftMat,
      paint,
      rearMat,
      noseMat,
      glass,
      strip,
      chrome,
      black,
      accent,
      tyre,
      rim,
      whitewall,
      led,
      head,
      ledWhite,
      speakerBox,
      visor,
      glowTex,
      flameMat,
      wheel,
      hub,
      ring,
      box,
      plane,
      flat,
      cone,
      flame,
      ledDot,
      doorGeo,
      doorwayGeo,
      doorwayMat,
    };
  }, [style, body, livery, ghost, seed, level, L, W, hasDoor]);

  useEffect(() => () => a.disposables.forEach((d) => d.dispose()), [a]);

  // Roof LED bar dots for legendary buses.
  const ledSpots = useMemo(() => {
    if (!style.lightBars) return [];
    const out: [number, number, number][] = [];
    const top = body.height + 0.12;
    for (const zu of [L - 0.35, L * 0.55]) for (let k = 0; k < 14; k++) out.push([-W / 2 + 0.15 + (k / 13) * (W - 0.3), top, L / 2 - zu]);
    return out;
  }, [style.lightBars, body.height, L, W]);
  useLayoutEffect(() => {
    const m = leds.current;
    if (!m) return;
    const t = new THREE.Matrix4();
    ledSpots.forEach((p, i) => m.setMatrixAt(i, t.makeTranslation(p[0], p[1], p[2])));
    m.instanceMatrix.needsUpdate = true;
  }, [ledSpots]);

  const dr = doorRect(body);
  const doorW = dr.u1 - dr.u0;
  const doorZ = L / 2 - (dr.u0 + dr.u1) / 2;

  useFrame((state, dt) => {
    if (door && doorPanel.current) {
      // Pops out from the body first, then slides back along its rail.
      const k = Math.max(0, Math.min(1, door()));
      const out = Math.min(1, k / 0.22);
      const slide = Math.max(0, (k - 0.22) / 0.78);
      const eased = slide * slide * (3 - 2 * slide);
      doorPanel.current.position.set(-W / 2 - 0.012 - out * 0.075, (dr.v0 + dr.v1) / 2, doorZ + eased * doorW * 0.94);
      if (doorway.current) doorway.current.visible = k > 0.005;
    }
    if (!telemetry) return;
    const s = telemetry();
    const spin = (s.speed / body.wheelRadius) * dt;
    for (const w of wheels.current) if (w) w.rotation.x -= spin;
    for (const w of front.current) if (w) w.rotation.y = -s.steer * 0.35;
    if (brakeMat.current) brakeMat.current.emissiveIntensity = s.braking ? 4 : 1.2;
    if (glowMat.current) glowMat.current.opacity = s.drifting || s.boosting ? 1 : 0.7;
    if (flames.current) {
      flames.current.visible = !!s.boosting;
      if (s.boosting) flames.current.scale.set(1, 1, 0.8 + Math.random() * 0.5);
    }
    if (leds.current) (leds.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 2 + Math.sin(state.clock.elapsedTime * 6) * 0.8;
  });

  const z = (u: number) => L / 2 - u;
  const [ws, wb] = body.windscreen;
  const wsMid = new THREE.Vector3(0, (ws[1] + wb[1]) / 2, z((ws[0] + wb[0]) / 2));
  const wsLen = Math.hypot(wb[0] - ws[0], wb[1] - ws[1]);
  // Outward normal of the windscreen (forward and up).
  const wsNormal = new THREE.Vector3(0, wb[0] - ws[0], -(ws[1] - wb[1])).normalize();
  // Face the glass along that normal in the matatu's own space. (lookAt works in world
  // space, so it tilted the glass into the body whenever the matatu was moved or turned.)
  // Local X runs to the viewer's right (the matatu's -X) and local Y up the glass, so the
  // strip sits at the top and reads the right way round.
  const wsUp = new THREE.Vector3(0, -wsNormal.z, wsNormal.y);
  const wsQuat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), wsUp, wsNormal));
  const rearTop = body.profile[1]![1];
  const hw = W / 2;
  const sill = body.floor + 0.08;
  const isBus = body.kind === "bus";
  const ghostCast = !ghost;

  return (
    <group>
      <mesh geometry={a.shell} material={a.paint} castShadow={ghostCast} receiveShadow />
      <mesh geometry={a.right} material={a.rightMat} />
      <mesh geometry={a.left} material={a.leftMat} />
      {a.doorGeo && a.doorwayGeo && a.doorwayMat && (
        <>
          <mesh ref={doorway} geometry={a.doorwayGeo} material={a.doorwayMat} position={[-W / 2 - 0.008, (dr.v0 + dr.v1) / 2, doorZ]} visible={false} />
          <group ref={doorPanel} position={[-W / 2 - 0.012, (dr.v0 + dr.v1) / 2, doorZ]}>
            <mesh geometry={a.doorGeo} material={a.leftMat} />
            {/* The panel's edge and its runner, seen once it stands off the body. */}
            <mesh geometry={a.box} material={a.black} position={[0.03, 0, 0]} scale={[0.05, dr.v1 - dr.v0 - 0.02, doorW - 0.02]} />
          </group>
        </>
      )}
      {/* Rear panel and nose. */}
      <mesh geometry={a.plane} material={a.rearMat} position={[0, (rearTop + body.floor) / 2, L / 2 + 0.075]} scale={[W - 0.04, rearTop - body.floor, 1]} />
      <mesh geometry={a.plane} material={a.noseMat} position={[0, (body.nose.v0 + body.nose.v1) / 2, -L / 2 - 0.075]} rotation-y={Math.PI} scale={[W - 0.04, body.nose.v1 - body.nose.v0, 1]} />
      {/* Windscreen with its sticker strip. */}
      <group position={wsMid.toArray()} quaternion={wsQuat}>
        <mesh geometry={a.plane} material={a.glass} position={[0, 0, 0.074]} scale={[W - 0.22, wsLen - 0.06, 1]} />
        {/* A lit name visor is deeper than a sticker strip. */}
        <mesh geometry={a.plane} material={a.strip} position={[0, wsLen / 2 - (style.visorText ? 0.19 : 0.13), 0.084]} scale={[W - 0.26, style.visorText ? 0.28 : 0.16, 1]} />
      </group>

      {/* Bumpers: chrome from epic up. */}
      <mesh geometry={a.box} material={level >= 2 ? a.chrome : a.black} position={[0, body.floor + 0.08, -L / 2 - 0.08]} scale={[W + 0.04, 0.2, 0.18]} />
      <mesh geometry={a.box} material={level >= 2 ? a.chrome : a.black} position={[0, body.floor + 0.08, L / 2 + 0.1]} scale={[W + 0.04, 0.18, 0.2]} />

      {/* Lights. */}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh geometry={a.box} material={a.head} position={[sx * (hw - 0.3), body.nose.v1 - 0.12, -L / 2 - 0.05]} scale={[0.38, 0.16, 0.05]} />
          <mesh geometry={a.box} position={[sx * (hw - 0.12), (rearTop + body.floor) / 2 - 0.25, L / 2 + 0.06]} scale={[0.16, (rearTop - body.floor) * 0.38, 0.05]}>
            <meshStandardMaterial ref={sx === 1 ? brakeMat : undefined} color="#5a0008" emissive="#ff1a2e" emissiveIntensity={1.2} toneMapped={false} transparent={ghost} opacity={ghost ? 0.42 : 1} />
          </mesh>
          {/* Side mirrors (on arms for the bus). */}
          <mesh geometry={a.box} material={a.black} position={[sx * (hw + (isBus ? 0.28 : 0.12)), isBus ? 2.3 : 1.55, -L / 2 + (isBus ? -0.15 : 0.95)]} scale={[0.08, isBus ? 0.4 : 0.2, 0.16]} />
        </group>
      ))}

      {/* Body kit: side skirts, roof spoiler, front lip. */}
      {level >= 1 && (
        <>
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={a.box} material={a.accent} position={[sx * (hw + 0.02), sill - 0.02, 0]} scale={[0.06, 0.14, L * 0.62]} />
          ))}
          <mesh geometry={a.box} material={a.accent} position={[0, rearTop + 0.06, L / 2 - 0.05]} scale={[W - 0.1, 0.06, 0.32]} />
          <mesh geometry={a.box} material={a.accent} position={[0, body.floor - 0.03, -L / 2 - 0.1]} scale={[W - 0.1, 0.05, 0.22]} />
        </>
      )}

      {/* Roof: rack on vans; LED edge strips from rare up. */}
      {!isBus &&
        [-0.7, 0, 0.7].map((x) => <mesh key={x} geometry={a.box} material={level >= 2 ? a.chrome : a.black} position={[x * hw, body.height + 0.08, 0.2]} scale={[0.05, 0.05, L * 0.6]} />)}
      {level >= 1 &&
        [-1, 1].map((sx) => <mesh key={sx} geometry={a.box} material={a.led} position={[sx * (hw - 0.04), body.height + 0.02, 0.05]} scale={[0.05, 0.05, L * 0.86]} />)}

      {/* Roof sound system. */}
      {style.sound &&
        [-0.62, -0.2, 0.2, 0.62].map((x, i) => (
          <group key={x} position={[x * hw * 1.1, body.height + 0.22, L / 2 - (isBus ? 1.2 : 0.75)]}>
            <mesh geometry={a.box} material={a.speakerBox} scale={[0.36, 0.38, 0.32]} />
            <mesh geometry={a.cone} material={i % 2 ? a.led : a.chrome} position={[0, 0, 0.165]} rotation-x={Math.PI / 2} scale={0.13} />
          </group>
        ))}

      {/* Legendary: roof light bars and the emoji LED visor. */}
      {style.lightBars && (
        <>
          <instancedMesh ref={leds} args={[a.ledDot, a.ledWhite, ledSpots.length]} frustumCulled={false} />
          {[L - 0.35, L * 0.55].map((u) => (
            <mesh key={u} geometry={a.box} material={a.black} position={[0, body.height + 0.06, z(u)]} scale={[W - 0.15, 0.06, 0.12]} />
          ))}
        </>
      )}
      {a.visor && (
        <group position={[0, ws[1] + 0.02, z(ws[0]) - 0.12]}>
          <mesh geometry={a.box} material={a.black} scale={[W, 0.08, 0.34]} position={[0, 0.12, 0]} />
          <mesh geometry={a.plane} material={a.visor} rotation-y={Math.PI} position={[0, 0, -0.17]} scale={[W - 0.1, 0.22, 1]} />
        </group>
      )}

      {/* Wheels. */}
      {body.axles.flatMap((u, ai) =>
        [-1, 1].map((sx) => {
          const i = ai * 2 + (sx > 0 ? 1 : 0);
          const isFront = ai === 1;
          return (
            <group
              key={i}
              position={[sx * (hw - 0.14), body.wheelRadius, z(u)]}
              ref={(g) => {
                if (g && isFront) front.current[i] = g;
              }}
            >
              <group ref={(g) => void (g && (wheels.current[i] = g))}>
                <mesh geometry={a.wheel} material={a.tyre} castShadow={ghostCast} />
                <mesh geometry={a.hub} material={a.rim} />
                {style.whitewalls && <mesh geometry={a.ring} material={a.whitewall} position={[sx * 0.155, 0, 0]} />}
              </group>
            </group>
          );
        }),
      )}

      {player && (
        <group ref={flames} position={[0, body.floor + 0.05, L / 2 + 0.15]} visible={false}>
          {[-0.5, 0.5].map((x) => (
            <mesh key={x} geometry={a.flame} material={a.flameMat} position={[x, 0, 0.55]} rotation-x={Math.PI / 2} />
          ))}
        </group>
      )}
      {underglow && (
        <mesh geometry={a.flat} position={[0, 0.03, 0]} scale={[W * 2.4, 1, L * 1.5]}>
          <meshBasicMaterial ref={glowMat} map={a.glowTex} color={style.glow} transparent opacity={ghost ? 0.3 : 0.7} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

