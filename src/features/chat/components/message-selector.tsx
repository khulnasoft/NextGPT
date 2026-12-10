import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  useChatStore,
  type ChatMessage,
} from "@/features/chat/store/chat";
import { useAppConfig } from "@/features/settings/store/config";
import { Updater } from "@/app/typing";
import { IconButton } from "@/components/ui/button";
import { Avatar } from "@/components/ui/emoji";
import { MaskAvatar } from "@/app/components/forms/mask";
import Locale from "@/i18n/locales";

import styles from "./message-selector.module.scss";
import { getMessageTextContent } from "@/app/utils/message";
import clsx from "clsx";

const LATEST_COUNT = 4;

function isValidMessage(m: ChatMessage) {
  return Boolean(m.content) && !m.isError && !m.streaming;
}

function useShiftRange() {
  const [startIndex, setStartIndex] = useState<number>();
  const [endIndex, setEndIndex] = useState<number>();
  const [shiftDown, setShiftDown] = useState(false);

  const onClickIndex = useCallback(
    (index: number) => {
      if (shiftDown && startIndex !== undefined) {
        setEndIndex(index);
      } else {
        setStartIndex(index);
        setEndIndex(undefined);
      }
    },
    [shiftDown, startIndex],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Shift") return;
      setShiftDown(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "Shift") return;
      setShiftDown(false);
      setStartIndex(undefined);
      setEndIndex(undefined);
    };

    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return {
    onClickIndex,
    startIndex,
    endIndex,
  };
}

export function useMessageSelector() {
  const [selection, setSelection] = useState(new Set<string>());
  const updateSelection = useCallback<Updater<Set<string>>>((updater) => {
    setSelection((prev) => {
      const next = new Set(prev);
      updater(next);
      return next;
    });
  }, []);

  return {
    selection,
    updateSelection,
  };
}

const MessageSelectorRow = memo(function MessageSelectorRow(props: {
  message: ChatMessage;
  index: number;
  isSelected: boolean;
  visible: boolean;
  userAvatar: string;
  maskAvatar: string;
  fallbackModel: string;
  onToggle: (index: number, id: string) => void;
}) {
  const { message, index, isSelected, visible, onToggle } = props;
  const text = useMemo(() => getMessageTextContent(message), [message]);
  const date = useMemo(
    () => new Date(message.date).toLocaleString(),
    [message.date],
  );

  if (!visible) return null;

  const id = message.id ?? index;
  return (
    <div
      className={clsx(styles["message"], {
        [styles["message-selected"]]: isSelected,
      })}
      onClick={() => onToggle(index, id)}
    >
      <div className={styles["avatar"]}>
        {message.role === "user" ? (
          <Avatar avatar={props.userAvatar}></Avatar>
        ) : (
          <MaskAvatar
            avatar={props.maskAvatar}
            model={message.model || props.fallbackModel}
          />
        )}
      </div>
      <div className={styles["body"]}>
        <div className={styles["date"]}>{date}</div>
        <div className={clsx(styles["content"], "one-line")}>{text}</div>
      </div>

      <div className={styles["checkbox"]}>
        <input type="checkbox" checked={isSelected} readOnly></input>
      </div>
    </div>
  );
});

export function MessageSelector(props: {
  selection: Set<string>;
  updateSelection: Updater<Set<string>>;
  defaultSelectAll?: boolean;
  onSelected?: (messages: ChatMessage[]) => void;
}) {
  const session = useChatStore(
    (state) => state.sessions[state.currentSessionIndex],
  );
  const userAvatar = useAppConfig((state) => state.avatar);
  const updateSelection = props.updateSelection;

  const sessionMessages = session?.messages;
  const clearContextIndex = session?.clearContextIndex;
  const allMessages = useMemo(() => {
    if (!sessionMessages) return [];
    let startIndex = Math.max(0, clearContextIndex ?? 0);
    if (startIndex === sessionMessages.length - 1) {
      startIndex = 0;
    }
    return sessionMessages.slice(startIndex);
  }, [sessionMessages, clearContextIndex]);

  const messages = useMemo(
    () =>
      allMessages.filter(
        (m, i) =>
          m.id && // message must have id
          isValidMessage(m) &&
          (i >= allMessages.length - 1 || isValidMessage(allMessages[i + 1])),
      ),
    [allMessages],
  );
  const messageCount = messages.length;

  const [searchInput, setSearchInput] = useState("");
  const searchIds = useMemo(() => {
    const results = new Set<string>();
    if (searchInput.length > 0) {
      messages.forEach((m) => {
        if (getMessageTextContent(m).includes(searchInput)) {
          results.add(m.id!);
        }
      });
    }
    return results;
  }, [searchInput, messages]);
  const isInSearchResult = useCallback(
    (id: string) => searchInput.length === 0 || searchIds.has(id),
    [searchInput, searchIds],
  );

  // for range selection
  const { startIndex, endIndex, onClickIndex } = useShiftRange();

  const selectAll = useCallback(() => {
    updateSelection((selection) =>
      messages.forEach((m) => selection.add(m.id!)),
    );
  }, [messages, updateSelection]);

  const selectLatest = useCallback(() => {
    updateSelection((selection) => {
      selection.clear();
      messages
        .slice(messageCount - LATEST_COUNT)
        .forEach((m) => selection.add(m.id!));
    });
  }, [messageCount, messages, updateSelection]);

  const clearSelection = useCallback(() => {
    updateSelection((selection) => selection.clear());
  }, [updateSelection]);

  const onToggle = useCallback(
    (index: number, id: string) => {
      updateSelection((selection) => {
        selection.has(id) ? selection.delete(id) : selection.add(id);
      });
      onClickIndex(index);
    },
    [onClickIndex, updateSelection],
  );

  const defaultSelectAll = props.defaultSelectAll;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (defaultSelectAll) {
      selectAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (startIndex === undefined || endIndex === undefined) {
      return;
    }
    const [start, end] = [startIndex, endIndex].sort((a, b) => a - b);
    updateSelection((selection) => {
      for (let i = start; i <= end; i += 1) {
        selection.add(messages[i].id ?? i);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startIndex, endIndex]);

  if (!session) return null;

  return (
    <div className={styles["message-selector"]}>
      <div className={styles["message-filter"]}>
        <input
          type="text"
          placeholder={Locale.Select.Search}
          className={clsx(styles["filter-item"], styles["search-bar"])}
          value={searchInput}
          onInput={(e) => setSearchInput(e.currentTarget.value)}
        ></input>

        <div className={styles["actions"]}>
          <IconButton
            text={Locale.Select.All}
            bordered
            className={styles["filter-item"]}
            onClick={selectAll}
          />
          <IconButton
            text={Locale.Select.Latest}
            bordered
            className={styles["filter-item"]}
            onClick={selectLatest}
          />
          <IconButton
            text={Locale.Select.Clear}
            bordered
            className={styles["filter-item"]}
            onClick={clearSelection}
          />
        </div>
      </div>

      <div className={styles["messages"]}>
        {messages.map((m, i) => {
          const id = m.id ?? i;
          return (
            <MessageSelectorRow
              key={m.id ?? i}
              message={m}
              index={i}
              isSelected={props.selection.has(id)}
              visible={isInSearchResult(m.id!)}
              userAvatar={userAvatar}
              maskAvatar={session.mask.avatar}
              fallbackModel={session.mask.modelConfig.model}
              onToggle={onToggle}
            />
          );
        })}
      </div>
    </div>
  );
}
