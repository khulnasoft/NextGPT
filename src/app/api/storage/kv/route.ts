import { Redis } from "@upstash/redis";
import { NextRequest } from "next/server";
import { STORAGE_KEY } from "@/constants";
import { getServerSideConfig } from "@/config/server";
import {
  isStorageRequestAllowed,
  isValidStorageKey,
  readStorageBody,
  storageError,
  storageNotConfigured,
  storageUnauthorized,
} from "../shared";

export const runtime = "edge";

function getRedis() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

  if (!url || !token) return null;

  return new Redis({ url, token, automaticDeserialization: false });
}

async function handle(req: NextRequest) {
  if (!isStorageRequestAllowed(req)) return storageUnauthorized();
  if (!getServerSideConfig().vercelKvConfigured) {
    return storageNotConfigured("Vercel KV");
  }

  const redis = getRedis();
  if (!redis) return storageNotConfigured("Vercel KV");

  try {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204 });
    }

    const url = new URL(req.url);

    if (url.searchParams.has("check")) {
      await redis.get(`${STORAGE_KEY}-check`);
      return new Response("ok");
    }

    if (req.method === "GET") {
      const key = url.searchParams.get("key");
      if (!isValidStorageKey(key)) {
        return storageError("Invalid storage key", 400);
      }

      const value = await redis.get<string>(key);
      if (value === null) return new Response("", { status: 404 });
      return new Response(value);
    }

    if (req.method === "POST") {
      const body = await readStorageBody(req);
      if (!body) return storageError("Invalid request body", 400);

      await redis.set(body.key, body.value);
      return new Response("ok");
    }
  } catch (e) {
    console.error("[Vercel KV] request failed", e);
    return storageError("Vercel KV request failed", 502);
  }

  return storageError("Method not allowed", 405);
}

export const GET = handle;
export const POST = handle;
export const OPTIONS = handle;
