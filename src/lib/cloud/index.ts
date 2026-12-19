import { createWebDavClient } from "./webdav";
import { createUpstashClient } from "./upstash";
import { createVercelKvClient } from "./vercel-kv";
import { createVercelBlobClient } from "./vercel-blob";

export enum ProviderType {
  WebDAV = "webdav",
  UpStash = "upstash",
  VercelKv = "vercelKv",
  VercelBlob = "vercelBlob",
}

export const SyncClients = {
  [ProviderType.UpStash]: createUpstashClient,
  [ProviderType.WebDAV]: createWebDavClient,
  [ProviderType.VercelKv]: createVercelKvClient,
  [ProviderType.VercelBlob]: createVercelBlobClient,
} as const;

type SyncClientConfig = {
  [K in keyof typeof SyncClients]: (typeof SyncClients)[K] extends (
    _: infer C,
  ) => any
    ? C
    : never;
};

export type SyncClient = {
  get: (key: string) => Promise<string>;
  set: (key: string, value: string) => Promise<void>;
  check: () => Promise<boolean>;
};

export function createSyncClient<T extends ProviderType>(
  provider: T,
  config: SyncClientConfig[T],
): SyncClient {
  const factory = SyncClients[provider] as (
    config: SyncClientConfig[T],
  ) => SyncClient;
  return factory(config);
}
