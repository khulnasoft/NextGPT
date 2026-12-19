/* eslint-disable @next/next/no-img-element -- renders arbitrary user/generated/remote images (blob:, data:, CDN) that next/image cannot optimize */
import React, {
  Fragment,
  memo,
  RefObject,
} from "react";

import EditIcon from "@/app/icons/rename.svg";
import CopyIcon from "@/app/icons/copy.svg";
import SpeakIcon from "@/app/icons/speak.svg";
import SpeakStopIcon from "@/app/icons/speak-stop.svg";
import dynamic from "next/dynamic";
import LoadingIcon from "@/app/icons/three-dots.svg";
import LoadingButtonIcon from "@/app/icons/loading.svg";
import ResetIcon from "@/app/icons/reload.svg";
import DeleteIcon from "@/app/icons/clear.svg";
import PinIcon from "@/app/icons/pin.svg";
import ConfirmIcon from "@/app/icons/confirm.svg";
import CloseIcon from "@/app/icons/close.svg";

import StopIcon from "@/app/icons/pause.svg";
import {
  useChatStore,
  type ChatMessage,
} from "@/features/chat/store/chat";



import {
  copyToClipboard,
} from "@/app/utils/dom";
import {
  getMessageImages,
  getMessageTextContent,
} from "@/app/utils/message";


import { safeLocalStorage } from "@/lib/storage/storage";



import Locale from "@/i18n/locales";

import { IconButton } from "@/components/ui/button";
import styles from "./chat.module.scss";





import { Avatar } from "@/components/ui/emoji";
import { MaskAvatar } from "@/app/components/forms/mask";

import { ChatAction } from "./chat-actions";

export { ChatAction };

let _localStorage: ReturnType<typeof safeLocalStorage> | null = null;

export type RenderMessage = ChatMessage & { preview?: boolean };

const Markdown = dynamic(async () => (await import("@/app/components/markdown/markdown")).Markdown, {
  loading: () => <LoadingIcon />,
});

export function ClearContextDivider() {
  const chatStore = useChatStore();
  const session = chatStore.currentSession();

  return (
    <div
      className={styles["clear-context"]}
      onClick={() =>
        chatStore.updateTargetSession(
          session,
          (session) => (session.clearContextIndex = undefined),
        )
      }
    >
      <div className={styles["clear-context-tips"]}>{Locale.Context.Clear}</div>
      <div className={styles["clear-context-revert-btn"]}>
        {Locale.Context.Revert}
      </div>
    </div>
  );
}



export function DeleteImageButton(props: { deleteImage: () => void }) {
  return (
    <div className={styles["delete-image"]} onClick={props.deleteImage}>
      <DeleteIcon />
    </div>
  );
}


