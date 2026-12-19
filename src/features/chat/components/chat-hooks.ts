import {
  useCallback,
  useEffect,
  useState,
  type ClipboardEvent,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { useNavigate } from "react-router-dom";

import { createTTSPlayer } from "@/lib/audio/audio";
import { ClientApi, type MultimodalContent } from "@/app/client/api";
import { ChatControllerPool } from "@/app/client/controller";
import { ModelProvider } from "@/constants";
import { DEFAULT_TTS_ENGINE } from "@/constants";
import { MsEdgeTTS, OUTPUT_FORMAT } from "@/app/utils/ms_edge_tts";
import { useAppConfig } from "@/features/settings/store/config";
import { useAccessStore } from "@/features/authentication/store/access";
import {
  useChatStore,
  type ChatMessage,
  type ChatSession,
} from "@/features/chat/store/chat";
import { computeSessionStat } from "@/features/chat/store/chat-utils";
import { getMessageImages, getMessageTextContent } from "@/app/utils/message";
import { prettyObject } from "@/app/utils/format";
import { showConfirm, showPrompt, showToast } from "@/components/ui/ui-lib";
import { useCommand } from "@/app/command";
import { copyToClipboard } from "@/app/utils/dom";
import { isVisionModel } from "@/app/utils/model-detect";
import { uploadImage as uploadImageRemote } from "@/app/utils/chat";
import { Path } from "@/constants";
import Locale from "@/i18n/locales";
import type { RenderMessage } from "./chat-message";

const ttsPlayer = createTTSPlayer();

export function useChatSpeech() {
    const [speechStatus, setSpeechStatus] = useState(false);
    const [speechLoading, setSpeechLoading] = useState(false);

    const openaiSpeech = useCallback(async (text: string) => {
      if (speechStatus) {
        ttsPlayer.stop();
        setSpeechStatus(false);
      } else {
        var api: ClientApi;
        api = new ClientApi(ModelProvider.GPT);
        const config = useAppConfig.getState();
        setSpeechLoading(true);
        ttsPlayer.init();
        let audioBuffer: ArrayBuffer;
        const { markdownToTxt } = require("markdown-to-txt");
        const textContent = markdownToTxt(text);
        if (config.ttsConfig.engine !== DEFAULT_TTS_ENGINE) {
          const edgeVoiceName = useAccessStore.getState().edgeVoiceName();
          const tts = new MsEdgeTTS();
          await tts.setMetadata(
            edgeVoiceName,
            OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
          );
          audioBuffer = await tts.toArrayBuffer(textContent);
        } else {
          audioBuffer = await api.llm.speech({
            model: config.ttsConfig.model,
            input: textContent,
            voice: config.ttsConfig.voice,
            speed: config.ttsConfig.speed,
          });
        }
        setSpeechStatus(true);
        ttsPlayer
          .play(audioBuffer, () => {
            setSpeechStatus(false);
          })
          .catch((e) => {
            console.error("[OpenAI Speech]", e);
            showToast(prettyObject(e));
            setSpeechStatus(false);
          })
          .finally(() => setSpeechLoading(false));
      }
    }, [speechStatus]);
  return { speechStatus, speechLoading, openaiSpeech };
}

export function useChatMessageActions(deps: {
  setIsLoading: (v: boolean) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  setShowPromptModal: (v: boolean) => void;
}) {
  const { setIsLoading, inputRef, setShowPromptModal } = deps;

    const onUserStop = useCallback((messageId: string) => {
      ChatControllerPool.stop(
        useChatStore.getState().currentSession().id,
        messageId,
      );
    }, []);

    const onEditMessage = useCallback(async (message: RenderMessage) => {
      const store = useChatStore.getState();
      const current = store.currentSession();
      const newMessage = await showPrompt(
        Locale.Chat.Actions.Edit,
        getMessageTextContent(message),
        10,
      );
      if (newMessage === null) return;
      let newContent: string | MultimodalContent[] = newMessage;
      const images = getMessageImages(message);
      if (images.length > 0) {
        newContent = [{ type: "text", text: newMessage }];
        for (let i = 0; i < images.length; i++) {
          newContent.push({
            type: "image_url",
            image_url: { url: images[i] },
          });
        }
      }
      store.updateTargetSession(current, (session) => {
        const messageIndex = session.messages.findIndex(
          (m) => m.id === message.id,
        );
        if (messageIndex >= 0) {
          // Replace rather than mutate so memoized rows (and the text cache in
          // MessageSelector) see the new content; other messages keep their
          // identities.
          session.messages[messageIndex] = {
            ...session.messages[messageIndex],
            content: newContent,
          };
          session.stat = computeSessionStat(session.messages);
          return;
        }

        const contextIndex = session.mask.context.findIndex(
          (m) => m.id === message.id,
        );
        if (contextIndex >= 0) {
          const context = session.mask.context.slice();
          context[contextIndex] = {
            ...context[contextIndex],
            content: newContent,
          };
          session.mask = { ...session.mask, context };
        }
      });
    }, []);

    const deleteMessage = useCallback((msgId?: string) => {
      const store = useChatStore.getState();
      store.updateTargetSession(store.currentSession(), (current) => {
        current.messages = current.messages.filter((m) => m.id !== msgId);
        current.stat = computeSessionStat(current.messages);
      });
    }, []);

    const onResend = useCallback(
      (message: ChatMessage) => {
        const store = useChatStore.getState();
        const current = store.currentSession();
        const resendingIndex = current.messages.findIndex(
          (m) => m.id === message.id,
        );

        if (resendingIndex < 0 || resendingIndex >= current.messages.length) {
          console.error("[Chat] failed to find resending message", message);
          return;
        }

        let userMessage: ChatMessage | undefined;
        let botMessage: ChatMessage | undefined;

        if (message.role === "assistant") {
          botMessage = message;
          for (let i = resendingIndex; i >= 0; i -= 1) {
            if (current.messages[i].role === "user") {
              userMessage = current.messages[i];
              break;
            }
          }
        } else if (message.role === "user") {
          userMessage = message;
          for (let i = resendingIndex; i < current.messages.length; i += 1) {
            if (current.messages[i].role === "assistant") {
              botMessage = current.messages[i];
              break;
            }
          }
        }

        if (userMessage === undefined) {
          console.error("[Chat] failed to resend", message);
          return;
        }

        deleteMessage(userMessage.id);
        deleteMessage(botMessage?.id);

        setIsLoading(true);
        const textContent = getMessageTextContent(userMessage);
        const images = getMessageImages(userMessage);
        store
          .onUserInput(textContent, images)
          .then(() => setIsLoading(false));
        inputRef.current?.focus();
      },
      [deleteMessage, setIsLoading, inputRef],
    );

    const onPinMessage = useCallback((message: ChatMessage) => {
      const store = useChatStore.getState();
      store.updateTargetSession(store.currentSession(), (current) => {
        current.mask.context.push(message);
      });

      showToast(Locale.Chat.Actions.PinToastContent, {
        text: Locale.Chat.Actions.PinToastAction,
        onClick: () => {
          setShowPromptModal(true);
        },
      });
    }, [setShowPromptModal]);

  return {
    onUserStop,
    onEditMessage,
    deleteMessage,
    onResend,
    onPinMessage,
  };
}


export function useChatImageUpload(deps: {
  attachImages: string[];
  setAttachImages: Dispatch<SetStateAction<string[]>>;
  setUploading: Dispatch<SetStateAction<boolean>>;
}) {
  const { attachImages, setAttachImages, setUploading } = deps;

  const handlePaste = useCallback(
    async (event: ClipboardEvent<HTMLTextAreaElement>) => {
      const currentModel =
        useChatStore.getState().currentSession().mask.modelConfig.model;
      if (!isVisionModel(currentModel)) {
        return;
      }
      const items = (event.clipboardData || window.clipboardData).items;
      for (const item of items) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          event.preventDefault();
          const file = item.getAsFile();
          if (file) {
            const images: string[] = [];
            images.push(...attachImages);
            images.push(
              ...(await new Promise<string[]>((res, rej) => {
                setUploading(true);
                const imagesData: string[] = [];
                uploadImageRemote(file)
                  .then((dataUrl) => {
                    imagesData.push(dataUrl);
                    setUploading(false);
                    res(imagesData);
                  })
                  .catch((e) => {
                    setUploading(false);
                    rej(e);
                  });
              })),
            );
            const imagesLength = images.length;

            if (imagesLength > 3) {
              images.splice(3, imagesLength - 3);
            }
            setAttachImages(images);
          }
        }
      }
    },
    [attachImages, setAttachImages, setUploading],
  );

  async function uploadImage() {
    const images: string[] = [];
    images.push(...attachImages);

    images.push(
      ...(await new Promise<string[]>((res, rej) => {
        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.accept =
          "image/png, image/jpeg, image/webp, image/heic, image/heif";
        fileInput.multiple = true;
        fileInput.onchange = (event: Event) => {
          setUploading(true);
          const files = (event.target as HTMLInputElement).files!;
          const imagesData: string[] = [];
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            uploadImageRemote(file)
              .then((dataUrl) => {
                imagesData.push(dataUrl);
                if (
                  imagesData.length === 3 ||
                  imagesData.length === files.length
                ) {
                  setUploading(false);
                  res(imagesData);
                }
              })
              .catch((e) => {
                setUploading(false);
                rej(e);
              });
          }
        };
        fileInput.click();
      })),
    );

    const imagesLength = images.length;
    if (imagesLength > 3) {
      images.splice(3, imagesLength - 3);
    }
    setAttachImages(images);
  }

  return { handlePaste, uploadImage };
}

