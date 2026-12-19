import { getMessageTextContent } from "@/app/utils/message";
import { trimTopic } from "@/app/utils/dom";
import { isDalle3 } from "@/app/utils/model-detect";

import { indexedDBStorage } from "@/app/utils/indexedDB-storage";
import { nanoid } from "nanoid";
import type {
  ClientApi,
  MultimodalContent,
} from "@/app/client/api";
import { getClientApi } from "@/app/client/api";
import { ChatControllerPool } from "@/app/client/controller";
import { showToast } from "@/components/ui/ui-lib";
import {
  DEFAULT_SYSTEM_TEMPLATE,
  ServiceProvider,
} from "@/constants";
import Locale from "@/i18n/locales";
import { prettyObject } from "@/app/utils/format";
import { estimateTokenLength } from "@/app/utils/token";
import { useAppConfig } from "@/features/settings/store/config";
import { useAccessStore } from "@/features/authentication/store/access";
import { Mask, DEFAULT_TOPIC } from "@/features/prompts/store/mask";
import { executeMcpAction, isMcpEnabled } from "@/features/mcp/actions";
import { getMcpEnabledOnce } from "@/features/mcp/enabled-client";
import { extractMcpJson, isMcpJson } from "@/features/mcp/utils";

import {
  ChatMessage,
  ChatMessageTool,
  ChatSession,
  computeSessionStat,
  countMessages,
  createEmptySession,
  createMessage,
  DEFAULT_CHAT_STATE,
  fillTemplateWith,
  getLocalStorage,
  getMcpSystemPrompt,
  getSummarizeModel,
} from "./chat-utils";

const STREAM_FLUSH_INTERVAL = 33;

type ChatStoreState = typeof DEFAULT_CHAT_STATE;

export interface ChatStoreMethods {
  forkSession(): void;
  clearSessions(): void;
  selectSession(index: number): void;
  moveSession(from: number, to: number): void;
  newSession(mask?: Mask): void;
  nextSession(delta: number): void;
  deleteSession(index: number): void;
  currentSession(): ChatSession;
  updateTargetMessage(
    targetSession: ChatSession,
    targetMessageId: string,
    updater: (message: ChatMessage) => ChatMessage,
  ): void;
  onNewMessage(message: ChatMessage, targetSession: ChatSession): void;
  onUserInput(
    content: string,
    attachImages?: string[],
    isMcpResponse?: boolean,
  ): Promise<void>;
  getMemoryPrompt(): ChatMessage | undefined;
  getMessagesWithMemory(): Promise<ChatMessage[]>;
  updateMessage(
    sessionIndex: number,
    messageIndex: number,
    updater: (message?: ChatMessage) => void,
  ): void;
  resetSession(session: ChatSession): void;
  summarizeSession(
    refreshTitle: boolean | undefined,
    targetSession: ChatSession,
  ): void;
  updateStat(message: ChatMessage, session: ChatSession): void;
  updateTargetSession(
    targetSession: ChatSession,
    updater: (session: ChatSession) => void,
  ): void;
  clearAllData(): Promise<void>;
  setLastInput(lastInput: string): void;
  checkMcpJson(message: ChatMessage): Promise<void>;
}

type SetChatStore = (
  partial:
    | ChatStoreState
    | Partial<ChatStoreState>
    | ((state: ChatStoreState) => ChatStoreState | Partial<ChatStoreState>),
  replace?: boolean,
) => void;

