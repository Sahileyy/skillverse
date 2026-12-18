"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { createClient } from "@ably/pubsub-device";
import type {
  ChatConversation,
  ChatMessage,
  ChatMessagePage,
  ChatUser,
} from "@/lib/validations/chat";

async function chatRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    signal: init?.signal ?? AbortSignal.timeout(40_000),
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Unable to load messages");
  return data as T;
}

function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  return [
    ...new Map(
      [...current, ...incoming].map((message) => [message.id, message]),
    ).values(),
  ].sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

type PendingMessage = ChatMessage & { status: "sending" | "failed" };

export function useChat(userId: string, recipientId: string | null) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pages, setPages] = useState<Record<string, ChatMessagePage>>({});
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [error, setError] = useState("");
  const [realtimeEnabled, setRealtimeEnabled] = useState<boolean | null>(null);
  const [connection, setConnection] = useState("Connecting…");
  const versions = useRef<Record<string, number>>({});
  const listVersion = useRef(0);
  const readThrough = useRef<Record<string, string>>({});
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const refreshConversations = useCallback(async () => {
    const version = ++listVersion.current;
    const data = await chatRequest<{
      conversations: ChatConversation[];
      realtimeEnabled: boolean;
    }>("/api/chat/conversations");
    if (!alive.current || version !== listVersion.current) return;
    setConversations(data.conversations);
    setRealtimeEnabled(data.realtimeEnabled);
    setActiveId((current) => current ?? data.conversations[0]?.id ?? null);
  }, []);

  const loadMessages = useCallback(async (id: string, before?: string) => {
    const version = before ? 0 : (versions.current[id] ?? 0) + 1;
    if (!before) versions.current[id] = version;
    const page = await chatRequest<ChatMessagePage>(
      `/api/chat/conversations/${encodeURIComponent(id)}/messages${before ? `?before=${encodeURIComponent(before)}` : ""}`,
    );
    if (!alive.current || (!before && version !== versions.current[id])) return;
    setPages((previous) => {
      const current = previous[id];
      // After a long disconnection, restart at the latest page instead of silently leaving a gap.
      const overlaps = current?.messages.some((message) =>
        page.messages.some((item) => item.id === message.id),
      );
      const combined =
        current && (before || overlaps)
          ? {
              messages: mergeMessages(current.messages, page.messages),
              nextCursor: before ? page.nextCursor : current.nextCursor,
            }
          : page;
      return { ...previous, [id]: combined };
    });
    setPending((current) =>
      current.filter(
        (message) => !page.messages.some((saved) => saved.id === message.id),
      ),
    );
  }, []);

  const startConversation = useCallback(
    async (recipient: string) => {
      const data = await chatRequest<{ conversationId: string }>(
        "/api/chat/conversations",
        {
          method: "POST",
          body: JSON.stringify({ userId: recipient }),
        },
      );
      if (!alive.current) return;
      setActiveId(data.conversationId);
      await refreshConversations();
      return data.conversationId;
    },
    [refreshConversations],
  );

  useEffect(() => {
    let cancelled = false;
    async function initialize() {
      try {
        await refreshConversations();
        if (recipientId && !cancelled) await startConversation(recipientId);
      } catch (cause) {
        if (!cancelled)
          setError(
            cause instanceof Error ? cause.message : "Unable to load messages",
          );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void initialize();
    return () => {
      cancelled = true;
    };
  }, [recipientId, refreshConversations, startConversation]);

  useEffect(() => {
    if (!activeId) return;
    void loadMessages(activeId).catch((cause: unknown) => {
      if (alive.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "Unable to load conversation",
        );
    });
  }, [activeId, loadMessages]);

  const refresh = useCallback(async () => {
    try {
      await Promise.all([
        refreshConversations(),
        activeId ? loadMessages(activeId) : Promise.resolve(),
      ]);
      if (alive.current) setError("");
    } catch (cause) {
      if (alive.current)
        setError(
          cause instanceof Error ? cause.message : "Unable to sync messages",
        );
    }
  }, [activeId, loadMessages, refreshConversations]);

  const onUpdate = useEffectEvent(() => {
    void refresh();
  });

  useEffect(() => {
    if (realtimeEnabled === null) return;
    if (!realtimeEnabled) return;
    const client = createClient({
      authUrl: "/api/chat/token",
      clientId: userId,
      autoConnect: false,
    });
    const channel = client.channels.get(`chat:user:${userId}`);
    let timer: ReturnType<typeof setTimeout> | undefined;
    function updated() {
      clearTimeout(timer);
      timer = setTimeout(() => onUpdate(), 100);
    }
    function updateConnection() {
      const connected =
        client.connection.state === "connected" && channel.state === "attached";
      setConnection(connected ? "Live" : "Reconnecting…");
      if (connected) updated();
    }
    client.connection.on(updateConnection);
    channel.on(updateConnection);
    channel.on("attached", updated);
    void channel
      .subscribe("chat.updated", updated)
      .catch(() => setConnection("Reconnecting…"));
    client.connect();
    return () => {
      clearTimeout(timer);
      channel.unsubscribe();
      channel.off();
      client.connection.off();
      client.close();
    };
  }, [userId, realtimeEnabled]);

  // Reconcile missed notifications and work without Ably while the account is being configured.
  // Hidden tabs don't poll or mark messages read.
  useEffect(() => {
    function synchronize() {
      if (document.visibilityState === "visible" && navigator.onLine)
        onUpdate();
    }
    const interval = setInterval(
      synchronize,
      connection === "Live" ? 30_000 : 5000,
    );
    window.addEventListener("focus", synchronize);
    window.addEventListener("online", synchronize);
    document.addEventListener("visibilitychange", synchronize);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", synchronize);
      window.removeEventListener("online", synchronize);
      document.removeEventListener("visibilitychange", synchronize);
    };
  }, [connection]);

  const page = activeId ? pages[activeId] : undefined;
  const lastIncoming = page?.messages
    .filter((message) => message.senderId !== userId && !message.isRead)
    .at(-1);
  const markRead = useCallback(async () => {
    if (!activeId || !lastIncoming) return;
    const id = activeId;
    const throughId = lastIncoming.id;
    if (readThrough.current[id] === throughId) return;
    readThrough.current[id] = throughId;
    try {
      await chatRequest(
        `/api/chat/conversations/${encodeURIComponent(id)}/messages`,
        {
          method: "PATCH",
          body: JSON.stringify({ throughId }),
        },
      );
      if (alive.current) await refreshConversations();
    } catch {
      // Retry the receipt on the next visible sync; it must not block sending.
      delete readThrough.current[id];
    }
  }, [activeId, lastIncoming, refreshConversations]);

  async function send(content: string, retry?: PendingMessage) {
    const id = retry?.conversationId ?? activeId;
    if (!id) return;
    const message: PendingMessage = retry ?? {
      id: crypto.randomUUID(),
      conversationId: id,
      senderId: userId,
      content: content.trim(),
      isRead: false,
      createdAt: new Date().toISOString(),
      status: "sending",
    };
    setPending((current) => [
      ...current.filter((item) => item.id !== message.id),
      { ...message, status: "sending" },
    ]);
    try {
      const data = await chatRequest<{ message: ChatMessage }>(
        `/api/chat/conversations/${encodeURIComponent(id)}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ id: message.id, content: message.content }),
        },
      );
      if (!alive.current) return;
      setPages((current) => ({
        ...current,
        [id]: {
          messages: mergeMessages(current[id]?.messages ?? [], [data.message]),
          nextCursor: current[id]?.nextCursor ?? null,
        },
      }));
      setPending((current) => current.filter((item) => item.id !== message.id));
      void refreshConversations().catch(() => {
        /* The next sync reconciles the sidebar. */
      });
    } catch (cause) {
      if (!alive.current) return;
      setPending((current) =>
        current.map((item) =>
          item.id === message.id ? { ...item, status: "failed" } : item,
        ),
      );
      setError(
        cause instanceof Error ? cause.message : "Message could not be sent",
      );
    }
  }

  async function loadOlder() {
    if (!activeId || !page?.nextCursor || isLoadingOlder) return;
    setIsLoadingOlder(true);
    try {
      await loadMessages(activeId, page.nextCursor);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to load older messages",
      );
    } finally {
      setIsLoadingOlder(false);
    }
  }

  return {
    conversations,
    activeId,
    selectConversation: setActiveId,
    messages: page?.messages ?? [],
    pending: pending.filter((message) => message.conversationId === activeId),
    isLoading,
    isThreadLoading: Boolean(activeId && !page),
    isLoadingOlder,
    hasOlder: Boolean(page?.nextCursor),
    error,
    connection:
      realtimeEnabled === false ? "Updates every 5 seconds" : connection,
    send,
    markRead,
    loadOlder,
    refresh,
    startConversation,
  };
}

export async function searchChatUsers(query: string, signal: AbortSignal) {
  return chatRequest<{ users: ChatUser[] }>(
    `/api/chat/users?q=${encodeURIComponent(query)}`,
    { signal },
  );
}
