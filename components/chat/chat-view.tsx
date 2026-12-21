"use client";
import { ReportButton } from "@/components/ui/report-button";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLoginModal } from "@/components/auth/login-modal-provider";
import { useAuth } from "@/components/auth/auth-context";
import { searchChatUsers, useChat } from "@/components/chat/use-chat";
import type { ChatUser } from "@/lib/validations/chat";

function Avatar({ user }: { user: ChatUser }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-indigo-50 text-sm font-bold text-indigo-700">
      {user.image ? (
        <Image
          src={user.image}
          alt=""
          width={40}
          height={40}
          unoptimized
          className="size-full object-cover"
        />
      ) : (
        user.name
          .split(/\s+/)
          .map((part) => part[0])
          .slice(0, 2)
          .join("")
      )}
    </span>
  );
}

function messageTime(value: string) {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function MessageText({ content }: { content: string }) {
  return (
    <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
      {content.split(/(https?:\/\/[^\s]+)/g).map((part, index) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  );
}

function ShareCallDialog({
  onClose,
  onShare,
}: {
  onClose: () => void;
  onShare: (content: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [topic, setTopic] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const url = new URL(meetingUrl);
      if (url.protocol !== "https:")
        throw new Error("Use an HTTPS meeting link");
      const schedule = time
        ? `\n${new Date(time).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} (${Intl.DateTimeFormat().resolvedOptions().timeZone})`
        : "";
      onShare(`Video call: ${topic.trim()}${schedule}\n${url.href}`);
      onClose();
    } catch {
      setError("Enter a valid HTTPS meeting link");
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="share-call-title"
      onCancel={onClose}
      className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-center justify-between">
        <h2 id="share-call-title" className="text-lg font-bold">
          Share a video call
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="rounded-lg px-2 py-1 hover:bg-slate-100"
        >
          ✕
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Create a call in Google Meet, Zoom, or your preferred service, then
        share its link here.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <label className="block text-xs font-semibold">
          Topic
          <input
            autoFocus
            required
            maxLength={120}
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            className="mt-1 block w-full rounded-xl border border-slate-200 p-3 font-normal"
          />
        </label>
        <label className="block text-xs font-semibold">
          Meeting link
          <input
            type="url"
            required
            maxLength={1000}
            placeholder="https://meet.google.com/..."
            value={meetingUrl}
            onChange={(event) => setMeetingUrl(event.target.value)}
            className="mt-1 block w-full rounded-xl border border-slate-200 p-3 font-normal"
          />
        </label>
        <label className="block text-xs font-semibold">
          Time (optional, your local time)
          <input
            type="datetime-local"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            className="mt-1 block w-full rounded-xl border border-slate-200 p-3 font-normal"
          />
        </label>
        {error && (
          <p role="alert" className="text-xs text-rose-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="w-full rounded-xl bg-slate-900 p-3 text-sm font-semibold text-white"
        >
          Share in chat
        </button>
      </form>
    </dialog>
  );
}

function ChatWorkspace({
  userId,
  recipientId,
}: {
  userId: string;
  recipientId: string | null;
}) {
  const chat = useChat(userId, recipientId);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [isNewChat, setIsNewChat] = useState(false);
  const [people, setPeople] = useState<ChatUser[]>([]);
  const [peopleError, setPeopleError] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchedQuery, setSearchedQuery] = useState("");
  const [startingUser, setStartingUser] = useState<string | null>(null);
  const [showThread, setShowThread] = useState(Boolean(recipientId));
  const [shareCall, setShareCall] = useState(false);
  const scrollArea = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const active = chat.conversations.find(
    (conversation) => conversation.id === chat.activeId,
  );
  const filtered = chat.conversations.filter((conversation) =>
    conversation.user.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const latest = chat.messages.at(-1)?.id;
  const pendingLatest = chat.pending.at(-1)?.id;
  const markRead = chat.markRead;
  const markVisibleRead = useCallback(() => {
    const area = scrollArea.current;
    if (
      area &&
      area.getClientRects().length > 0 &&
      area.scrollHeight - area.scrollTop - area.clientHeight < 120 &&
      document.visibilityState === "visible" &&
      document.hasFocus()
    ) {
      void markRead();
    }
  }, [markRead]);

  useEffect(() => {
    if (followLatest.current && scrollArea.current)
      scrollArea.current.scrollTop = scrollArea.current.scrollHeight;
  }, [latest, pendingLatest, chat.activeId, showThread]);

  useEffect(() => {
    markVisibleRead();
    window.addEventListener("focus", markVisibleRead);
    window.addEventListener("resize", markVisibleRead);
    document.addEventListener("visibilitychange", markVisibleRead);
    return () => {
      window.removeEventListener("focus", markVisibleRead);
      window.removeEventListener("resize", markVisibleRead);
      document.removeEventListener("visibilitychange", markVisibleRead);
    };
  }, [markVisibleRead, showThread]);

  useEffect(() => {
    if (!isNewChat) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (search.trim().length < 2) {
        setPeople([]);
        setSearching(false);
        return;
      }
      setSearching(true);
      setPeopleError("");
      try {
        const data = await searchChatUsers(search, controller.signal);
        if (!controller.signal.aborted) setPeople(data.users);
      } catch (cause) {
        if (!controller.signal.aborted)
          setPeopleError(
            cause instanceof Error ? cause.message : "Unable to find people",
          );
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
          setSearchedQuery(search.trim());
        }
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, isNewChat]);

  async function start(user: ChatUser) {
    setStartingUser(user.id);
    setPeopleError("");
    try {
      await chat.startConversation(user.id);
      setIsNewChat(false);
      setSearch("");
      setInput("");
      setShowThread(true);
      followLatest.current = true;
    } catch (cause) {
      setPeopleError(
        cause instanceof Error ? cause.message : "Unable to start conversation",
      );
    } finally {
      setStartingUser(null);
    }
  }

  function send(event: FormEvent) {
    event.preventDefault();
    if (!input.trim() || chat.isThreadLoading || !active) return;
    followLatest.current = true;
    void chat.send(input);
    setInput("");
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="view-breadcrumb mb-4 flex items-center gap-2 text-xs font-medium text-slate-500">
        <Link href="/">Home</Link>
        <span>/</span>
        <span className="font-semibold text-slate-900">Direct Messages</span>
      </div>
      {chat.error && (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
        >
          <span>{chat.error}</span>
          <button
            type="button"
            onClick={() => void chat.refresh()}
            className="shrink-0 font-bold underline"
          >
            Refresh
          </button>
        </div>
      )}
      <div className="clay-card chat-layout grid h-[min(760px,calc(100dvh-210px))] min-h-[460px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white md:grid-cols-12">
        <aside
          className={`${showThread ? "hidden md:flex" : "flex"} min-h-0 flex-col border-r border-slate-100 bg-slate-50/40 md:col-span-4`}
        >
          <div className="border-b border-slate-100 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-lg font-bold">
                {isNewChat ? "New message" : "Messages"}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setIsNewChat(!isNewChat);
                  setSearch("");
                  setPeopleError("");
                }}
                className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700"
              >
                {isNewChat ? "Cancel" : "+ New chat"}
              </button>
            </div>
            <label className="sr-only" htmlFor="chat-search">
              {isNewChat ? "Find people" : "Search chats"}
            </label>
            <input
              id="chat-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              maxLength={80}
              placeholder={
                isNewChat ? "Find someone by name…" : "Search chats…"
              }
              className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs focus:border-indigo-500 focus:outline-none"
            />
            <p className="mt-2 text-[10px] text-slate-500" role="status">
              {chat.connection}
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-slate-100">
            {isNewChat ? (
              <>
                {peopleError && (
                  <p role="alert" className="p-4 text-xs text-rose-600">
                    {peopleError}
                  </p>
                )}
                {searching ||
                (search.trim().length >= 2 &&
                  searchedQuery !== search.trim()) ? (
                  <p role="status" className="p-4 text-xs text-slate-500">
                    Searching…
                  </p>
                ) : search.trim().length < 2 ? (
                  <p className="p-4 text-xs text-slate-500">
                    Type at least two characters to find a mentor or peer.
                  </p>
                ) : people.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">No people found.</p>
                ) : (
                  people.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      disabled={startingUser !== null}
                      onClick={() => void start(person)}
                      className="flex w-full items-center gap-3 p-4 text-left hover:bg-indigo-50 disabled:opacity-50"
                    >
                      <Avatar user={person} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">
                          {person.name}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {startingUser === person.id
                            ? "Starting…"
                            : person.profile?.headline ||
                              person.role.toLowerCase()}
                        </span>
                      </span>
                    </button>
                  ))
                )}
              </>
            ) : chat.isLoading ? (
              <p role="status" className="p-4 text-sm text-slate-500">
                Loading conversations…
              </p>
            ) : filtered.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">
                {search
                  ? "No chats match your search."
                  : "No conversations yet. Start a new chat with a mentor or peer."}
              </p>
            ) : (
              filtered.map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  aria-pressed={chat.activeId === conversation.id}
                  onClick={() => {
                    followLatest.current = true;
                    chat.selectConversation(conversation.id);
                    setShowThread(true);
                    setInput("");
                  }}
                  className={`flex w-full items-start gap-3 p-4 text-left transition-colors ${chat.activeId === conversation.id ? "bg-indigo-50/60" : "hover:bg-slate-100/60"}`}
                >
                  <Avatar user={conversation.user} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold">
                        {conversation.user.name}
                      </span>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {new Date(conversation.updatedAt).toLocaleDateString(
                          [],
                          { month: "short", day: "numeric" },
                        )}
                      </span>
                    </span>
                    <span className="mt-1 block truncate text-[11px] text-slate-500">
                      {conversation.lastMessage?.content || "Say hello!"}
                    </span>
                  </span>
                  {conversation.unreadCount > 0 && (
                    <span
                      aria-label={`${conversation.unreadCount} unread messages`}
                      className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
                    >
                      {conversation.unreadCount}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </aside>
        <section
          aria-label="Message thread"
          className={`${showThread ? "flex" : "hidden md:flex"} min-h-0 min-w-0 flex-col md:col-span-8`}
        >
          {active ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    aria-label="Back to conversations"
                    onClick={() => setShowThread(false)}
                    className="p-1 md:hidden"
                  >
                    ←
                  </button>
                  <Avatar user={active.user} />
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold">
                      {active.user.name}
                    </h2>
                    <p className="truncate text-[11px] text-slate-500">
                      {active.user.profile?.headline ||
                        (active.user.role === "MENTOR" ? "Mentor" : active.user.role === "COMPANY" ? "Company" : "Peer")}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    disabled={chat.isThreadLoading}
                    onClick={() => setShareCall(true)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
                  >
                    Share call
                  </button>
                  <Link
                    href={`/mentor/${active.user.id}`}
                    className="hidden rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white sm:block"
                  >
                    View profile
                  </Link>
                </div>
              </div>
              <div
                ref={scrollArea}
                onScroll={(event) => {
                  const area = event.currentTarget;
                  followLatest.current =
                    area.scrollHeight - area.scrollTop - area.clientHeight <
                    120;
                  markVisibleRead();
                }}
                role="log"
                aria-label="Messages"
                aria-live="polite"
                aria-relevant="additions"
                className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/30 p-4 sm:p-6"
              >
                {chat.hasOlder && (
                  <div className="text-center">
                    <button
                      type="button"
                      disabled={chat.isLoadingOlder}
                      onClick={() => {
                        followLatest.current = false;
                        const area = scrollArea.current;
                        const height = area?.scrollHeight ?? 0;
                        void chat.loadOlder().then(() => {
                          requestAnimationFrame(() => {
                            if (area)
                              area.scrollTop += area.scrollHeight - height;
                          });
                        });
                      }}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 disabled:opacity-50"
                    >
                      {chat.isLoadingOlder ? "Loading…" : "Load older messages"}
                    </button>
                  </div>
                )}
                {chat.isThreadLoading ? (
                  <p
                    role="status"
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    Loading messages…
                  </p>
                ) : chat.messages.length === 0 && chat.pending.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    Start the conversation. Say hello to{" "}
                    {active.user.name.split(" ")[0]}.
                  </p>
                ) : null}
                {chat.messages.map((message, index) => {
                  if (message.isSystem) return <div key={message.id} className="mx-auto my-5 max-w-lg rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs leading-6 text-indigo-950"><p className="mb-1 text-[10px] uppercase tracking-wide text-indigo-600">System notice</p><MessageText content={message.content} /><time className="mt-2 block text-[10px] text-slate-500">{new Date(message.createdAt).toLocaleString()}</time></div>;
                  const isMe = message.senderId === userId;
                  const showDate =
                    index === 0 ||
                    new Date(
                      chat.messages[index - 1].createdAt,
                    ).toDateString() !==
                      new Date(message.createdAt).toDateString();
                  return (
                    <div key={message.id}>
                      {showDate && (
                        <p className="mb-4 text-center text-[10px] text-slate-400">
                          {new Date(message.createdAt).toLocaleDateString([], {
                            dateStyle: "medium",
                          })}
                        </p>
                      )}
                      <div
                        className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[90%] rounded-2xl p-3.5 text-sm leading-relaxed ${isMe ? "rounded-br-sm bg-slate-900 text-white" : "rounded-bl-sm border border-slate-200 bg-white text-slate-800 shadow-xs"}`}
                        >
                          <MessageText content={message.content} />
                          {!isMe && <ReportButton targetType="MESSAGE" targetId={message.id} />}
                        </div>
                        <span
                          title={new Date(message.createdAt).toLocaleString()}
                          className="mt-1 px-1 text-[10px] text-slate-400"
                        >
                          {messageTime(message.createdAt)}
                          {isMe ? (message.isRead ? " · Read" : " · Sent") : ""}
                        </span>
                      </div>
                    </div>
                  );
                })}
                {chat.pending.map((message) => (
                  <div key={message.id} className="flex flex-col items-end">
                    <div
                      className={`max-w-[90%] rounded-2xl rounded-br-sm bg-slate-900 p-3.5 text-sm text-white ${message.status === "sending" ? "opacity-60" : "border border-rose-400"}`}
                    >
                      <MessageText content={message.content} />

                    </div>
                    {message.status === "failed" ? (
                      <button
                        type="button"
                        onClick={() => void chat.send(message.content, message)}
                        className="mt-1 text-xs font-semibold text-rose-600"
                      >
                        Not sent · Retry
                      </button>
                    ) : (
                      <span className="mt-1 text-[10px] text-slate-400">
                        Sending…
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <form
                onSubmit={send}
                className="border-t border-slate-100 bg-white p-3"
              >
                <div className="flex items-end gap-2">
                  <label htmlFor="chat-message" className="sr-only">
                    Message {active.user.name}
                  </label>
                  <textarea
                    id="chat-message"
                    rows={2}
                    maxLength={4000}
                    disabled={chat.isThreadLoading}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (
                        event.key === "Enter" &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                      ) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder={`Message ${active.user.name.split(" ")[0]}…`}
                    className="min-w-0 flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none disabled:opacity-50"
                  />
                  <button
                    aria-label="Send message"
                    type="submit"
                    disabled={!input.trim() || chat.isThreadLoading}
                    className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xl text-white hover:bg-indigo-600 disabled:opacity-40"
                  >
                    ↑
                  </button>
                </div>
                <p className="mt-1 text-right text-[10px] text-slate-400">
                  {input.length}/4,000 · Shift + Enter for a new line
                </p>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <h2 className="text-lg font-bold">Your conversations</h2>
              <p className="mt-2 max-w-xs text-sm text-slate-500">
                Choose a conversation or start a new chat to connect with a
                mentor or peer.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsNewChat(true);
                  setShowThread(false);
                  setSearch("");
                }}
                className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                New chat
              </button>
            </div>
          )}
        </section>
      </div>
      {shareCall && (
        <ShareCallDialog
          onClose={() => setShareCall(false)}
          onShare={(content) => {
            followLatest.current = true;
            void chat.send(content);
          }}
        />
      )}
    </div>
  );
}

export default function ChatView() {
  const { user, isLoading } = useAuth();
  const openLoginModal = useLoginModal();
  const searchParams = useSearchParams();
  return (
    <div className="workspace-view messages-view">
      {isLoading ? (
        <p role="status" className="py-20 text-center text-slate-500">
          Loading messages…
        </p>
      ) : user ? (
        <ChatWorkspace
          key={`${user.id}:${searchParams.get("user") ?? ""}`}
          userId={user.id}
          recipientId={searchParams.get("user")}
        />
      ) : (
        <div className="clay-card messages-welcome">
          <h1 className="text-2xl font-bold">Conversations that matter.</h1>
          <p className="mt-3 text-sm text-slate-500">
            Sign in to chat with mentors and peers. Your conversations are saved
            privately to your account.
          </p>
          <button
            type="button"
            onClick={openLoginModal}
            className="mt-6 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white"
          >
            Sign in to chat
          </button>
        </div>
      )}
    </div>
  );
}
