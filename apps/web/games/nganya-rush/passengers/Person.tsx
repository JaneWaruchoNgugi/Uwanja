"use client";

import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type HairStyle = "short" | "fade" | "afro" | "braids" | "locs" | "bun" | "wrap";
export type TopStyle = "tee" | "shirt" | "jacket" | "hoodie" | "dress";
export type Pack = "none" | "backpack" | "shoulder" | "handbag";

export interface PersonLook {
  /** Top: tee, shirt, dress or the shirt under a jacket. */
  shirt: string;
  /** Trousers, or the skirt. */
  trousers: string;
  skin: string;
  hair: string;
  /** Height scale, around 1 (1 is about 1.73 m). */
  h: number;
  /** A skirt (or dress) instead of trousers. */
  skirt: boolean;
  /** Carries a bag. */
  bag: boolean;
  cap: boolean;
  female?: boolean;
  hairStyle?: HairStyle;
  top?: TopStyle;
  /** Jacket or hoodie colour. */
  outer?: string;
  /** Kitenge print colours for a dress, skirt or head wrap. */
  print?: [string, string, string] | null;
  shoes?: string;
  pack?: Pack;
  packColor?: string;
  beard?: boolean;
  /** Looks at a phone while waiting. */
  phone?: boolean;
  /** Width of the frame, around 1. */
  build?: number;
}

export interface PersonHandle {
  group: THREE.Group | null;
  /** Walk cycle: phase in radians, amount 0 (standing) to 1 (full stride), wave 0..1. */
  pose(phase: number, amount: number, wave?: number): void;
}

