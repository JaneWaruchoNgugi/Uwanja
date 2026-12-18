import "server-only";

import { z } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (code: string, message: string) => new HttpError(400, code, message);
export const unauthorized = (message = "Sign in to continue.") => new HttpError(401, "unauthenticated", message);
export const forbidden = (code: string, message: string) => new HttpError(403, code, message);
export const conflict = (code: string, message: string) => new HttpError(409, code, message);

export function jsonError(err: unknown): Response {
  if (err instanceof HttpError) {
    return Response.json({ error: { code: err.code, message: err.message } }, { status: err.status });
  }
  console.error("[api] unexpected error", err);
  return Response.json({ error: { code: "internal", message: "Something went wrong on our side. Try again shortly." } }, { status: 500 });
}

/** Wraps a route handler so thrown HttpErrors become JSON responses. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      return jsonError(err);
    }
  };
}

/** Parses and validates a JSON body with a zod schema. Bodies over `maxBytes` are refused. */
export async function readJson<T extends z.ZodType>(req: Request, schema: T, maxBytes = 256 * 1024): Promise<z.infer<T>> {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > maxBytes) throw new HttpError(413, "payload_too_large", "Request body is too large.");
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "payload_too_large", "Request body is too large.");
  let data: unknown;
  try {
    data = JSON.parse(text || "{}");
  } catch {
    throw badRequest("invalid_json", "Request body must be JSON.");
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw badRequest("invalid_input", first ? `${first.path.join(".") || "body"}: ${first.message}` : "Invalid input.");
  }
  return parsed.data;
}
