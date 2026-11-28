import { get, list, put } from "@vercel/blob";
import { NextRequest } from "next/server";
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

const blobOptions = { access: "private" as const };

async function handle(req: NextRequest) {
  if (!isStorageRequestAllowed(req)) return storageUnauthorized();
  if (!getServerSideConfig().vercelBlobConfigured) {
    return storageNotConfigured("Vercel Blob");
  }

  try {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204 });
    }

    const url = new URL(req.url);

    if (url.searchParams.has("check")) {
      await list({ limit: 1 });
      return new Response("ok");
    }

    if (req.method === "GET") {
      const key = url.searchParams.get("key");
      if (!isValidStorageKey(key)) {
        return storageError("Invalid storage key", 400);
      }

      const blob = await get(key, { ...blobOptions, useCache: false });
      if (!blob) return new Response("", { status: 404 });
      return new Response(await new Response(blob.stream).text());
    }

    if (req.method === "POST") {
      const body = await readStorageBody(req);
      if (!body) return storageError("Invalid request body", 400);

      await put(body.key, body.value, {
        ...blobOptions,
        allowOverwrite: true,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      });
      return new Response("ok");
    }
  } catch (e) {
    console.error("[Vercel Blob] request failed", e);
    return storageError("Vercel Blob request failed", 502);
  }

  return storageError("Method not allowed", 405);
}

export const GET = handle;
export const POST = handle;
export const OPTIONS = handle;