type V2 = [number, number];
const lathe = (pts: V2[], seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** A head: a sphere shaped into a skull with a narrower jaw and a fuller back. */
function headGeometry(r: number, w = 24, hgt = 18, thetaLength = Math.PI) {
  const g = new THREE.SphereGeometry(r, w, hgt, 0, Math.PI * 2, 0, thetaLength);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    let y = p.getY(i);
    let z = p.getZ(i);
    const ny = y / r;
    if (ny < 0) {
      const k = Math.pow(-ny, 1.6);
      x *= 1 - 0.3 * k;
      z *= z > 0 ? 1 + 0.04 * k : 1 - 0.25 * k;
    }
    if (z < 0 && ny > -0.2) z *= 1.07;
    x *= 0.88;
    y *= 1.16;
    z *= 1.05;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/** Strands hanging around the back and sides of the head, merged into one mesh. */
function strands(count: number, len: number, rad: number, from: number, to: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / (count - 1);
    const c = new THREE.CylinderGeometry(rad, rad * 0.75, len, 5);
    c.translate(0, -len / 2, 0);
    c.rotateX(-0.12 * Math.cos(a));
    c.rotateZ(0.12 * Math.sin(a));
    c.translate(Math.sin(a) * 0.088, 0.03 - (Math.abs(Math.cos(a)) < 0.5 ? 0.02 : 0), Math.cos(a) * 0.098);
    parts.push(c);
  }
  return mergeGeometries(parts)!;
}

const geo = (() => {
  let cache: ReturnType<typeof build> | null = null;
  function build() {
    const torsoM = lathe([[0, -0.1], [0.156, -0.1], [0.154, 0.0], [0.152, 0.06], [0.158, 0.16], [0.172, 0.28], [0.182, 0.38], [0.18, 0.44], [0.158, 0.5], [0.1, 0.54], [0.05, 0.56], [0, 0.565]]);
    const torsoF = lathe([[0, -0.09], [0.162, -0.09], [0.152, 0.0], [0.146, 0.06], [0.13, 0.16], [0.143, 0.27], [0.156, 0.34], [0.154, 0.42], [0.142, 0.48], [0.095, 0.525], [0.045, 0.55], [0, 0.555]]);
    torsoM.scale(1, 1, 0.64);
    torsoF.scale(1, 1, 0.66);
    return {
      torsoM,
      torsoF,
      pelvis: new THREE.SphereGeometry(0.152, 16, 10).scale(1, 0.55, 0.7).translate(0, -0.03, 0),
      thigh: lathe([[0.058, -0.44], [0.066, -0.3], [0.078, -0.12], [0.085, 0]], 12),
      trouserLeg: lathe([[0.062, -0.43], [0.062, -0.2], [0.066, 0]], 12),
      shin: lathe([[0.034, -0.43], [0.04, -0.34], [0.054, -0.18], [0.058, -0.09], [0.05, 0]], 12),
      shoe: new THREE.CapsuleGeometry(0.047, 0.15, 4, 10).rotateX(Math.PI / 2).scale(1.12, 0.78, 1),
      shoulder: new THREE.SphereGeometry(0.054, 12, 10).scale(1, 0.85, 1),
      upperArm: lathe([[0.04, -0.28], [0.045, -0.16], [0.05, -0.04], [0.048, 0]], 10),
      sleeve: lathe([[0.06, -0.15], [0.064, -0.04], [0.064, 0]], 10),
      forearm: lathe([[0.03, -0.25], [0.036, -0.17], [0.042, -0.06], [0.04, 0]], 10),
      hand: new THREE.SphereGeometry(0.045, 10, 8).scale(0.58, 1.75, 0.95).translate(0, -0.075, 0),
      neck: new THREE.CylinderGeometry(0.043, 0.052, 0.13, 12),
      head: headGeometry(0.1),
      nose: new THREE.SphereGeometry(0.016, 10, 8).scale(1.45, 0.9, 0.8),
      ear: new THREE.SphereGeometry(0.028, 8, 8).scale(0.38, 0.95, 0.62),
      hairCap: headGeometry(0.106, 22, 12, Math.PI * 0.5),
      fade: headGeometry(0.102, 22, 12, Math.PI * 0.5),
      afro: new THREE.IcosahedronGeometry(0.132, 3),
      bun: new THREE.SphereGeometry(0.058, 12, 10),
      braids: strands(13, 0.3, 0.012, Math.PI * 0.5, Math.PI * 1.5),
      locs: strands(13, 0.17, 0.016, Math.PI * 0.5, Math.PI * 1.5),
      wrap: new THREE.SphereGeometry(0.118, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.95, 1.45, 1.05),
      knot: new THREE.TorusGeometry(0.04, 0.022, 8, 14),
      capDome: new THREE.SphereGeometry(0.108, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.93, 0.8, 1.04),
      brim: new THREE.CylinderGeometry(0.095, 0.095, 0.012, 18, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 0.95),
      hood: new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5).scale(1.05, 0.7, 0.85),
      collar: new THREE.CylinderGeometry(0.056, 0.064, 0.05, 14, 1, true),
      dress: lathe([[0.235, -0.52], [0.205, -0.32], [0.175, -0.12], [0.158, 0.02]], 18).scale(1, 1, 0.78),
      skirt: lathe([[0.2, -0.47], [0.185, -0.3], [0.168, -0.1], [0.155, 0.02]], 18).scale(1, 1, 0.78),
      placket: new THREE.BoxGeometry(0.045, 0.46, 0.01),
      box: new THREE.BoxGeometry(1, 1, 1),
      blob: new THREE.PlaneGeometry(0.7, 0.7).rotateX(-Math.PI / 2),
      mats: new Map<string, THREE.Material>(),
      textures: new Map<string, THREE.Texture>(),
    };
  }
  return () => (cache ??= build());
})();

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
}

function tex(key: string, draw: () => HTMLCanvasElement, repeat = 1) {
  const g = geo();
  let t = g.textures.get(key);
  if (!t) {
    const ct = new THREE.CanvasTexture(draw());
    ct.colorSpace = THREE.SRGBColorSpace;
    ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
    ct.repeat.set(repeat, repeat);
    ct.anisotropy = 4;
    t = ct;
    g.textures.set(key, t);
  }
  return t;
}

/** Fine woven noise, multiplied into every fabric colour so cloth isn't plastic. */
function fabricTexture() {
  return tex(
    "fabric",
    () => {
      const { c, g } = canvas(128, 128);
      const img = g.createImageData(128, 128);
      for (let y = 0; y < 128; y++)
        for (let x = 0; x < 128; x++) {
          const weave = ((x + y) % 4 < 2 ? 10 : 0) + (x % 3 === 0 ? 6 : 0);
          const v = 222 + weave + Math.random() * 22;
          const i = (y * 128 + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, v);
          img.data[i + 3] = 255;
        }
      g.putImageData(img, 0, 0);
      return c;
    },
    3,
  );
}

