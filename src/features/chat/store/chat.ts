
import { nanoid } from "nanoid";


import {
  StoreKey,
} from "@/constants";
import { createPersistStore } from "@/app/utils/store";
import { useAppConfig } from "@/features/settings/store/config";
import { DEFAULT_TOPIC } from "@/features/prompts/store/mask";
export { DEFAULT_TOPIC };

import {
  BOT_HELLO,
  ChatMessage,
  ChatMessageTool,
  ChatSession,
  ChatStat,
  computeSessionStat,
  createEmptySession,
  createMessage,
  DEFAULT_CHAT_STATE,
} from "./chat-utils";
import { createChatMethods } from "./chat-methods";

export {
  BOT_HELLO,
  createMessage,
};
export type {
  ChatMessage,
  ChatMessageTool,
  ChatSession,
  ChatStat,
};


export const useChatStore = createPersistStore(
  DEFAULT_CHAT_STATE,
  (set, _get) => {
    function get() {
      return {
        ..._get(),
        ...methods,
      };
    }

    const methods = createChatMethods(get, set);

    return methods;
  },
  {
    name: StoreKey.Chat,
    version: 3.4,
    migrate(persistedState, version) {
      const state = persistedState as any;
      const newState = JSON.parse(
        JSON.stringify(state),
      ) as typeof DEFAULT_CHAT_STATE;

      if (version < 2) {
        newState.sessions = [];

        const oldSessions = state.sessions;
        for (const oldSession of oldSessions) {
          const newSession = createEmptySession();
          newSession.topic = oldSession.topic;
          newSession.messages = [...oldSession.messages];
          newSession.mask.modelConfig.sendMemory = true;
          newSession.mask.modelConfig.historyMessageCount = 4;
          newSession.mask.modelConfig.compressMessageLengthThreshold = 1000;
          newState.sessions.push(newSession);
        }
      }

      if (version < 3) {
        // migrate id to nanoid
        newState.sessions.forEach((s) => {
          s.id = nanoid();
          s.messages.forEach((m) => (m.id = nanoid()));
        });
      }

      // Enable `enableInjectSystemPrompts` attribute for old sessions.
      // Resolve issue of old sessions not automatically enabling.
      if (version < 3.1) {
        newState.sessions.forEach((s) => {
          if (
            // Exclude those already set by user
            !s.mask.modelConfig.hasOwnProperty("enableInjectSystemPrompts")
          ) {
            // Because users may have changed this configuration,
            // the user's current configuration is used instead of the default
            const config = useAppConfig.getState();
            s.mask.modelConfig.enableInjectSystemPrompts =
              config.modelConfig.enableInjectSystemPrompts;
          }
        });
      }

      // add default summarize model for every session
      if (version < 3.2) {
        newState.sessions.forEach((s) => {
          const config = useAppConfig.getState();
          s.mask.modelConfig.compressModel = config.modelConfig.compressModel;
          s.mask.modelConfig.compressProviderName =
            config.modelConfig.compressProviderName;
        });
      }
      // revert default summarize model for every session
      if (version < 3.3) {
        newState.sessions.forEach((s) => {
          const config = useAppConfig.getState();
          s.mask.modelConfig.compressModel = "";
          s.mask.modelConfig.compressProviderName = "";
        });
      }

      // backfill/recompute session stats from messages for existing sessions
      if (version < 3.4) {
        newState.sessions.forEach((s) => {
          s.stat = computeSessionStat(s.messages ?? []);
        });
      }

      return newState as any;
    },
  },
);
