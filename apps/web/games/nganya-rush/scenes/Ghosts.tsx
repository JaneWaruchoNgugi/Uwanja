"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { onDisconnect, onValue, ref, remove, serverTimestamp, set, update } from "firebase/database";
import { liveryStyle } from "@uwanja/economy";
import type { RtdbPlayerState } from "@uwanja/shared-types";
import { firebaseClient } from "@/lib/firebase/client";
import { useRuntime } from "../context";
import { Matatu } from "../vehicles/Matatu";
import { nameTagTexture } from "../environments/textures";

export const ROOM_ID = "highway-1";
const GAME_ID = "nganya-rush";
const SEND_MS = 125;
const MAX_GHOSTS = 8;
const STALE_MS = 10_000;

interface Ghost {
  uid: string;
  username: string;
  livery: string;
}

/**
 * Shared highway: every player in the room is drawn as a translucent ghost
 * matatu (no collisions, no effect on anyone's score). Each client writes
 * only its own node at ~8 Hz; security rules bound every field.
 */
export function Ghosts({ uid, username }: { uid: string; username: string }) {
  const rt = useRuntime();
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const latest = useRef(new Map<string, { x: number; z: number; r: number; v: number; at: number }>());

  useEffect(() => {
    const fb = firebaseClient();
    if (!fb?.rtdb) return;
    const db = fb.rtdb;
    const presenceRef = ref(db, `presence/${GAME_ID}/${ROOM_ID}/${uid}`);
    const playerRef = ref(db, `players/${GAME_ID}/${ROOM_ID}/${uid}`);
    const name = username.slice(0, 24).padEnd(3, "_");
    let alive = true;

    onDisconnect(presenceRef).remove().catch(() => undefined);
    onDisconnect(playerRef).remove().catch(() => undefined);
    set(presenceRef, { username: name, online: true, joinedAt: serverTimestamp(), lastSeen: serverTimestamp() }).catch((e) => console.warn("[presence]", e));

    const send = window.setInterval(() => {
      if (!alive || rt.phase === "loading") return;
      const c = rt.car;
      set(playerRef, {
        x: clamp(c.x, -50, 50),
        y: 0,
        z: clamp(c.z, -3200, 100),
        r: clamp(c.heading, -7, 7),
        v: clamp(c.speed, -20, 60),
        t: serverTimestamp(),
        livery: rt.livery.slice(0, 40),
        username: name,
      }).catch(() => undefined);
    }, SEND_MS);
    const beat = window.setInterval(() => update(presenceRef, { lastSeen: serverTimestamp() }).catch(() => undefined), 20_000);

    const unsub = onValue(ref(db, `players/${GAME_ID}/${ROOM_ID}`), (snap) => {
      const now = Date.now();
      const next: Ghost[] = [];
      const seen = new Set<string>();
      snap.forEach((child) => {
        const id = child.key!;
        if (id === uid || next.length >= MAX_GHOSTS) return;
        const s = child.val() as Partial<RtdbPlayerState>;
        if (typeof s.x !== "number" || typeof s.z !== "number") return;
        // Server timestamps; allow generous skew but drop abandoned nodes.
        if (typeof s.t === "number" && Math.abs(now - s.t) > STALE_MS * 6) return;
        seen.add(id);
        latest.current.set(id, { x: s.x, z: s.z, r: s.r ?? 0, v: s.v ?? 0, at: performance.now() });
        next.push({ uid: id, username: s.username ?? "Player", livery: s.livery ?? "" });
      });
      for (const id of latest.current.keys()) if (!seen.has(id)) latest.current.delete(id);
      setGhosts((prev) => (sameGhosts(prev, next) ? prev : next));
    });

    return () => {
      alive = false;
      window.clearInterval(send);
      window.clearInterval(beat);
      unsub();
      remove(playerRef).catch(() => undefined);
      remove(presenceRef).catch(() => undefined);
    };
  }, [uid, username, rt]);

  return (
    <>
      {ghosts.map((g) => (
        <GhostCar key={g.uid} ghost={g} source={latest} />
      ))}
    </>
  );
}

function GhostCar({ ghost, source }: { ghost: Ghost; source: React.RefObject<Map<string, { x: number; z: number; r: number; v: number; at: number }>> }) {
  const group = useRef<THREE.Group>(null);
  const tag = useMemo(() => nameTagTexture(ghost.username, liveryStyle(ghost.livery).glow), [ghost.username, ghost.livery]);
  useEffect(() => () => tag.dispose(), [tag]);
  useFrame((_, dt) => {
    const s = source.current.get(ghost.uid);
    const g = group.current;
    if (!s || !g) return;
    // Dead-reckon forward from the last sample, then smooth towards it.
    const ahead = Math.min(0.5, (performance.now() - s.at) / 1000);
    const tz = s.z - Math.cos(s.r) * s.v * ahead;
    const tx = s.x - Math.sin(s.r) * s.v * ahead;
    const k = 1 - Math.exp(-10 * dt);
    g.position.x += (tx - g.position.x) * k;
    g.position.z += (tz - g.position.z) * k;
    g.rotation.y += (s.r - g.rotation.y) * k;
  });
  return (
    <group ref={group}>
      <Matatu livery={ghost.livery} ghost underglow={false} />
      <sprite position={[0, 3.4, 0]} scale={[3.2, 0.8, 1]}>
        <spriteMaterial map={tag} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : 0));
}

function sameGhosts(a: Ghost[], b: Ghost[]) {
  return a.length === b.length && a.every((g, i) => g.uid === b[i]!.uid && g.livery === b[i]!.livery && g.username === b[i]!.username);
}
