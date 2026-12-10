import { getClientConfig } from "@/config/client";
import { ApiPath, STORAGE_KEY, StoreKey } from "@/constants";
import { createPersistStore } from "@/app/utils/store";
import {
  AppState,
  getCloudSyncState,
  getLocalAppState,
  GetStoreState,
  mergeAppState,
  mergeCloudSyncState,
  setLocalAppState,
} from "@/app/utils/sync";
import { downloadAs, readFromFile } from "@/app/utils/dom";
import { showToast } from "@/components/ui/ui-lib";
import Locale from "@/i18n/locales";
import { createSyncClient, ProviderType } from "@/lib/cloud";

export interface WebDavConfig {
  server: string;
  username: string;
  password: string;
}

const isApp = !!getClientConfig()?.isApp;
export type SyncStore = GetStoreState<typeof useSyncStore>;

const DEFAULT_SYNC_STATE = {
  provider: ProviderType.WebDAV,
  useProxy: true,
  proxyUrl: ApiPath.Cors as string,

  webdav: {
    endpoint: "",
    username: "",
    password: "",
  },

  upstash: {
    endpoint: "",
    username: STORAGE_KEY,
    apiKey: "",
  },

  vercelKv: {
    namespace: STORAGE_KEY,
    accessKey: "",
  },

  vercelBlob: {
    namespace: STORAGE_KEY,
    accessKey: "",
  },

  lastSyncTime: 0,
  lastProvider: "",
};

const REQUIRED_CONFIG_FIELDS: Record<ProviderType, string[]> = {
  [ProviderType.WebDAV]: ["endpoint", "username", "password"],
  [ProviderType.UpStash]: ["endpoint", "username", "apiKey"],
  [ProviderType.VercelKv]: ["namespace"],
  [ProviderType.VercelBlob]: ["namespace"],
};

export const useSyncStore = createPersistStore(
  DEFAULT_SYNC_STATE,
  (set, get) => ({
    cloudSync() {
      const provider = get().provider;
      const config = get()[provider] as unknown as Record<string, unknown>;
      return REQUIRED_CONFIG_FIELDS[provider].every(
        (field) => !!config[field] && String(config[field]).length > 0,
      );
    },

    markSyncTime() {
      set({ lastSyncTime: Date.now(), lastProvider: get().provider });
    },

    export() {
      const state = getLocalAppState();
      const datePart = isApp
        ? `${new Date().toLocaleDateString().replace(/\//g, "_")} ${new Date()
            .toLocaleTimeString()
            .replace(/:/g, "_")}`
        : new Date().toLocaleString();

      const fileName = `Backup-${datePart}.json`;
      downloadAs(JSON.stringify(state), fileName);
    },

    async import() {
      const rawContent = await readFromFile();

      try {
        const remoteState = JSON.parse(rawContent) as AppState;
        const localState = getLocalAppState();
        mergeAppState(localState, remoteState);
        setLocalAppState(localState);
        location.reload();
      } catch (e) {
        console.error("[Import]", e);
        showToast(Locale.Settings.Sync.ImportFailed);
      }
    },

    getClient() {
      const provider = get().provider;
      const client = createSyncClient(provider, get());
      return client;
    },

    async sync() {
      const localState = getLocalAppState();
      const provider = get().provider;
      const config = get()[provider] as {
        username?: string;
        namespace?: string;
      };
      const key = config.username || config.namespace || STORAGE_KEY;
      const client = this.getClient();

      try {
        const remoteState = await client.get(key);
        if (!remoteState || remoteState === "") {
          await client.set(key, JSON.stringify(getCloudSyncState(localState)));
          console.log(
            "[Sync] Remote state is empty, using local state instead.",
          );
          return;
        } else {
          const parsedRemoteState = JSON.parse(
            await client.get(key),
          ) as AppState;
          mergeCloudSyncState(localState, parsedRemoteState);
          setLocalAppState(localState);
        }
      } catch (e) {
        console.log("[Sync] failed to get remote state", e);
        throw e;
      }

      await client.set(key, JSON.stringify(getCloudSyncState(localState)));

      this.markSyncTime();
    },

    async check() {
      const client = this.getClient();
      return await client.check();
    },
  }),
  {
    name: StoreKey.Sync,
    version: 1.3,

    migrate(persistedState, version) {
      const newState = persistedState as typeof DEFAULT_SYNC_STATE;

      if (version < 1.3) {
        newState.vercelKv = { namespace: STORAGE_KEY, accessKey: "" };
        newState.vercelBlob = { namespace: STORAGE_KEY, accessKey: "" };
      }

      if (version < 1.1) {
        newState.upstash.username = STORAGE_KEY;
      }

      if (version < 1.2) {
        if (
          (persistedState as typeof DEFAULT_SYNC_STATE).proxyUrl ===
          "/api/cors/"
        ) {
          newState.proxyUrl = "";
        }
      }

      return newState as any;
    },
  },
);
