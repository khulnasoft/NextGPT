import { NextRequest, NextResponse } from "next/server";
import { getServerSideConfig } from "@/config/server";
import { hasValidStorageAccessKey } from "./access";

const STORAGE_KEY_PATTERN = /^[A-Za-z0-9_./-]{1,128}$/;

export function isValidStorageKey(key: string | null): key is string {
  return !!key && STORAGE_KEY_PATTERN.test(key) && !key.includes("..");
}

export function isStorageRequestAllowed(req: NextRequest) {
  const expected = getServerSideConfig().vercelStorageAccessKey;
  return hasValidStorageAccessKey(
    expected,
    req.headers.get("x-vercel-storage-key"),
  );
}

export function storageError(message: string, status: number) {
  return NextResponse.json({ error: true, msg: message }, { status });
}

export function storageUnauthorized() {
  return storageError("Invalid storage access key", 401);
}

export function storageNotConfigured(store: string) {
  return storageError(`${store} is not configured`, 503);
}

export async function readStorageBody(
  req: NextRequest,
): Promise<{ key: string; value: string } | null> {
  try {
    const body = (await req.json()) as { key?: unknown; value?: unknown };
    if (
      typeof body.key !== "string" ||
      typeof body.value !== "string" ||
      !isValidStorageKey(body.key)
    ) {
      return null;
    }

    return { key: body.key, value: body.value };
  } catch {
    return null;
  }
}
