import { STORAGE_KEY } from "@/constants";
import { SyncStore } from "@/features/synchronization/store/sync";

export type VercelKvConfig = SyncStore["vercelKv"];
export type VercelKvClient = ReturnType<typeof createVercelKvClient>;

const CHUNK_SIZE = 500 * 1000;

function* splitValue(value: string) {
  let start = 0;
  while (start < value.length) {
    let end = Math.min(start + CHUNK_SIZE, value.length);
    const code = value.charCodeAt(end - 1);
    if (end < value.length && code >= 0xd800 && code <= 0xdbff) {
      end -= 1;
    }

    yield value.slice(start, end);
    start = end;
  }
}

export function createVercelKvClient(store: SyncStore) {
  const config = store.vercelKv;
  const namespace = config.namespace || STORAGE_KEY;
  const chunkCountKey = `${namespace}-chunk-count`;
  const chunkKey = (index: number) => `${namespace}-chunk-${index}`;

  const headers = (): Record<string, string> =>
    config.accessKey ? { "x-vercel-storage-key": config.accessKey } : {};

  async function kvGet(key: string) {
    const res = await fetch(`/api/storage/kv?key=${encodeURIComponent(key)}`, {
      headers: headers(),
    });
    if (res.status === 404) return "";
    if (!res.ok) {
      throw new Error(`[Vercel KV] get failed: ${res.status}`);
    }

    return await res.text();
  }

  async function kvSet(key: string, value: string) {
    const res = await fetch("/api/storage/kv", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers(),
      },
      body: JSON.stringify({ key, value }),
    });
    if (!res.ok) {
      throw new Error(`[Vercel KV] set failed: ${res.status}`);
    }
  }

  return {
    async check() {
      try {
        const res = await fetch("/api/storage/kv?check=1", {
          headers: headers(),
        });
        return res.ok;
      } catch (e) {
        console.error("[Vercel KV] failed to check", e);
        return false;
      }
    },

    async get() {
      const count = Number(await kvGet(chunkCountKey));
      if (!Number.isInteger(count) || count <= 0) return "";

      const chunks = await Promise.all(
        new Array(count).fill(0).map((_, i) => kvGet(chunkKey(i))),
      );
      return chunks.join("");
    },

    async set(_: string, value: string) {
      let index = 0;
      for (const chunk of splitValue(value)) {
        await kvSet(chunkKey(index), chunk);
        index += 1;
      }
      await kvSet(chunkCountKey, index.toString());
    },
  };
}
