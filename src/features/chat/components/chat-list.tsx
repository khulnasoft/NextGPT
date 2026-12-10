import DeleteIcon from "@/app/icons/delete.svg";

import styles from "@/app/components/layout/home.module.scss";
import {
  DragDropContext,
  Droppable,
  Draggable,
  OnDragEndResponder,
} from "@hello-pangea/dnd";

import { useChatStore } from "@/features/chat/store/chat";

import Locale from "@/i18n/locales";
import { useLocation, useNavigate } from "react-router-dom";
import { Path } from "@/constants";
import { MaskAvatar } from "@/app/components/forms/mask";
import { Mask } from "@/features/prompts/store/mask";
import {
  memo,
  useCallback,
  useMemo,
  useRef,
  useEffect,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { showConfirm } from "@/components/ui/ui-lib";
import { useMobileScreen } from "@/app/utils/dom";
import clsx from "clsx";

function ChatItemBase(props: {
  onSelect?: (index: number) => void;
  onDelete?: (index: number) => void;
  title: string;
  count: number;
  lastUpdate: number;
  selected: boolean;
  id: string;
  index: number;
  narrow?: boolean;
  mask: Mask;
}) {
  const time = useMemo(
    () => new Date(props.lastUpdate).toLocaleString(),
    [props.lastUpdate],
  );
  const countLabel = useMemo(
    () => Locale.ChatItem.ChatItemCount(props.count),
    [props.count],
  );
  const { onSelect, onDelete, index } = props;
  const handleSelect = useCallback(() => {
    onSelect?.(index);
  }, [onSelect, index]);
  const handleDelete = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      onDelete?.(index);
      e.preventDefault();
      e.stopPropagation();
    },
    [onDelete, index],
  );
  const draggableRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (props.selected && draggableRef.current) {
      draggableRef.current?.scrollIntoView({
        block: "center",
      });
    }
  }, [props.selected]);

  const { pathname: currentPath } = useLocation();
  return (
    <Draggable draggableId={`${props.id}`} index={props.index}>
      {(provided) => (
        <div
          className={clsx(styles["chat-item"], {
            [styles["chat-item-selected"]]:
              props.selected &&
              (currentPath === Path.Chat || currentPath === Path.Home),
          })}
          onClick={handleSelect}
          ref={(ele) => {
            draggableRef.current = ele;
            provided.innerRef(ele);
          }}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          title={`${props.title}\n${countLabel}`}
        >
          {props.narrow ? (
            <div className={styles["chat-item-narrow"]}>
              <div className={clsx(styles["chat-item-avatar"], "no-dark")}>
                <MaskAvatar
                  avatar={props.mask.avatar}
                  model={props.mask.modelConfig.model}
                />
              </div>
              <div className={styles["chat-item-narrow-count"]}>
                {props.count}
              </div>
            </div>
          ) : (
            <>
              <div className={styles["chat-item-title"]}>{props.title}</div>
              <div className={styles["chat-item-info"]}>
                <div className={styles["chat-item-count"]}>{countLabel}</div>
                <div className={styles["chat-item-date"]}>{time}</div>
              </div>
            </>
          )}

          <div
            className={styles["chat-item-delete"]}
            onClickCapture={handleDelete}
          >
            <DeleteIcon />
          </div>
        </div>
      )}
    </Draggable>
  );
}

export const ChatItem = memo(ChatItemBase);

export function ChatList(props: { narrow?: boolean }) {
  const sessions = useChatStore((state) => state.sessions);
  const selectedIndex = useChatStore((state) => state.currentSessionIndex);
  const selectSession = useChatStore((state) => state.selectSession);
  const deleteSession = useChatStore((state) => state.deleteSession);
  const moveSession = useChatStore((state) => state.moveSession);
  const navigate = useNavigate();
  const isMobileScreen = useMobileScreen();

  const onSelect = useCallback(
    (index: number) => {
      navigate(Path.Chat);
      selectSession(index);
    },
    [navigate, selectSession],
  );

  const onDelete = useCallback(
    async (index: number) => {
      if (
        (!props.narrow && !isMobileScreen) ||
        (await showConfirm(Locale.Home.DeleteChat))
      ) {
        deleteSession(index);
      }
    },
    [deleteSession, isMobileScreen, props.narrow],
  );

  const onDragEnd = useCallback<OnDragEndResponder>(
    (result) => {
      const { destination, source } = result;
      if (!destination) {
        return;
      }

      if (
        destination.droppableId === source.droppableId &&
        destination.index === source.index
      ) {
        return;
      }

      moveSession(source.index, destination.index);
    },
    [moveSession],
  );

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <Droppable droppableId="chat-list">
        {(provided) => (
          <div
            className={styles["chat-list"]}
            ref={provided.innerRef}
            {...provided.droppableProps}
          >
            {sessions.map((item, i) => (
              <ChatItem
                title={item.topic}
                lastUpdate={item.lastUpdate}
                count={item.messages.length}
                key={item.id}
                id={item.id}
                index={i}
                selected={i === selectedIndex}
                onSelect={onSelect}
                onDelete={onDelete}
                narrow={props.narrow}
                mask={item.mask}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </DragDropContext>
  );
}
