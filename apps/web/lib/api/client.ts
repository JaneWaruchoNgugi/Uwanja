"use client";

import { appCheckToken, firebaseClient } from "@/lib/firebase/client";

export class ApiRequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Calls an Uwanja API route with the player's Firebase ID token (and App Check token when enabled). */
export async function api<T>(path: string, init: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<T> {
  const user = firebaseClient()?.auth.currentUser;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (user) headers.Authorization = `Bearer ${await user.getIdToken()}`;
  const ac = await appCheckToken();
  if (ac) headers["X-Firebase-AppCheck"] = ac;

  const res = await fetch(path, {
    method: init.method ?? (init.body ? "POST" : "GET"),
    headers,
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: { code: string; message: string } }) | null;
  if (!res.ok) {
    throw new ApiRequestError(res.status, data?.error?.code ?? "http_error", data?.error?.message ?? `Request failed (${res.status}).`);
  }
  return data as T;
}

/** Random idempotency key for a single user intent (one purchase click). */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
