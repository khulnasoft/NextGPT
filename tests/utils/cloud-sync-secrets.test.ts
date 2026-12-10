import { StoreKey } from "@/constants";
import {
  AppState,
  getCloudSyncState,
  mergeCloudSyncState,
} from "../../src/app/utils/sync";

const secretKeys = [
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
];

function createAppState(secretPrefix: string, url: string): AppState {
  const accessState = Object.fromEntries([
    ...secretKeys.map((key) => [key, `${secretPrefix}-${key}`]),
    ["openaiUrl", url],
    ["lastUpdateTime", 1],
  ]);

  return {
    [StoreKey.Chat]: { sessions: [], lastUpdateTime: 1 },
    [StoreKey.Access]: accessState,
    [StoreKey.Config]: { lastUpdateTime: 1 },
    [StoreKey.Mask]: { masks: {}, lastUpdateTime: 1 },
    [StoreKey.Prompt]: { prompts: {}, lastUpdateTime: 1 },
  } as unknown as AppState;
}

describe("cloud sync access credentials", () => {
  test("omits access credentials from cloud snapshots without changing local state", () => {
    const localState = createAppState("local-secret", "https://local.example");
    const cloudSnapshot = getCloudSyncState(localState);
    const serializedSnapshot = JSON.stringify(cloudSnapshot);

    for (const key of secretKeys) {
      expect(cloudSnapshot[StoreKey.Access]).not.toHaveProperty(key);
      expect(serializedSnapshot).not.toContain(`local-secret-${key}`);
    }

    expect(cloudSnapshot[StoreKey.Access].openaiUrl).toBe(
      "https://local.example",
    );
    expect(localState[StoreKey.Access].openaiApiKey).toBe(
      "local-secret-openaiApiKey",
    );
  });

  test("keeps local credentials when merging older cloud snapshots", () => {
    const localState = createAppState("local-secret", "https://local.example");
    const remoteState = createAppState(
      "remote-secret",
      "https://remote.example",
    );

    const mergedState = mergeCloudSyncState(localState, remoteState);

    for (const key of secretKeys) {
      expect(
        mergedState[StoreKey.Access][
          key as keyof (typeof mergedState)[typeof StoreKey.Access]
        ],
      ).toBe(`local-secret-${key}`);
    }
    expect(mergedState[StoreKey.Access].openaiUrl).toBe(
      "https://remote.example",
    );
  });
});
