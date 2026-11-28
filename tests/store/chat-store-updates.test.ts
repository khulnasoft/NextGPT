import {
  createMessage,
  useChatStore,
  type ChatSession,
} from "../../src/features/chat/store/chat";

function setup() {
  const initialSession = useChatStore.getState().sessions[0];
  const message = createMessage({ role: "assistant", content: "before" });
  const session: ChatSession = {
    ...initialSession,
    id: "test-session",
    messages: [message],
  };
  useChatStore.setState({ sessions: [session], currentSessionIndex: 0 });
  return { session, message };
}

describe("chat store targeted updates", () => {
  test("updateTargetMessage replaces only the changed message", () => {
    const { session, message } = setup();
    const beforeSessions = useChatStore.getState().sessions;

    useChatStore
      .getState()
      .updateTargetMessage(session, message.id, (current) => ({
        ...current,
        content: "after",
      }));

    const afterSessions = useChatStore.getState().sessions;
    expect(afterSessions).not.toBe(beforeSessions);
    expect(afterSessions[0]).not.toBe(session);
    expect(afterSessions[0].messages[0]).not.toBe(message);
    expect(afterSessions[0].messages[0].content).toBe("after");
    expect(message.content).toBe("before");
  });

  test("updateTargetSession does not mutate the previous session state", () => {
    const { session } = setup();

    useChatStore
      .getState()
      .updateTargetSession(session, (current) => {
        current.stat.charCount += 10;
      });

    const updated = useChatStore.getState().sessions[0];
    expect(updated.stat.charCount).toBe(10);
    expect(session.stat.charCount).toBe(0);
    expect(updated).not.toBe(session);
  });
});