export function useChatCommands(deps: {
  setUserInput: Dispatch<SetStateAction<string>>;
  doSubmit: (text: string) => void;
}) {
  const { setUserInput, doSubmit } = deps;

  useCommand({
    fill: setUserInput,
    submit: (text) => {
      doSubmit(text);
    },
    code: (text) => {
      const accessStore = useAccessStore.getState();
      if (accessStore.disableFastLink) return;
      showConfirm(Locale.URLCommand.Code + `code = ${text}`).then((res) => {
        if (res) {
          accessStore.update((access) => (access.accessCode = text));
        }
      });
    },
    settings: (text) => {
      const accessStore = useAccessStore.getState();
      if (accessStore.disableFastLink) return;

      try {
        const payload = JSON.parse(text) as {
          key?: string;
          url?: string;
        };

        if (payload.key || payload.url) {
          showConfirm(
            Locale.URLCommand.Settings +
              `\n${JSON.stringify(payload, null, 4)}`,
          ).then((res) => {
            if (!res) return;
            if (payload.key) {
              accessStore.update(
                (access) => (access.openaiApiKey = payload.key!),
              );
            }
            if (payload.url) {
              accessStore.update((access) => (access.openaiUrl = payload.url!));
            }
            accessStore.update((access) => (access.useCustomConfig = true));
          });
        }
      } catch {
        console.error("[Command] failed to get settings from url: ", text);
      }
    },
  });
}

