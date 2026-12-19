"use client";

import { ApiPath, GITHUB_MODELS_BASE_URL, GitHubModels } from "@/constants";
import {
  assistantAwareVisionPreparer,
  OpenAICompatibleApi,
  OpenAICompatibleConfig,
} from "./openai-compatible";

const config: OpenAICompatibleConfig = {
  apiPath: ApiPath.GitHubModels,
  defaultBaseUrl: GITHUB_MODELS_BASE_URL,
  customUrl: (s) => s.githubmodelsUrl,
  chatPath: GitHubModels.ChatPath,
  useThinkStream: false,
  name: "githubmodels",
  prepareMessage: assistantAwareVisionPreparer,
  listModelsPath: GitHubModels.ListModelPath,
  providerInfo: {
    id: "githubmodels",
    providerName: "GitHub Models",
    providerType: "githubmodels",
    sorted: 23,
  },
};

export class GitHubModelsApi extends OpenAICompatibleApi {
  constructor() {
    super(config);
  }
}