export function ChatMessageRowBase(props: {
  message: RenderMessage;
  index: number;
  contextLength: number;
  messagesLength: number;
  clearContextIndex: number;
  fontSize?: number;
  fontFamily?: string;
  parentRef: RefObject<HTMLDivElement | null>;
  avatar: string;
  maskAvatar: string;
  defaultModel: string;
  enableTts: boolean;
  speechStatus: boolean;
  isMobileScreen: boolean;
  onEdit: (message: RenderMessage) => void;
  onStop: (messageId: string) => void;
  onRetry: (message: RenderMessage) => void;
  onDelete: (messageId: string) => void;
  onPin: (message: RenderMessage) => void;
  onSpeech: (text: string) => void;
  onSetInput: (text: string) => void;
}) {
  const message = props.message;
  const i = props.index;
  const isUser = message.role === "user";
  const isContext = i < props.contextLength;
  const showActions =
    i > 0 &&
    !(message.preview || message.content.length === 0) &&
    !isContext;
  const showTyping = message.preview || message.streaming;
  const textContent = getMessageTextContent(message);
  const images = getMessageImages(message);

  return (
    <Fragment>
      <div
        className={
          isUser ? styles["chat-message-user"] : styles["chat-message"]
        }
      >
        <div className={styles["chat-message-container"]}>
          <div className={styles["chat-message-header"]}>
            <div className={styles["chat-message-avatar"]}>
              <div className={styles["chat-message-edit"]}>
                <IconButton
                  icon={<EditIcon />}
                  aria={Locale.Chat.Actions.Edit}
                  onClick={() => props.onEdit(message)}
                ></IconButton>
              </div>
              {isUser ? (
                <Avatar avatar={props.avatar} />
              ) : (
                <>
                  {["system"].includes(message.role) ? (
                    <Avatar avatar="2699-fe0f" />
                  ) : (
                    <MaskAvatar
                      avatar={props.maskAvatar}
                      model={message.model || props.defaultModel}
                    />
                  )}
                </>
              )}
            </div>
            {!isUser && (
              <div className={styles["chat-model-name"]}>{message.model}</div>
            )}

            {showActions && (
              <div className={styles["chat-message-actions"]}>
                <div className={styles["chat-input-actions"]}>
                  {message.streaming ? (
                    <ChatAction
                      text={Locale.Chat.Actions.Stop}
                      icon={<StopIcon />}
                      onClick={() => props.onStop(message.id ?? i)}
                    />
                  ) : (
                    <>
                      <ChatAction
                        text={Locale.Chat.Actions.Retry}
                        icon={<ResetIcon />}
                        onClick={() => props.onRetry(message)}
                      />

                      <ChatAction
                        text={Locale.Chat.Actions.Delete}
                        icon={<DeleteIcon />}
                        onClick={() => props.onDelete(message.id ?? i)}
                      />

                      <ChatAction
                        text={Locale.Chat.Actions.Pin}
                        icon={<PinIcon />}
                        onClick={() => props.onPin(message)}
                      />
                      <ChatAction
                        text={Locale.Chat.Actions.Copy}
                        icon={<CopyIcon />}
                        onClick={() => copyToClipboard(textContent)}
                      />
                      {props.enableTts && (
                        <ChatAction
                          text={
                            props.speechStatus
                              ? Locale.Chat.Actions.StopSpeech
                              : Locale.Chat.Actions.Speech
                          }
                          icon={
                            props.speechStatus ? (
                              <SpeakStopIcon />
                            ) : (
                              <SpeakIcon />
                            )
                          }
                          onClick={() => props.onSpeech(textContent)}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
          {message?.tools?.length == 0 && showTyping && (
            <div className={styles["chat-message-status"]}>
              {Locale.Chat.Typing}
            </div>
          )}
          {/*@ts-ignore*/}
          {message?.tools?.length > 0 && (
            <div className={styles["chat-message-tools"]}>
              {message?.tools?.map((tool) => (
                <div
                  key={tool.id}
                  title={tool?.errorMsg}
                  className={styles["chat-message-tool"]}
                >
                  {tool.isError === false ? (
                    <ConfirmIcon />
                  ) : tool.isError === true ? (
                    <CloseIcon />
                  ) : (
                    <LoadingButtonIcon />
                  )}
                  <span>{tool?.function?.name}</span>
                </div>
              ))}
            </div>
          )}
          <div className={styles["chat-message-item"]}>
            <Markdown
              content={textContent}
              loading={
                (message.preview || message.streaming) &&
                message.content.length === 0 &&
                !isUser
              }
              onDoubleClickCapture={() => {
                if (!props.isMobileScreen) return;
                props.onSetInput(textContent);
              }}
              fontSize={props.fontSize}
              fontFamily={props.fontFamily}
              parentRef={props.parentRef}
              defaultShow={i >= props.messagesLength - 6}
            />
            {images.length == 1 && (
              <img
                className={styles["chat-message-item-image"]}
                src={images[0]}
                alt=""
              />
            )}
            {images.length > 1 && (
              <div
                className={styles["chat-message-item-images"]}
                style={
                  {
                    "--image-count": images.length,
                  } as React.CSSProperties
                }
              >
                {images.map((image, index) => {
                  return (
                    <img
                      className={styles["chat-message-item-image-multi"]}
                      key={index}
                      src={image}
                      alt=""
                    />
                  );
                })}
              </div>
            )}
          </div>
          {message?.audio_url && (
            <div className={styles["chat-message-audio"]}>
              <audio src={message.audio_url} controls />
            </div>
          )}

          <div className={styles["chat-message-action-date"]}>
            {isContext ? Locale.Chat.IsContext : message.date.toLocaleString()}
          </div>
        </div>
      </div>
      {i === props.clearContextIndex - 1 && <ClearContextDivider />}
    </Fragment>
  );
}

export const ChatMessageRow = memo(ChatMessageRowBase);

