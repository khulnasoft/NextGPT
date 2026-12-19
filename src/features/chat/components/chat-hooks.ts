import { useCallback, useState, type RefObject } from "react";

import { createTTSPlayer } from "@/lib/audio/audio";
import { ClientApi, type MultimodalContent } from "@/app/client/api";
import { ChatControllerPool } from "@/app/client/controller";
import { ModelProvider } from "@/constants";
import { DEFAULT_TTS_ENGINE } from "@/constants";
import { MsEdgeTTS, OUTPUT_FORMAT } from "@/app/utils/ms_edge_tts";
import { useAppConfig } from "@/features/settings/store/config";
import { useAccessStore } from "@/features/authentication/store/access";
import { useChatStore, type ChatMessage } from "@/features/chat/store/chat";
import { getMessageImages, getMessageTextContent } from "@/app/utils/message";
import { prettyObject } from "@/app/utils/format";
import { showPrompt, showToast } from "@/components/ui/ui-lib";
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

