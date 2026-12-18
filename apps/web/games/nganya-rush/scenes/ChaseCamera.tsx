"use client";

import { useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { NGANYA } from "@uwanja/game-sdk";
import { useRuntime } from "../context";

/** Chase camera: trails the matatu, widens FOV with speed, shakes on impact. */
export function ChaseCamera() {
  const rt = useRuntime();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const v = useMemo(() => ({ car: new THREE.Vector3(), want: new THREE.Vector3(), look: new THREE.Vector3(), lookNow: new THREE.Vector3(0, 1.5, -20), init: false }), []);

  useFrame((_, rawDt) => {
    // Allow long frames (slow phones) so the camera keeps up instead of trailing.
    const dt = Math.min(rawDt, 0.12);
    if (rt.playerObject) rt.playerObject.getWorldPosition(v.car);
    else v.car.set(rt.car.x, 0, rt.car.z);
    const h = rt.car.heading * 0.55;
    const speed01 = Math.min(1, Math.max(0, rt.car.speed) / NGANYA.topSpeed);
    const back = 7.8 + speed01 * 1.4;
    v.want.set(v.car.x + Math.sin(h) * back, 4.0 + speed01 * 0.3, v.car.z + Math.cos(h) * back);
    v.look.set(v.car.x - Math.sin(rt.car.heading) * 14, 1.2, v.car.z - Math.cos(rt.car.heading) * 14);
    if (!v.init) {
      camera.position.copy(v.want);
      v.lookNow.copy(v.look);
      v.init = true;
    }
    const k = 1 - Math.exp(-7 * dt);
    camera.position.lerp(v.want, k);
    // Never let the camera fall far behind at speed.
    if (camera.position.z - v.car.z > back + 4) camera.position.z = v.car.z + back + 4;
    v.lookNow.lerp(v.look, 1 - Math.exp(-10 * dt));
    // Same for the aim point: never look back down at the road behind the car.
    if (v.lookNow.z - v.look.z > 3) v.lookNow.z = v.look.z + 3;
    if (rt.shake > 0.01) {
      const s = rt.shake * 0.35;
      camera.position.x += (Math.random() - 0.5) * s;
      camera.position.y += (Math.random() - 0.5) * s;
      rt.shake *= Math.exp(-5 * dt);
    }
    camera.lookAt(v.lookNow);
    const fov = 62 + speed01 * 16 + (rt.car.drifting ? 3 : 0);
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-4 * dt));
      camera.updateProjectionMatrix();
    }
  });
  return null;
}
