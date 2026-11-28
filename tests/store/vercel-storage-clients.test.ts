import { jest } from "@jest/globals";
import { createVercelBlobClient } from "../../src/lib/cloud/vercel-blob";
import { createVercelKvClient } from "../../src/lib/cloud/vercel-kv";

type FetchCall = { url: string; init?: RequestInit };

describe("Vercel storage sync clients", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function mockFetch(handler: (call: FetchCall) => any) {
    (globalThis as any).fetch = jest.fn(
      async (url: any, init?: RequestInit) =>
        handler({ url: String(url), init }) as any,
    );
  }

  test("Vercel KV writes chunks and the chunk count", async () => {
    const calls: FetchCall[] = [];
    mockFetch((call) => {
      calls.push(call);
      return { ok: true, status: 200, text: async () => "ok" };
    });

    const store = {
      vercelKv: { namespace: "backup", accessKey: "secret" },
    } as any;
    await createVercelKvClient(store).set("", "hello world");

    expect(calls).toHaveLength(2);
    expect(calls[0].init?.method).toBe("POST");
    expect(calls[0].init?.body).toContain("backup-chunk-0");
    expect(calls[1].init?.body).toContain("backup-chunk-count");
    expect((calls[0].init?.headers as any)["x-vercel-storage-key"]).toBe(
      "secret",
    );
  });

  test("Vercel KV reads and joins all chunks", async () => {
    mockFetch(({ url }) => {
      const value = url.includes("chunk-count")
        ? "2"
        : url.includes("chunk-0")
          ? "hello "
          : url.includes("chunk-1")
            ? "world"
            : "";
      return { ok: true, status: 200, text: async () => value };
    });

    const store = {
      vercelKv: { namespace: "backup", accessKey: "" },
    } as any;
    await expect(createVercelKvClient(store).get()).resolves.toBe("hello world");
  });

  test("Vercel KV check reports a failed server as unavailable", async () => {
    mockFetch(() => ({ ok: false, status: 503 }));

    const store = {
      vercelKv: { namespace: "backup", accessKey: "" },
    } as any;
    await expect(createVercelKvClient(store).check()).resolves.toBe(false);
  });

  test("Vercel Blob uses the namespace as its object key", async () => {
    const calls: FetchCall[] = [];
    mockFetch((call) => {
      calls.push(call);
      return { ok: true, status: 200, text: async () => "backup-data" };
    });

    const store = {
      vercelBlob: { namespace: "backup", accessKey: "secret" },
    } as any;
    const client = createVercelBlobClient(store);

    await expect(client.get()).resolves.toBe("backup-data");
    await client.set("", "new-data");

    expect(calls[0].url).toContain("/api/storage/blob?key=backup");
    expect(calls[1].init?.method).toBe("POST");
    expect(calls[1].init?.body).toBe(
      JSON.stringify({ key: "backup", value: "new-data" }),
    );
  });
});
