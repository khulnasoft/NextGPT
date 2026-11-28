import { STORAGE_KEY } from "@/constants";
import { SyncStore } from "@/features/synchronization/store/sync";

export type VercelBlobConfig = SyncStore["vercelBlob"];
export type VercelBlobClient = ReturnType<typeof createVercelBlobClient>;

export function createVercelBlobClient(store: SyncStore) {
  const config = store.vercelBlob;
  const namespace = config.namespace || STORAGE_KEY;

  const headers = (): Record<string, string> =>
    config.accessKey ? { "x-vercel-storage-key": config.accessKey } : {};
  const path = `/api/storage/blob?key=${encodeURIComponent(namespace)}`;

  return {
    async check() {
      try {
        const res = await fetch("/api/storage/blob?check=1", {
          headers: headers(),
        });
        return res.ok;
      } catch (e) {
        console.error("[Vercel Blob] failed to check", e);
        return false;
      }
    },

    async get() {
      const res = await fetch(path, { headers: headers() });
      if (res.status === 404) return "";
      if (!res.ok) {
        throw new Error(`[Vercel Blob] get failed: ${res.status}`);
      }

      return await res.text();
    },

    async set(_: string, value: string) {
      const res = await fetch("/api/storage/blob", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...headers(),
        },
        body: JSON.stringify({ key: namespace, value }),
      });
      if (!res.ok) {
        throw new Error(`[Vercel Blob] set failed: ${res.status}`);
      }
    },
  };
}