export function useChatShortcuts(deps: {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  messages: ChatMessage[];
  session: ChatSession;
}) {
  const { inputRef, messages, session } = deps;
  const navigate = useNavigate();
  const [showShortcutKeyModal, setShowShortcutKeyModal] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // 打开新聊天 command + shift + o
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "o"
      ) {
        event.preventDefault();
        setTimeout(() => {
          useChatStore.getState().newSession();
          navigate(Path.Chat);
        }, 10);
      }
      // 聚焦聊天输入 shift + esc
      else if (event.shiftKey && event.key.toLowerCase() === "escape") {
        event.preventDefault();
        inputRef.current?.focus();
      }
      // 复制最后一个代码块 command + shift + ;
      else if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.code === "Semicolon"
      ) {
        event.preventDefault();
        const copyCodeButton =
          document.querySelectorAll<HTMLElement>(".copy-code-button");
        if (copyCodeButton.length > 0) {
          copyCodeButton[copyCodeButton.length - 1].click();
        }
      }
      // 复制最后一个回复 command + shift + c
      else if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "c"
      ) {
        event.preventDefault();
        const lastNonUserMessage = messages
          .filter((message) => message.role !== "user")
          .pop();
        if (lastNonUserMessage) {
          const lastMessageContent = getMessageTextContent(lastNonUserMessage);
          copyToClipboard(lastMessageContent);
        }
      }
      // 展示快捷键 command + /
      else if ((event.metaKey || event.ctrlKey) && event.key === "/") {
        event.preventDefault();
        setShowShortcutKeyModal(true);
      }
      // 清除上下文 command + shift + backspace
      else if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "backspace"
      ) {
        event.preventDefault();
        useChatStore.getState().updateTargetSession(session, (session) => {
          if (session.clearContextIndex === session.messages.length) {
            session.clearContextIndex = undefined;
          } else {
            session.clearContextIndex = session.messages.length;
            session.memoryPrompt = ""; // will clear memory
          }
        });
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [inputRef, messages, navigate, session]);

  return { showShortcutKeyModal, setShowShortcutKeyModal };
}