export function createChatMethods(
  get: () => ChatStoreState & ChatStoreMethods,
  set: SetChatStore,
): ChatStoreMethods {
  return {
      forkSession() {
        // 获取当前会话
        const currentSession = get().currentSession();
        if (!currentSession) return;

        const newSession = createEmptySession();

        newSession.topic = currentSession.topic;
        // 深拷贝消息
        newSession.messages = currentSession.messages.map((msg) => ({
          ...msg,
          id: nanoid(), // 生成新的消息 ID
        }));
        newSession.stat = computeSessionStat(newSession.messages);
        newSession.mask = {
          ...currentSession.mask,
          modelConfig: {
            ...currentSession.mask.modelConfig,
          },
        };

        set((state) => ({
          currentSessionIndex: 0,
          sessions: [newSession, ...state.sessions],
        }));
      },

      clearSessions() {
        set(() => ({
          sessions: [createEmptySession()],
          currentSessionIndex: 0,
        }));
      },

      selectSession(index: number) {
        set({
          currentSessionIndex: index,
        });
      },

      moveSession(from: number, to: number) {
        set((state) => {
          const { sessions, currentSessionIndex: oldIndex } = state;

          // move the session
          const newSessions = [...sessions];
          const session = newSessions[from];
          newSessions.splice(from, 1);
          newSessions.splice(to, 0, session);

          // modify current session id
          let newIndex = oldIndex === from ? to : oldIndex;
          if (oldIndex > from && oldIndex <= to) {
            newIndex -= 1;
          } else if (oldIndex < from && oldIndex >= to) {
            newIndex += 1;
          }

          return {
            currentSessionIndex: newIndex,
            sessions: newSessions,
          };
        });
      },

      newSession(mask?: Mask) {
        const session = createEmptySession();

        if (mask) {
          const config = useAppConfig.getState();
          const globalModelConfig = config.modelConfig;

          session.mask = {
            ...mask,
            modelConfig: {
              ...globalModelConfig,
              ...mask.modelConfig,
            },
          };
          session.topic = mask.name;
        }

        set((state) => ({
          currentSessionIndex: 0,
          sessions: [session].concat(state.sessions),
        }));
      },

      nextSession(delta: number) {
        const n = get().sessions.length;
        const limit = (x: number) => (x + n) % n;
        const i = get().currentSessionIndex;
        get().selectSession(limit(i + delta));
      },

      deleteSession(index: number) {
        const deletingLastSession = get().sessions.length === 1;
        const deletedSession = get().sessions.at(index);

        if (!deletedSession) return;

        const sessions = get().sessions.slice();
        sessions.splice(index, 1);

        const currentIndex = get().currentSessionIndex;
        let nextIndex = Math.min(
          currentIndex - Number(index < currentIndex),
          sessions.length - 1,
        );

        if (deletingLastSession) {
          nextIndex = 0;
          sessions.push(createEmptySession());
        }

        // for undo delete action
        const restoreState = {
          currentSessionIndex: get().currentSessionIndex,
          sessions: get().sessions.slice(),
        };

        set(() => ({
          currentSessionIndex: nextIndex,
          sessions,
        }));

        showToast(
          Locale.Home.DeleteToast,
          {
            text: Locale.Home.Revert,
            onClick() {
              set(() => restoreState);
            },
          },
          5000,
        );
      },

      currentSession() {
        let index = get().currentSessionIndex;
        const sessions = get().sessions;

        if (index < 0 || index >= sessions.length) {
          index = Math.min(sessions.length - 1, Math.max(0, index));
          set(() => ({ currentSessionIndex: index }));
        }

        const session = sessions[index];

        return session;
      },

      updateTargetMessage(
        targetSession: ChatSession,
        targetMessageId: string,
        updater: (message: ChatMessage) => ChatMessage,
      ) {
        const sessions = get().sessions;
        const sessionIndex = sessions.findIndex(
          (session) => session.id === targetSession.id,
        );
        if (sessionIndex < 0) return;

        const session = sessions[sessionIndex];
        const messageIndex = session.messages.findIndex(
          (message) => message.id === targetMessageId,
        );
        if (messageIndex < 0) return;

        const messages = session.messages.slice();
        messages[messageIndex] = updater(messages[messageIndex]);

        const nextSessions = sessions.slice();
        nextSessions[sessionIndex] = { ...session, messages };
        set(() => ({ sessions: nextSessions }));
      },

      onNewMessage(message: ChatMessage, targetSession: ChatSession) {
        get().updateTargetSession(targetSession, (session) => {
          session.lastUpdate = Date.now();
          // Recompute from stored messages to avoid drift from incremental
          // accounting (streaming updates, edits, partial/error endings).
          session.stat = computeSessionStat(session.messages);
        });

        void get().checkMcpJson(message);

        get().summarizeSession(false, targetSession);
      },

      async onUserInput(
        content: string,
        attachImages?: string[],
        isMcpResponse?: boolean,
      ) {
        const session = get().currentSession();
        const modelConfig = session.mask.modelConfig;

        // MCP Response no need to fill template
        let mContent: string | MultimodalContent[] = isMcpResponse
          ? content
          : fillTemplateWith(content, modelConfig);

        if (!isMcpResponse && attachImages && attachImages.length > 0) {
          mContent = [
            ...(content ? [{ type: "text" as const, text: content }] : []),
            ...attachImages.map((url) => ({
              type: "image_url" as const,
              image_url: { url },
            })),
          ];
        }

        let userMessage: ChatMessage = createMessage({
          role: "user",
          content: mContent,
          isMcpResponse,
        });

        const botMessage: ChatMessage = createMessage({
          role: "assistant",
          streaming: true,
          model: modelConfig.model,
        });

        let pendingContent: string | undefined;
        let flushTimer: ReturnType<typeof setTimeout> | null = null;

        const updateStreamingMessage = (patch: Partial<ChatMessage>) => {
          get().updateTargetMessage(session, botMessage.id, (message) => ({
            ...message,
            ...patch,
          }));
        };

        const flushContent = (
          finalContent?: string | MultimodalContent[],
          patch?: Partial<ChatMessage>,
        ) => {
          if (flushTimer !== null) {
            clearTimeout(flushTimer);
            flushTimer = null;
          }
          const content = finalContent ?? pendingContent;
          pendingContent = undefined;
          if (content === undefined && !patch) return;
          updateStreamingMessage({
            ...(content === undefined ? {} : { content }),
            ...(finalContent === undefined && content !== undefined
              ? { streaming: true }
              : {}),
            ...patch,
          });
        };

        const scheduleContent = (content: string) => {
          pendingContent = content;
          if (flushTimer === null) {
            flushTimer = setTimeout(flushContent, STREAM_FLUSH_INTERVAL);
          }
        };

        // get recent messages
        const recentMessages = await get().getMessagesWithMemory();
        const sendMessages = recentMessages.concat(userMessage);
        const messageIndex = session.messages.length + 1;

        // save user's and bot's message
        get().updateTargetSession(session, (session) => {
          const savedUserMessage = {
            ...userMessage,
            content: mContent,
          };
          session.messages = session.messages.concat([
            savedUserMessage,
            botMessage,
          ]);
          // Update stats immediately so the header reflects the new user message.
          session.stat = computeSessionStat(session.messages);
        });

        const api: ClientApi = getClientApi(modelConfig.providerName);
        // make request
        api.llm.chat({
          messages: sendMessages,
          config: { ...modelConfig, stream: true },
          onUpdate(message) {
            botMessage.streaming = true;
            if (message) {
              botMessage.content = message;
              scheduleContent(message);
            }
          },
          async onFinish(message) {
            botMessage.streaming = false;
            if (message) {
              botMessage.content = message;
              botMessage.date = new Date().toLocaleString();
              flushContent(message, {
                streaming: false,
                date: botMessage.date,
              });
              get().onNewMessage(botMessage, session);
            } else {
              flushContent(undefined, { streaming: false });
              // No final message payload; keep any streamed content and
              // recompute stats so partial/error-adjacent endings stay accurate.
              get().updateTargetSession(session, (s) => {
                s.stat = computeSessionStat(s.messages);
              });
            }
            ChatControllerPool.remove(session.id, botMessage.id);
          },
          onBeforeTool(tool: ChatMessageTool) {
            (botMessage.tools = botMessage?.tools || []).push(tool);
            updateStreamingMessage({ tools: botMessage.tools.slice() });
          },
          onAfterTool(tool: ChatMessageTool) {
            botMessage?.tools?.forEach((t, i, tools) => {
              if (tool.id == t.id) {
                tools[i] = { ...tool };
              }
            });
            updateStreamingMessage({ tools: botMessage.tools?.slice() });
          },
          onError(error) {
            const isAborted = error.message?.includes?.("aborted");
            if (pendingContent !== undefined) {
              botMessage.content = pendingContent;
            }
            const botContent = getMessageTextContent(botMessage);
            botMessage.content = botContent +
              "\n\n" +
              prettyObject({
                error: true,
                message: error.message,
              });
            botMessage.streaming = false;
            userMessage.isError = !isAborted;
            botMessage.isError = !isAborted;
            flushContent(botMessage.content, {
              streaming: false,
              isError: botMessage.isError,
            });
            get().updateTargetMessage(session, userMessage.id, (message) => ({
              ...message,
              isError: userMessage.isError,
            }));
            // Error text was appended after stat accounting; recompute to
            // keep session stats accurate.
            get().updateTargetSession(session, (s) => {
              s.stat = computeSessionStat(s.messages);
            });
            ChatControllerPool.remove(
              session.id,
              botMessage.id ?? messageIndex,
            );

            console.error("[Chat] failed ", error);
          },
          onController(controller) {
            // collect controller for stop/retry
            ChatControllerPool.addController(
              session.id,
              botMessage.id ?? messageIndex,
              controller,
            );
          },
        });
      },

      getMemoryPrompt() {
        const session = get().currentSession();

        if (session.memoryPrompt.length) {
          return {
            role: "system",
            content: Locale.Store.Prompt.History(session.memoryPrompt),
            date: "",
          } as ChatMessage;
        }
      },

      async getMessagesWithMemory() {
        const session = get().currentSession();
        const modelConfig = session.mask.modelConfig;
        const clearContextIndex = session.clearContextIndex ?? 0;
        const messages = session.messages.slice();
        const totalMessageCount = session.messages.length;

        // in-context prompts
        const contextPrompts = session.mask.context.slice();

        // system prompts, to get close to OpenAI Web ChatGPT
        const shouldInjectSystemPrompts =
          modelConfig.enableInjectSystemPrompts &&
          (session.mask.modelConfig.model.startsWith("gpt-") ||
            session.mask.modelConfig.model.startsWith("chatgpt-"));

        const mcpEnabled = await isMcpEnabled();
        const mcpSystemPrompt = mcpEnabled
          ? await getMcpSystemPrompt(useAccessStore.getState().accessCode)
          : "";

        var systemPrompts: ChatMessage[] = [];

        if (shouldInjectSystemPrompts) {
          systemPrompts = [
            createMessage({
              role: "system",
              content:
                fillTemplateWith("", {
                  ...modelConfig,
                  template: DEFAULT_SYSTEM_TEMPLATE,
                }) + mcpSystemPrompt,
            }),
          ];
        } else if (mcpEnabled) {
          systemPrompts = [
            createMessage({
              role: "system",
              content: mcpSystemPrompt,
            }),
          ];
        }

        if (shouldInjectSystemPrompts || mcpEnabled) {
          console.log(
            "[Global System Prompt] ",
            systemPrompts.at(0)?.content ?? "empty",
          );
        }
        const memoryPrompt = get().getMemoryPrompt();
        // long term memory
        const shouldSendLongTermMemory =
          modelConfig.sendMemory &&
          session.memoryPrompt &&
          session.memoryPrompt.length > 0 &&
          session.lastSummarizeIndex > clearContextIndex;
        const longTermMemoryPrompts =
          shouldSendLongTermMemory && memoryPrompt ? [memoryPrompt] : [];
        const longTermMemoryStartIndex = session.lastSummarizeIndex;

        // short term memory
        const shortTermMemoryStartIndex = Math.max(
          0,
          totalMessageCount - modelConfig.historyMessageCount,
        );

        // lets concat send messages, including 4 parts:
        // 0. system prompt: to get close to OpenAI Web ChatGPT
        // 1. long term memory: summarized memory messages
        // 2. pre-defined in-context prompts
        // 3. short term memory: latest n messages
        // 4. newest input message
        const memoryStartIndex = shouldSendLongTermMemory
          ? Math.min(longTermMemoryStartIndex, shortTermMemoryStartIndex)
          : shortTermMemoryStartIndex;
        // and if user has cleared history messages, we should exclude the memory too.
        const contextStartIndex = Math.max(clearContextIndex, memoryStartIndex);
        const maxTokenThreshold = modelConfig.max_tokens;

        // get recent messages as much as possible
        const reversedRecentMessages = [];
        for (
          let i = totalMessageCount - 1, tokenCount = 0;
          i >= contextStartIndex && tokenCount < maxTokenThreshold;
          i -= 1
        ) {
          const msg = messages[i];
          if (!msg || msg.isError) continue;
          tokenCount += estimateTokenLength(getMessageTextContent(msg));
          reversedRecentMessages.push(msg);
        }
        // concat all messages
        const recentMessages = [
          ...systemPrompts,
          ...longTermMemoryPrompts,
          ...contextPrompts,
          ...reversedRecentMessages.reverse(),
        ];

        return recentMessages;
      },

      updateMessage(
        sessionIndex: number,
        messageIndex: number,
        updater: (message?: ChatMessage) => void,
      ) {
        const sessions = get().sessions.slice();
        const currentSession = sessions.at(sessionIndex);
        if (!currentSession) return;

        const messages = currentSession.messages.slice();
        const message = messages.at(messageIndex);
        if (!message) return;

        const nextMessage = { ...message };
        updater(nextMessage);
        messages[messageIndex] = nextMessage;
        sessions[sessionIndex] = {
          ...currentSession,
          messages,
          stat: computeSessionStat(messages),
        };
        set(() => ({ sessions }));
      },

      resetSession(session: ChatSession) {
        get().updateTargetSession(session, (session) => {
          session.messages = [];
          session.memoryPrompt = "";
          session.stat = { tokenCount: 0, wordCount: 0, charCount: 0 };
          session.lastSummarizeIndex = 0;
        });
      },

      summarizeSession(
        refreshTitle: boolean = false,
        targetSession: ChatSession,
      ) {
        const config = useAppConfig.getState();
        const session = targetSession;
        const modelConfig = session.mask.modelConfig;
        // skip summarize when using dalle3?
        if (isDalle3(modelConfig.model)) {
          return;
        }

        // if not config compressModel, then using getSummarizeModel
        const [model, providerName] = modelConfig.compressModel
          ? [modelConfig.compressModel, modelConfig.compressProviderName]
          : getSummarizeModel(
              session.mask.modelConfig.model,
              session.mask.modelConfig.providerName,
            );
        const api: ClientApi = getClientApi(providerName as ServiceProvider);

        // remove error messages if any
        const messages = session.messages;

        // should summarize topic after chating more than 50 words
        const SUMMARIZE_MIN_LEN = 50;
        if (
          (config.enableAutoGenerateTitle &&
            session.topic === DEFAULT_TOPIC &&
            countMessages(messages) >= SUMMARIZE_MIN_LEN) ||
          refreshTitle
        ) {
          const startIndex = Math.max(
            0,
            messages.length - modelConfig.historyMessageCount,
          );
          const topicMessages = messages
            .slice(
              startIndex < messages.length ? startIndex : messages.length - 1,
              messages.length,
            )
            .concat(
              createMessage({
                role: "user",
                content: Locale.Store.Prompt.Topic,
              }),
            );
          api.llm.chat({
            messages: topicMessages,
            config: {
              model,
              stream: false,
              providerName,
            },
            onFinish(message, responseRes) {
              if (responseRes?.status === 200) {
                get().updateTargetSession(
                  session,
                  (session) =>
                    (session.topic =
                      typeof message === "string" && message.length > 0
                        ? trimTopic(message)
                        : DEFAULT_TOPIC),
                );
              }
            },
          });
        }
        const summarizeIndex = Math.max(
          session.lastSummarizeIndex,
          session.clearContextIndex ?? 0,
        );
        let toBeSummarizedMsgs = messages
          .filter((msg) => !msg.isError)
          .slice(summarizeIndex);

        const historyMsgLength = countMessages(toBeSummarizedMsgs);

        if (historyMsgLength > (modelConfig?.max_tokens || 4000)) {
          const n = toBeSummarizedMsgs.length;
          toBeSummarizedMsgs = toBeSummarizedMsgs.slice(
            Math.max(0, n - modelConfig.historyMessageCount),
          );
        }
        const memoryPrompt = get().getMemoryPrompt();
        if (memoryPrompt) {
          // add memory prompt
          toBeSummarizedMsgs.unshift(memoryPrompt);
        }

        const lastSummarizeIndex = session.messages.length;

        console.log(
          "[Chat History] ",
          toBeSummarizedMsgs,
          historyMsgLength,
          modelConfig.compressMessageLengthThreshold,
        );

        if (
          historyMsgLength > modelConfig.compressMessageLengthThreshold &&
          modelConfig.sendMemory
        ) {
          /** Destruct max_tokens while summarizing
           * this param is just shit
           **/
          const { max_tokens, ...modelcfg } = modelConfig;
          api.llm.chat({
            messages: toBeSummarizedMsgs.concat(
              createMessage({
                role: "system",
                content: Locale.Store.Prompt.Summarize,
                date: "",
              }),
            ),
            config: {
              ...modelcfg,
              stream: true,
              model,
              providerName,
            },
            onUpdate(message) {
              session.memoryPrompt = message;
            },
            onFinish(message, responseRes) {
              if (responseRes?.status === 200) {
                const text = typeof message === "string" ? message : "";
                get().updateTargetSession(session, (session) => {
                  session.lastSummarizeIndex = lastSummarizeIndex;
                  session.memoryPrompt = text; // Update the memory prompt for stored it in local storage
                });
              }
            },
            onError(err) {
              console.error("[Summarize] ", err);
            },
          });
        }
      },

      updateStat(message: ChatMessage, session: ChatSession) {
        get().updateTargetSession(session, (session) => {
          const text = getMessageTextContent(message);
          if (!session.stat) {
            session.stat = { tokenCount: 0, wordCount: 0, charCount: 0 };
          }
          session.stat.charCount =
            (session.stat.charCount ?? 0) + text.length;
          session.stat.wordCount =
            (session.stat.wordCount ?? 0) +
            (text.trim() ? text.trim().split(/\s+/).length : 0);
          session.stat.tokenCount =
            (session.stat.tokenCount ?? 0) + estimateTokenLength(text);
        });
      },
      updateTargetSession(
        targetSession: ChatSession,
        updater: (session: ChatSession) => void,
      ) {
        const sessions = get().sessions;
        const index = sessions.findIndex((s) => s.id === targetSession.id);
        if (index < 0) return;

        const currentSession = sessions[index];
        const session: ChatSession = {
          ...currentSession,
          messages: currentSession.messages.slice(),
          stat: { ...currentSession.stat },
        };
        updater(session);

        const nextSessions = sessions.slice();
        nextSessions[index] = session;
        set(() => ({ sessions: nextSessions }));
      },
      async clearAllData() {
        await indexedDBStorage.clear();
        getLocalStorage().clear();
        location.reload();
      },
      setLastInput(lastInput: string) {
        set({
          lastInput,
        });
      },

      /** check if the message contains MCP JSON and execute the MCP action */
      async checkMcpJson(message: ChatMessage) {
        try {
          if (!(await getMcpEnabledOnce())) return;

          const content = getMessageTextContent(message);
          if (isMcpJson(content)) {
            const mcpRequest = extractMcpJson(content);
            if (mcpRequest) {
              console.debug("[MCP Request]", mcpRequest);

              executeMcpAction(
                mcpRequest.clientId,
                mcpRequest.mcp,
                useAccessStore.getState().accessCode,
              )
                .then((result) => {
                  console.log("[MCP Response]", result);
                  const mcpResponse =
                    typeof result === "object"
                      ? JSON.stringify(result)
                      : String(result);
                  get().onUserInput(
                    `\`\`\`json:mcp-response:${mcpRequest.clientId}\n${mcpResponse}\n\`\`\``,
                    [],
                    true,
                  );
                })
                .catch((error) => showToast("MCP execution failed", error));
            }
          }
        } catch (error) {
          console.error("[Check MCP JSON]", error);
        }
      },
  };
}