/** Kitenge wax print: bold rows of motifs in three colours. */
function printTexture(cols: [string, string, string]) {
  return tex(
    `print:${cols.join()}`,
    () => {
      const { c, g } = canvas(256, 256);
      const [bg, a, b] = cols;
      g.fillStyle = bg;
      g.fillRect(0, 0, 256, 256);
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 4; col++) {
          const x = col * 64 + (row % 2 ? 32 : 0) + 32;
          const y = row * 64 + 32;
          g.fillStyle = a;
          g.beginPath();
          g.arc(x, y, 22, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = bg;
          g.beginPath();
          g.arc(x, y, 13, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = b;
          g.beginPath();
          g.moveTo(x, y - 9);
          g.lineTo(x + 9, y);
          g.lineTo(x, y + 9);
          g.lineTo(x - 9, y);
          g.fill();
          g.fillStyle = b;
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2;
            g.beginPath();
            g.arc(x + Math.cos(ang) * 28, y + Math.sin(ang) * 28, 3, 0, Math.PI * 2);
            g.fill();
          }
        }
      return c;
    },
    2,
  );
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(hex: string, other: [number, number, number], k: number) {
  const [r, g, b] = rgb(hex);
  return `rgb(${Math.round(r + (other[0] - r) * k)},${Math.round(g + (other[1] - g) * k)},${Math.round(b + (other[2] - b) * k)})`;
}

/**
 * The face, painted on the head's sphere UVs: the front (+Z) sits at u = 0.25,
 * the eyes on the equator. Eyes with whites, irises and lids, brows, shaded
 * nostrils, two-tone lips and, for some men, a beard.
 */
function faceTexture(skin: string, female: boolean, beard: boolean, hair: string) {
  return tex(`face:${skin}:${female}:${beard}:${hair}`, () => {
    const W = 512;
    const H = 256;
    const { c, g } = canvas(W, H);
    g.fillStyle = skin;
    g.fillRect(0, 0, W, H);
    const cx = W * 0.25;
    const eyeY = 126;
    // Soft shading: eye sockets, cheeks, under the nose.
    const shadow = (x: number, y: number, rx: number, ry: number, a: number) => {
      const grd = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
      grd.addColorStop(0, `rgba(20,8,4,${a})`);
      grd.addColorStop(1, "rgba(20,8,4,0)");
      g.save();
      g.translate(x, y);
      g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
      g.translate(-x, -y);
      g.fillStyle = grd;
      g.fillRect(x - Math.max(rx, ry), y - Math.max(rx, ry), Math.max(rx, ry) * 2, Math.max(rx, ry) * 2);
      g.restore();
    };
    for (const s of [-1, 1]) shadow(cx + s * 27, eyeY - 2, 22, 13, 0.32);
    for (const s of [-1, 1]) {
      const grd = g.createRadialGradient(cx + s * 34, 152, 0, cx + s * 34, 152, 22);
      grd.addColorStop(0, "rgba(190,90,70,0.14)");
      grd.addColorStop(1, "rgba(190,90,70,0)");
      g.fillStyle = grd;
      g.fillRect(cx + s * 34 - 22, 130, 44, 44);
    }
    shadow(cx, 162, 16, 6, 0.25);
    // Eyes.
    for (const s of [-1, 1]) {
      const x = cx + s * 27;
      g.fillStyle = "#efe7dc";
      g.beginPath();
      g.ellipse(x, eyeY, 12, 5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#3b2112";
      g.beginPath();
      g.arc(x + s * -1, eyeY, 4.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#0b0605";
      g.beginPath();
      g.arc(x + s * -1, eyeY, 2.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.fillRect(x + s * -1 + 1, eyeY - 3, 2, 2);
      // Upper lid and lashes.
      g.strokeStyle = "#120806";
      g.lineWidth = female ? 3 : 2.2;
      g.beginPath();
      g.ellipse(x, eyeY + 1, 13, 6.5, 0, Math.PI * 1.08, Math.PI * 1.92);
      g.stroke();
      g.strokeStyle = mix(skin, [0, 0, 0], 0.4);
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(x, eyeY - 1, 12, 7, 0, Math.PI * 0.15, Math.PI * 0.85);
      g.stroke();
      // Brow.
      g.strokeStyle = mix(hair, [10, 6, 4], 0.4);
      g.lineWidth = female ? 2.6 : 4.2;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x - s * 13, eyeY - 13);
      g.quadraticCurveTo(x + s * 2, eyeY - 19, x + s * 15, eyeY - 12);
      g.stroke();
    }
    // Nose: bridge highlight, wings and nostrils.
    g.fillStyle = mix(skin, [255, 230, 200], 0.12);
    g.fillRect(cx - 3, 128, 6, 22);
    g.fillStyle = mix(skin, [0, 0, 0], 0.45);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(cx + s * 7, 156, 4, 2.4, s * 0.4, 0, Math.PI * 2);
      g.fill();
    }
    // Lips.
    const lipDark = mix(skin, female ? [90, 20, 35] : [40, 10, 10], female ? 0.45 : 0.4);
    const lipLight = mix(skin, female ? [150, 50, 70] : [120, 60, 55], 0.3);
    g.fillStyle = lipDark;
    g.beginPath();
    g.moveTo(cx - 19, 174);
    g.quadraticCurveTo(cx - 8, 165, cx, 169);
    g.quadraticCurveTo(cx + 8, 165, cx + 19, 174);
    g.quadraticCurveTo(cx, 176, cx - 19, 174);
    g.fill();
    g.fillStyle = lipLight;
    g.beginPath();
    g.moveTo(cx - 17, 175);
    g.quadraticCurveTo(cx, 177, cx + 17, 175);
    g.quadraticCurveTo(cx, 186, cx - 17, 175);
    g.fill();
    g.strokeStyle = "rgba(15,5,5,0.7)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(cx - 18, 174.5);
    g.quadraticCurveTo(cx, 177, cx + 18, 174.5);
    g.stroke();
    if (beard) {
      // Short beard and moustache, as stippled stubble so it reads at a distance.
      g.fillStyle = "rgba(10,6,4,0.55)";
      for (let i = 0; i < 1400; i++) {
        const a = Math.random() * Math.PI;
        const r = 30 + Math.random() * 22;
        const x = cx + Math.cos(a) * r * 1.2;
        const y = 168 + Math.sin(a) * r;
        if (y < 238) g.fillRect(x, y, 1.6, 1.6);
      }
      for (let i = 0; i < 260; i++) g.fillRect(cx - 18 + Math.random() * 36, 162 + Math.random() * 5, 1.6, 1.6);
    }
    return c;
  });
}

function mat(key: string, make: () => THREE.Material) {
  const g = geo();
  let m = g.mats.get(key);
  if (!m) {
    m = make();
    g.mats.set(key, m);
  }
  return m;
}
const cloth = (color: string) => mat(`cloth:${color}`, () => new THREE.MeshStandardMaterial({ color, map: fabricTexture(), roughness: 0.92 }));
const printed = (cols: [string, string, string]) => mat(`print:${cols.join()}`, () => new THREE.MeshStandardMaterial({ map: printTexture(cols), roughness: 0.85 }));
const skinMat = (color: string) => mat(`skin:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
const hairMat = (color: string) => mat(`hair:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 1 }));
const plain = (color: string, roughness = 0.6, metalness = 0) => mat(`plain:${color}:${roughness}:${metalness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));
const blobMat = () =>
  mat("blob", () => {
    const { c, g } = canvas(64, 64);
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(0,0,0,0.5)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  });

/** Fills in the richer fields for looks made before they existed. */
function full(look: PersonLook) {
  const female = look.female ?? look.skirt;
  return {
    female,
    hairStyle: look.hairStyle ?? (female ? "braids" : "short"),
    top: look.top ?? (look.skirt ? "tee" : "shirt"),
    outer: look.outer ?? "#2b2f38",
    print: look.print ?? null,
    shoes: look.shoes ?? "#1a1a1a",
    pack: look.pack ?? (look.bag ? (female ? "shoulder" : "backpack") : "none"),
    packColor: look.packColor ?? "#5a3b22",
    beard: look.beard ?? false,
    phone: look.phone ?? false,
    build: look.build ?? 1,
  };
}

/**
 * A Nairobi commuter: jointed legs and arms (hips, knees, ankles, shoulders,
 * elbows), a shaped torso and head with a painted face, hair styles from
 * braids and locs to a head wrap, kitenge prints, jackets, hoodies, bags and
 * phones. Faces +Z. Posed imperatively each frame so a crowd never
 * re-renders React.
 */
export const Person = forwardRef<PersonHandle, { look: PersonLook; position?: [number, number, number]; rotationY?: number }>(function Person({ look, position, rotationY = 0 }, ref) {
  const g = geo();
  const f = useMemo(() => full(look), [look]);
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const legs = useRef<{ hip: THREE.Group | null; knee: THREE.Group | null; ankle: THREE.Group | null }[]>([
    { hip: null, knee: null, ankle: null },
    { hip: null, knee: null, ankle: null },
  ]);
  const arms = useRef<{ shoulder: THREE.Group | null; elbow: THREE.Group | null }[]>([
    { shoulder: null, elbow: null },
    { shoulder: null, elbow: null },
  ]);
  const phone = useRef<THREE.Mesh>(null);

  const m = useMemo(() => {
    const isDress = f.female && f.top === "dress";
    const topColor = f.top === "jacket" || f.top === "hoodie" ? f.outer : look.shirt;
    const top = isDress && f.print ? printed(f.print) : cloth(topColor);
    return {
      skin: skinMat(look.skin),
      face: mat(`facemat:${look.skin}:${f.female}:${f.beard}:${look.hair}`, () => new THREE.MeshStandardMaterial({ map: faceTexture(look.skin, f.female, f.beard, look.hair), roughness: 0.55 })),
      top,
      inner: cloth(look.shirt),
      legs: cloth(look.trousers),
      skirt: f.print && look.skirt && !isDress ? printed(f.print) : isDress ? top : cloth(look.trousers),
      hair: hairMat(look.hair),
      wrap: f.print ? printed(f.print) : cloth(look.shirt),
      shoe: plain(f.shoes, 0.45),
      pack: plain(f.packColor, 0.7),
      phone: plain("#0d0d10", 0.2, 0.6),
      cap: cloth(look.hair === "#111111" ? "#1d3d8a" : look.hair),
    };
  }, [f, look]);

  const longSleeves = f.top === "shirt" || f.top === "jacket" || f.top === "hoodie";
  const skirted = look.skirt || f.top === "dress";

  useImperativeHandle(ref, () => ({
    get group() {
      return group.current;
    },
    pose(phase, amount, wave = 0) {
      const sw = Math.sin(phase) * 0.46 * amount;
      const side = [-1, 1] as const;
      side.forEach((s, i) => {
        const leg = legs.current[i]!;
        // Left leg leads when sin(phase) < 0; each knee folds while its leg swings forward.
        const swing = s < 0 ? sw : -sw;
        const fwd = s < 0 ? -Math.cos(phase) : Math.cos(phase);
        const knee = amount * (0.12 + 0.85 * Math.max(0, fwd) * Math.max(0, -Math.sin(phase) * (s < 0 ? 1 : -1) + 0.5));
        if (leg.hip) leg.hip.rotation.x = swing;
        if (leg.knee) leg.knee.rotation.x = knee;
        if (leg.ankle) leg.ankle.rotation.x = -(swing + knee) * 0.55;
        const arm = arms.current[i]!;
        if (arm.shoulder) {
          arm.shoulder.rotation.x = -swing * 0.75;
          arm.shoulder.rotation.z = s * 0.06;
        }
        if (arm.elbow) {
          arm.elbow.rotation.x = -0.18 - amount * 0.25 - Math.max(0, swing) * 0.4;
          arm.elbow.rotation.z = 0;
        }
      });
      // Idle: slow weight shift and glancing about.
      const idle = 1 - amount;
      const slow = phase * 0.06;
      if (body.current) {
        body.current.position.y = Math.abs(Math.cos(phase)) * 0.03 * amount - 0.012 * amount;
        body.current.position.x = Math.sin(slow) * 0.012 * idle;
        body.current.rotation.z = Math.sin(slow) * 0.015 * idle;
      }
      if (torso.current) torso.current.rotation.y = Math.sin(phase) * 0.09 * amount;
      const onPhone = f.phone && wave <= 0 && amount < 0.05;
      if (head.current) {
        head.current.rotation.y = idle * Math.sin(slow * 1.7) * 0.35 - (torso.current?.rotation.y ?? 0);
        head.current.rotation.x = onPhone ? 0.42 : 0;
      }
      if (phone.current) phone.current.visible = onPhone;
      // The person's right hand (on -X) holds the phone or waves.
      const right = arms.current[0]!;
      if (onPhone && right.shoulder && right.elbow) {
        right.shoulder.rotation.x = -0.2;
        right.shoulder.rotation.z = 0.28;
        right.elbow.rotation.x = -1.95;
        right.elbow.rotation.z = 0.35;
      }
      if (wave > 0 && right.shoulder && right.elbow) {
        right.shoulder.rotation.x = -0.25;
        right.shoulder.rotation.z = -2.5 * wave;
        right.elbow.rotation.x = -0.25;
        right.elbow.rotation.z = Math.sin(phase * 2.2) * 0.45 * wave;
      }
    },
  }));

  const torsoGeo = f.female ? g.torsoF : g.torsoM;
  const shoulderX = f.female ? 0.175 : 0.195;
  const armScale = f.female ? 0.9 : 1;
  const hip = 0.93;

  return (
    <group ref={group} position={position} rotation-y={rotationY} scale={look.h}>
      <mesh geometry={g.blob} material={blobMat()} position={[0, 0.012, 0]} />
      <group ref={body}>
        <group position={[0, hip, 0]}>
          <mesh geometry={g.pelvis} material={skirted ? m.skirt : m.legs} scale={[f.female ? 1.08 * f.build : f.build, 1, 1]} />
          {([-1, 1] as const).map((s, i) => (
            <group
              key={s}
              ref={(r) => {
                legs.current[i]!.hip = r;
              }}
              position={[s * 0.088 * f.build, 0, 0]}
            >
              <mesh geometry={g.thigh} material={skirted ? m.skin : m.legs} />
              <group
                ref={(r) => {
                  legs.current[i]!.knee = r;
                }}
                position={[0, -0.44, 0]}
              >
                <mesh geometry={skirted ? g.shin : g.trouserLeg} material={skirted ? m.skin : m.legs} />
                <group
                  ref={(r) => {
                    legs.current[i]!.ankle = r;
                  }}
                  position={[0, -0.43, 0]}
                >
                  <mesh geometry={g.shoe} material={m.shoe} position={[0, -0.028, 0.045]} />
                </group>
              </group>
            </group>
          ))}
          {f.top === "dress" ? <mesh geometry={g.dress} material={m.skirt} /> : look.skirt && <mesh geometry={g.skirt} material={m.skirt} />}

          <group ref={torso}>
            <mesh geometry={torsoGeo} material={m.top} scale={[f.build, 1, 1]} />
            {f.top === "jacket" && <mesh geometry={g.placket} material={m.inner} position={[0, 0.25, 0.116]} />}
            {f.top === "shirt" && <mesh geometry={g.collar} material={m.top} position={[0, 0.565, 0]} />}
            {f.top === "hoodie" && <mesh geometry={g.hood} material={m.top} position={[0, 0.6, -0.08]} />}
            {([-1, 1] as const).map((s, i) => (
              <group key={s}>
                <mesh geometry={g.shoulder} material={m.top} position={[s * shoulderX * f.build, 0.47, 0]} scale={armScale} />
                <group
                  ref={(r) => {
                    arms.current[i]!.shoulder = r;
                  }}
                  position={[s * (shoulderX + 0.008) * f.build, 0.475, 0]}
                  scale={armScale}
                >
                  <mesh geometry={g.upperArm} material={longSleeves ? m.top : m.skin} />
                  {!longSleeves && <mesh geometry={g.sleeve} material={m.top} />}
                  <group
                    ref={(r) => {
                      arms.current[i]!.elbow = r;
                    }}
                    position={[0, -0.28, 0]}
                  >
                    <mesh geometry={g.forearm} material={longSleeves ? m.top : m.skin} />
                    <mesh geometry={g.hand} material={m.skin} position={[0, -0.25, 0]} />
                    {s < 0 && <mesh ref={phone} geometry={g.box} material={m.phone} position={[0, -0.31, 0.02]} scale={[0.075, 0.15, 0.012]} visible={false} />}
                    {s > 0 && f.pack === "handbag" && <mesh geometry={g.box} material={m.pack} position={[0.04, -0.12, 0.02]} scale={[0.07, 0.2, 0.28]} />}
                  </group>
                </group>
              </group>
            ))}
            {f.pack === "backpack" && (
              <>
                <mesh geometry={g.box} material={m.pack} position={[0, 0.3, -0.16]} scale={[0.28, 0.38, 0.13]} />
                {[-1, 1].map((s) => (
                  <mesh key={s} geometry={g.box} material={m.pack} position={[s * 0.09, 0.42, 0.098]} scale={[0.035, 0.14, 0.012]} />
                ))}
              </>
            )}
            {f.pack === "shoulder" && (
              <>
                <mesh geometry={g.box} material={m.pack} position={[0.2, 0.02, 0.02]} scale={[0.07, 0.22, 0.28]} />
                <mesh geometry={g.box} material={m.pack} position={[0.01, 0.26, 0.108]} rotation-z={0.66} scale={[0.028, 0.62, 0.01]} />
              </>
            )}
            <mesh geometry={g.neck} material={m.skin} position={[0, 0.6, 0]} />

            <group ref={head} position={[0, 0.715, 0]}>
              <mesh geometry={g.head} material={m.face} />
              <mesh geometry={g.nose} material={m.skin} position={[0, -0.03, 0.1]} />
              {[-1, 1].map((s) => (
                <mesh key={s} geometry={g.ear} material={m.skin} position={[s * 0.089, -0.004, -0.004]} />
              ))}
              <Hair f={f} cap={look.cap} m={m} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
});

function Hair({ f, cap, m }: { f: ReturnType<typeof full>; cap: boolean; m: { hair: THREE.Material; wrap: THREE.Material; cap: THREE.Material } }) {
  const g = geo();
  // The cap sits tilted back so the hairline clears the forehead.
  const capHair = <mesh geometry={g.hairCap} material={m.hair} position={[0, 0.012, -0.01]} rotation-x={-0.42} />;
  if (f.hairStyle === "wrap") {
    return (
      <>
        <mesh geometry={g.wrap} material={m.wrap} position={[0, 0.035, -0.02]} rotation-x={-0.45} />
        <mesh geometry={g.knot} material={m.wrap} position={[0, 0.15, 0.03]} rotation-x={-0.9} />
      </>
    );
  }
  const base = (() => {
    switch (f.hairStyle) {
      case "afro":
        return <mesh geometry={g.afro} material={m.hair} position={[0, 0.04, -0.015]} scale={[0.96, 0.88, 1]} />;
      case "braids":
        return (
          <>
            {capHair}
            <mesh geometry={g.braids} material={m.hair} />
          </>
        );
      case "locs":
        return (
          <>
            {capHair}
            <mesh geometry={g.locs} material={m.hair} position={[0, 0.03, 0]} />
          </>
        );
      case "bun":
        return (
          <>
            {capHair}
            <mesh geometry={g.bun} material={m.hair} position={[0, 0.1, -0.075]} />
          </>
        );
      case "fade":
        return <mesh geometry={g.fade} material={m.hair} position={[0, 0.002, -0.004]} rotation-x={-0.36} />;
      default:
        return capHair;
    }
  })();
  return (
    <>
      {base}
      {cap && (
        <>
          <mesh geometry={g.capDome} material={m.cap} position={[0, 0.035, -0.006]} rotation-x={-0.1} />
          <mesh geometry={g.brim} material={m.cap} position={[0, 0.04, 0.09]} rotation-x={0.12} />
        </>
      )}
    </>
  );
}

const SKIN = ["#3b2416", "#4a2e1f", "#5a3825", "#6b4430", "#7d4f35", "#8a5a3c", "#9a6644"];
const HAIR = ["#0d0b0a", "#141110", "#1d1712", "#2a1a10"];
const SHIRTS = ["#f3f1ec", "#9cc3e6", "#7a1f2b", "#1d2a44", "#6b6f78", "#5b6b3a", "#d9a426", "#e2483d", "#2f6fdb", "#1f9d6b", "#ec6a9c", "#ff7a18", "#00a8a8", "#2c3e50", "#f5e6c8"];
const OUTER = ["#1b1d22", "#2e3340", "#4a3b2a", "#5c5f66", "#1d3d2a", "#7a1f2b", "#203a6b"];
const TROUSERS = ["#2d3e5e", "#3b4f78", "#1f2a3d", "#1b1b1d", "#8a7a5a", "#6b6f78", "#3d3a33"];
const SKIRTS = ["#1b1b1d", "#1d2a44", "#7a1f2b", "#3d5a3a", "#5a3b6b"];
const SHOES = ["#151515", "#151515", "#4a2c18", "#efefef", "#7a5230", "#b3121d"];
const PACKS = ["#1b1b1d", "#5a3b22", "#7a1f2b", "#203a6b", "#c4a46b"];
const PRINTS: [string, string, string][] = [
  ["#e8a317", "#1d3d8a", "#b3121d"],
  ["#0f6b3a", "#f2c230", "#121212"],
  ["#b3121d", "#f5e6c8", "#121212"],
  ["#5a2a82", "#ff9a1f", "#f5e6c8"],
  ["#00808a", "#f2c230", "#d9472b"],
];

/** A random Nairobi commuter. */
export function randomLook(rng: () => number): PersonLook {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rng() * a.length)]!;
  const female = rng() < 0.5;
  const r = rng();
  const top: TopStyle = female ? (r < 0.3 ? "dress" : r < 0.6 ? "tee" : r < 0.8 ? "shirt" : "jacket") : r < 0.3 ? "tee" : r < 0.6 ? "shirt" : r < 0.85 ? "jacket" : "hoodie";
  const skirt = female && top !== "dress" && rng() < 0.4;
  const hr = rng();
  const hairStyle: HairStyle = female
    ? hr < 0.35
      ? "braids"
      : hr < 0.5
        ? "wrap"
        : hr < 0.68
          ? "bun"
          : hr < 0.8
            ? "afro"
            : hr < 0.9
              ? "locs"
              : "short"
    : hr < 0.5
      ? "short"
      : hr < 0.85
        ? "fade"
        : "locs";
  const wantsPrint = top === "dress" ? rng() < 0.65 : hairStyle === "wrap" || (skirt && rng() < 0.4);
  const pr = rng();
  const pack: Pack = female ? (pr < 0.4 ? "shoulder" : pr < 0.55 ? "handbag" : pr < 0.7 ? "backpack" : "none") : pr < 0.35 ? "backpack" : pr < 0.45 ? "shoulder" : "none";
  return {
    shirt: pick(SHIRTS),
    trousers: skirt ? pick(SKIRTS) : pick(TROUSERS),
    skin: pick(SKIN),
    hair: pick(HAIR),
    h: female ? 0.93 + rng() * 0.09 : 0.97 + rng() * 0.1,
    skirt,
    bag: pack !== "none",
    cap: !female && hairStyle !== "locs" && rng() < 0.18,
    female,
    hairStyle,
    top,
    outer: pick(OUTER),
    print: wantsPrint ? pick(PRINTS) : null,
    shoes: pick(SHOES),
    pack,
    packColor: pick(PACKS),
    beard: !female && rng() < 0.4,
    phone: rng() < 0.3,
    build: 0.92 + rng() * 0.18,
  };
}
