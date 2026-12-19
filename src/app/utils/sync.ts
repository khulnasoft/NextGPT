import { ChatSession, useChatStore } from "@/features/chat/store/chat";
import { useAccessStore } from "@/features/authentication/store/access";
import { useAppConfig } from "@/features/settings/store/config";
import { useMaskStore } from "@/features/prompts/store/mask";
import { usePromptStore } from "@/features/prompts/store/prompt";
import { StoreKey } from "@/constants";
import { merge } from "./merge";

type NonFunctionKeys<T> = {
  [K in keyof T]: T[K] extends (...args: never[]) => unknown ? never : K;
}[keyof T];
type NonFunctionFields<T> = Pick<T, NonFunctionKeys<T>>;

export function getNonFunctionFileds<T extends object>(obj: T) {
  const ret: Record<string, unknown> = {};

  Object.entries(obj).map(([k, v]) => {
    if (typeof v !== "function") {
      ret[k] = v;
    }
  });

  return ret as NonFunctionFields<T>;
}

export type GetStoreState<T> = T extends { getState: () => infer U }
  ? NonFunctionFields<U>
  : never;

// Getters defer store access until the entries are read at runtime. Eager
// `useXStore.setState` references here create a module-eval-time circular
// dependency (store -> utils -> store) that breaks under ESM evaluation.
const LocalStateSetters = {
  get [StoreKey.Chat]() {
    return useChatStore.setState;
  },
  get [StoreKey.Access]() {
    return useAccessStore.setState;
  },
  get [StoreKey.Config]() {
    return useAppConfig.setState;
  },
  get [StoreKey.Mask]() {
    return useMaskStore.setState;
  },
  get [StoreKey.Prompt]() {
    return usePromptStore.setState;
  },
} as const;

const LocalStateGetters = {
  [StoreKey.Chat]: () => getNonFunctionFileds(useChatStore.getState()),
  [StoreKey.Access]: () => getNonFunctionFileds(useAccessStore.getState()),
  [StoreKey.Config]: () => getNonFunctionFileds(useAppConfig.getState()),
  [StoreKey.Mask]: () => getNonFunctionFileds(useMaskStore.getState()),
  [StoreKey.Prompt]: () => getNonFunctionFileds(usePromptStore.getState()),
} as const;

export type AppState = {
  [k in keyof typeof LocalStateGetters]: ReturnType<
    (typeof LocalStateGetters)[k]
  >;
};

type Merger<T extends keyof AppState, U = AppState[T]> = (
  localState: U,
  remoteState: U,
) => U;

type StateMerger = {
  [K in keyof AppState]: Merger<K>;
};

// we merge remote state to local state
const MergeStates: StateMerger = {
  [StoreKey.Chat]: (localState, remoteState) => {
    // merge sessions
    const localSessions: Record<string, ChatSession> = {};
    localState.sessions.forEach((s) => (localSessions[s.id] = s));

    remoteState.sessions.forEach((remoteSession) => {
      // skip empty chats
      if (remoteSession.messages.length === 0) return;

      const localSession = localSessions[remoteSession.id];
      if (!localSession) {
        // if remote session is new, just merge it
        localState.sessions.push(remoteSession);
      } else {
        // if both have the same session id, merge the messages
        const localMessageIds = new Set(localSession.messages.map((v) => v.id));
        remoteSession.messages.forEach((m) => {
          if (!localMessageIds.has(m.id)) {
            localSession.messages.push(m);
          }
        });

        // sort local messages with date field in asc order
        localSession.messages.sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
        );
      }
    });

    // sort local sessions with date field in desc order
    localState.sessions.sort(
      (a, b) =>
        new Date(b.lastUpdate).getTime() - new Date(a.lastUpdate).getTime(),
    );

    return localState;
  },
  [StoreKey.Prompt]: (localState, remoteState) => {
    localState.prompts = {
      ...remoteState.prompts,
      ...localState.prompts,
    };
    return localState;
  },
  [StoreKey.Mask]: (localState, remoteState) => {
    localState.masks = {
      ...remoteState.masks,
      ...localState.masks,
    };
    return localState;
  },
  [StoreKey.Config]: mergeWithUpdate<AppState[StoreKey.Config]>,
  [StoreKey.Access]: mergeWithUpdate<AppState[StoreKey.Access]>,
};

export function getLocalAppState() {
  const appState = Object.fromEntries(
    Object.entries(LocalStateGetters).map(([key, getter]) => {
      return [key, getter()];
    }),
  ) as AppState;

  return appState;
}

export function setLocalAppState(appState: AppState) {
  Object.entries(LocalStateSetters).forEach(([key, setter]) => {
    setter(appState[key as keyof AppState]);
  });
}

export function mergeAppState(localState: AppState, remoteState: AppState) {
  Object.keys(localState).forEach(<T extends keyof AppState>(k: string) => {
    const key = k as T;
    const localStoreState = localState[key];
    const remoteStoreState = remoteState[key];
    MergeStates[key](localStoreState, remoteStoreState);
  });

  return localState;
}

const CLOUD_SYNC_SECRET_KEYS = [
  "accessCode",
  "openaiApiKey",
  "azureApiKey",
  "googleApiKey",
  "anthropicApiKey",
  "baiduApiKey",
  "baiduSecretKey",
  "bytedanceApiKey",
  "alibabaApiKey",
  "moonshotApiKey",
  "stabilityApiKey",
  "tencentSecretKey",
  "tencentSecretId",
  "iflytekApiKey",
  "iflytekApiSecret",
  "deepseekApiKey",
  "xaiApiKey",
  "chatglmApiKey",
  "siliconflowApiKey",
  "ai302ApiKey",
  "token",
] as const;

const CLOUD_SYNC_SECRET_KEY_SET = new Set<string>(CLOUD_SYNC_SECRET_KEYS);
type CloudSyncAccessState = Omit<
  AppState[StoreKey.Access],
  Extract<
    (typeof CLOUD_SYNC_SECRET_KEYS)[number],
    keyof AppState[StoreKey.Access]
  >
>;
type CloudSyncState = Omit<AppState, StoreKey.Access> & {
  [StoreKey.Access]: CloudSyncAccessState;
};

export function getCloudSyncState(appState: AppState): CloudSyncState {
  const accessState = Object.fromEntries(
    Object.entries(appState[StoreKey.Access]).filter(
      ([key]) => !CLOUD_SYNC_SECRET_KEY_SET.has(key),
    ),
  ) as CloudSyncAccessState;

  return { ...appState, [StoreKey.Access]: accessState };
}

export function mergeCloudSyncState(
  localState: AppState,
  remoteState: AppState,
) {
  const localAccessState = localState[StoreKey.Access] as Record<
    string,
    unknown
  >;
  const remoteAccessState = {
    ...(remoteState[StoreKey.Access] as Record<string, unknown>),
  };

  CLOUD_SYNC_SECRET_KEYS.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(localAccessState, key)) {
      remoteAccessState[key] = localAccessState[key];
    } else {
      delete remoteAccessState[key];
    }
  });

  const stateWithLocalSecrets = {
    ...remoteState,
    [StoreKey.Access]: remoteAccessState as AppState[StoreKey.Access],
  };
  return mergeAppState(localState, stateWithLocalSecrets);
}

/**
 * Merge state with `lastUpdateTime`, older state will be override
 */
export function mergeWithUpdate<T extends { lastUpdateTime?: number }>(
  localState: T,
  remoteState: T,
) {
  const localUpdateTime = localState.lastUpdateTime ?? 0;
  const remoteUpdateTime = localState.lastUpdateTime ?? 1;

  if (localUpdateTime < remoteUpdateTime) {
    merge(remoteState, localState);
    return { ...remoteState };
  } else {
    merge(localState, remoteState);
    return { ...localState };
  }
}
