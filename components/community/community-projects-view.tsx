"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useLoginModal } from "@/components/auth/login-modal-provider";
import { useAuth } from "@/components/auth/auth-context";
import { X, ArrowRight, Users, Search } from "@/components/ui/icons";
import { ReportButton } from "@/components/ui/report-button";
import { Spotlight } from "@/components/ui/spotlight";
import { AnimatedBackground, AnimatedBackgroundItem } from "@/components/ui/animated-background";
import type {
  CommunityProject,
  ProjectPerson,
  ProjectRequest,
} from "@/lib/validations/project";

const field =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const button =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-50";

type ProjectPage = { projects: CommunityProject[]; nextCursor: string | null };
async function api<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(40000),
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || "Something went wrong. Please try again.");
  return data as T;
}
function Person({ person }: { person: ProjectPerson }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {person.image ? (
        <Image
          src={person.image}
          alt=""
          width={32}
          height={32}
          unoptimized
          className="size-8 rounded-full object-cover"
        />
      ) : (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
          {person.name.slice(0, 2).toUpperCase()}
        </span>
      )}
      <span className="truncate text-sm font-medium">{person.name}</span>
    </span>
  );
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/40"
    >
      <div className="mb-6 flex items-start justify-between gap-5">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
        >
          <X className="size-4" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function ProjectForm({
  onSaved,
  onClose,
  project,
}: {
  onSaved: () => void;
  onClose: () => void;
  project?: CommunityProject;
}) {
  const id = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    id.current ??= crypto.randomUUID();
    setBusy(true);
    setError("");
    try {
      await api("/api/projects", project ? "PATCH" : "POST", {
        id: project?.id ?? id.current,
        title: form.get("title"),
        description: form.get("description"),
        skillsNeeded: String(form.get("skills"))
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
        contactInfo: form.get("contactInfo"),
      });
      onSaved();
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to create project.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={submit}
      onChange={() => {
        id.current = null;
      }}
      className="space-y-5"
    >
      <p className="text-sm leading-6 text-slate-500">
        Share a clear idea and the skills you need. Your name will appear as the
        project owner.
      </p>
      <label className="block text-xs font-semibold text-slate-600">
        Project title
        <input
          name="title"
          defaultValue={project?.title}
          required
          minLength={5}
          maxLength={120}
          disabled={busy}
          className={`${field} mt-2`}
          placeholder="What are you building?"
        />
      </label>
      <label className="block text-xs font-semibold text-slate-600">
        The idea & what help you need
        <textarea
          name="description"
          defaultValue={project?.description}
          required
          minLength={30}
          maxLength={4000}
          rows={5}
          disabled={busy}
          className={`${field} mt-2 resize-y`}
          placeholder="Describe the goal, current stage, and what collaborators can contribute."
        />
      </label>
      <label className="block text-xs font-semibold text-slate-600">
        Skills, separated by commas
        <input
          name="skills"
          defaultValue={project?.skillsNeeded.join(", ")}
          required
          maxLength={490}
          disabled={busy}
          className={`${field} mt-2`}
          placeholder="TypeScript, React, UI design"
        />
        <span className="mt-1 block font-normal text-slate-400">
          1–12 skills, up to 40 characters each.
        </span>
      </label>
      <label className="block text-xs font-semibold text-slate-600">
        Team contact details <span className="font-normal">(optional)</span>
        <input
          name="contactInfo"
          defaultValue={project?.contactInfo || ""}
          maxLength={300}
          disabled={busy}
          className={`${field} mt-2`}
          placeholder="A team channel or preferred way to connect"
        />
        <span className="mt-1 block font-normal text-slate-400">
          Only you and students you accept can see this. You can also use
          private chat.
        </span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-rose-600">
          {error}
        </p>
      )}
      <button disabled={busy} className={`${button} w-full`}>
        {busy ? "Saving…" : project ? "Save project" : "Publish project"}
        <ArrowRight className="size-4" />
      </button>
    </form>
  );
}
function ProjectDetails({
  project,
  onClose,
  onSaved,
}: {
  project: CommunityProject;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const login = useLoginModal();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submittedStatus, setSubmittedStatus] =
    useState<ProjectRequest["status"]>();
  const status = project.myRequest?.status ?? submittedStatus;
  const owns = user?.id === project.user.id;
  const [editing, setEditing] = useState(false);
  async function setStatus(status: CommunityProject["status"]) {
    setBusy(true); setError("");
    try { await api("/api/projects", "PATCH", { id: project.id, status }); onSaved(); onClose(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update project"); } finally { setBusy(false); }
  }
  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api<{ request: { status: ProjectRequest["status"] } }>(
        `/api/projects/${project.id}/requests`,
        "POST",
        { message: new FormData(event.currentTarget).get("message") },
      );
      setSubmittedStatus(data.request.status);
      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to send request.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={project.title} onClose={onClose}>
      <Person person={project.user} />
      <p className="my-5 whitespace-pre-wrap text-sm leading-7 text-slate-600">
        {project.description}
      </p>
      <div className="mb-6 flex flex-wrap gap-2">
        {project.skillsNeeded.map((skill) => (
          <span
            key={skill}
            className="rounded-md bg-slate-100 px-2.5 py-1 text-xs text-slate-600"
          >
            {skill}
          </span>
        ))}
      </div>
      {project.contactInfo && (
        <div className="mb-5 rounded-xl bg-blue-50 p-4">
          <p className="text-xs font-semibold text-blue-800">Team contact</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-blue-900">
            {project.contactInfo}
          </p>
        </div>
      )}
      {owns ? (
        <div className="space-y-4"><p className="text-sm text-slate-500">Recruitment: {project.status.toLowerCase()}. Manage requests from your project card.</p><div className="flex flex-wrap gap-3"><button type="button" disabled={busy} className={button} onClick={() => setEditing(value => !value)}>{editing ? "Close editor" : "Edit details"}</button><button type="button" disabled={busy} className="text-xs font-medium text-indigo-700" onClick={() => void setStatus(project.status === "OPEN" ? "CLOSED" : "OPEN")}>{project.status === "OPEN" ? "Close recruitment" : "Reopen recruitment"}</button></div>{error && <p role="alert" className="text-sm text-rose-600">{error}</p>}{editing && <ProjectForm project={project} onSaved={onSaved} onClose={onClose} />}</div>
      ) : status ? (
        <div className="space-y-3 border-t border-slate-100 pt-5">
          <p role="status" className="text-sm font-medium">
            {status === "PENDING"
              ? "Request sent. Waiting for the project owner to review it."
              : status === "ACCEPTED"
                ? "You're a member of this project."
                : "The project owner declined your request."}
          </p>
          <Link
            href={`/messages?user=${project.user.id}`}
            onClick={onClose}
            className="inline-flex items-center gap-2 text-sm font-medium text-indigo-700"
          >
            Open private chat
            <ArrowRight className="size-4" />
          </Link>
        </div>
      ) : project.status !== "OPEN" ? <p className="text-sm text-slate-500">This project is closed to new requests.</p> : !user ? (
        <button
          onClick={() => {
            onClose();
            login();
          }}
          className={button}
        >
          Sign in to request to join
        </button>
      ) : user.role === "ADMIN" ? (
        <p className="text-sm text-slate-500">
          Use a learning account to join projects.
        </p>
      ) : (
        <form
          onSubmit={join}
          className="space-y-4 border-t border-slate-100 pt-5"
        >
          <label className="block text-xs font-semibold text-slate-600">
            How would you contribute?
            <textarea
              name="message"
              required
              minLength={10}
              maxLength={1500}
              disabled={busy}
              rows={4}
              className={`${field} mt-2`}
              placeholder="Introduce yourself and share relevant skills or work."
            />
          </label>
          <p className="text-xs leading-5 text-slate-400">
            Your introduction is private to the owner. You become a member only
            after approval; the board shows an accepted member count.
          </p>
          {error && (
            <p role="alert" className="text-sm text-rose-600">
              {error}
            </p>
          )}
          <button disabled={busy} className={`${button} w-full`}>
            {busy ? "Sending…" : "Send join request"}
            <ArrowRight className="size-4" />
          </button>
        </form>
      )}
    </Modal>
  );
}
function RequestInbox({
  project,
  onClose,
  onSaved,
}: {
  project: CommunityProject;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [requests, setRequests] = useState<ProjectRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    try {
      const data = await api<{ requests: ProjectRequest[] }>(
        `/api/projects/${project.id}/requests`,
      );
      setRequests(data.requests);
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load requests.",
      );
    } finally {
      setLoading(false);
    }
  }, [project.id]);
  useEffect(() => {
    const initial = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 10000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [refresh]);
  async function decide(requestId: string, status: "ACCEPTED" | "REJECTED") {
    setBusy(requestId);
    setError("");
    try {
      await api(`/api/projects/${project.id}/requests`, "PATCH", {
        requestId,
        status,
      });
      await refresh();
      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save decision.",
      );
      void refresh();
    } finally {
      setBusy(null);
    }
  }
  return (
    <Modal title="Project requests" onClose={onClose}>
      <p className="mb-5 text-sm text-slate-500">{project.title}</p>
      {error && (
        <p role="alert" className="mb-4 text-sm text-rose-600">
          {error}
          <button onClick={() => void refresh()} className="ml-2 underline">
            Retry
          </button>
        </p>
      )}
      {loading ? (
        <p className="py-8 text-sm text-slate-500">Loading requests…</p>
      ) : requests.length === 0 ? (
        <p className="border-y border-slate-100 py-10 text-center text-sm text-slate-500">
          No students have requested to join yet.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {requests.map((request) => (
            <article key={request.id} className="py-5">
              <div className="flex items-center justify-between gap-3">
                <Person person={request.student} />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {request.status}
                </span>
              </div>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                {request.message}
              </p>
              <div className="mt-4 flex items-center gap-3">
                {request.status === "PENDING" && (
                  <>
                    <button
                      disabled={busy !== null}
                      onClick={() => void decide(request.id, "ACCEPTED")}
                      className={`${button} py-2 text-xs`}
                    >
                      {busy === request.id ? "Saving…" : "Accept"}
                    </button>
                    <button
                      disabled={busy !== null}
                      onClick={() => void decide(request.id, "REJECTED")}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </>
                )}
                <Link
                  onClick={onClose}
                  href={`/messages?user=${request.student.id}`}
                  className="ml-auto text-xs font-medium text-indigo-700"
                >
                  Private chat ↗
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </Modal>
  );
}

export default function CommunityProjectsView() {
  const { user, isLoading: authLoading } = useAuth();
  const login = useLoginModal();
  const [view, setView] = useState("all");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState<ProjectPage>({
    projects: [],
    nextCursor: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<{
    project: CommunityProject;
    identity: string;
  } | null>(null);
  const [managing, setManaging] = useState<CommunityProject | null>(null);
  const generation = useRef(0);
  const identity = user?.id || "guest";
  const [loadedIdentity, setLoadedIdentity] = useState("");
  const effectiveView = user ? view : "all";
  const load = useCallback(
    async (cursor?: string, quiet = false) => {
      const current = ++generation.current;
      if (!quiet) setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ view: effectiveView, q: search });
        if (cursor) params.set("cursor", cursor);
        const next = await api<ProjectPage>(`/api/projects?${params}`);
        if (generation.current !== current) return;
        setPage((previous) => ({
          ...next,
          projects: cursor
            ? [
                ...previous.projects,
                ...next.projects.filter(
                  (project) =>
                    !previous.projects.some(
                      (existing) => existing.id === project.id,
                    ),
                ),
              ]
            : next.projects,
        }));
        setLoadedIdentity(identity);
      } catch (cause) {
        if (generation.current === current)
          setError(
            cause instanceof Error ? cause.message : "Unable to load projects.",
          );
      } finally {
        if (generation.current === current) setLoading(false);
      }
    },
    [effectiveView, search, identity],
  );
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  useEffect(() => {
    const initial = setTimeout(() => {
      if (!authLoading) void load();
    }, 0);
    return () => {
      clearTimeout(initial);
      invalidate();
    };
  }, [load, authLoading, invalidate]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        !page.nextCursor &&
        page.projects.length <= 20
      )
        void load(undefined, true);
    }, 10000);
    return () => clearInterval(timer);
  }, [load, page.nextCursor, page.projects.length]);
  const projects = loadedIdentity === identity ? page.projects : [];
  const selectedCurrent =
    selected?.identity === identity
      ? projects.find((project) => project.id === selected.project.id) ||
        selected.project
      : null;
  return (
    <div className="workspace-view community-view">
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">BUILD WITH OTHERS</p>
          <h1>
            Good ideas deserve
            <br className="hidden sm:block" /> good teammates.
          </h1>
          <p className="page-description">
            Find a project worth your time. Bring your skills. Build something
            together.
          </p>
        </div>
        <button
          type="button"
          disabled={authLoading || user?.role === "ADMIN"}
          onClick={() => {
            if (!user) login();
            else setCreating(true);
          }}
          className={button}
        >
          Post a project<span className="ml-2 text-lg leading-none">+</span>
        </button>
      </div>
      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_240px]">
        <section className="min-w-0">
          <div className="mb-6 flex flex-col gap-5 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-1 rounded-full border border-slate-100 bg-slate-50 p-1">
              <AnimatedBackground>
                {[
                  ["all", "Explore"],
                  ["mine", "My projects"],
                  ["joined", "Joined"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => {
                      if (value !== "all" && !user) {
                        login();
                        return;
                      }
                      setView(value);
                    }}
                    aria-pressed={effectiveView === value}
                    className={`relative isolate rounded-full px-4 py-2 text-xs font-medium transition-colors ${effectiveView === value ? "text-indigo-700" : "text-slate-500 hover:text-slate-900"}`}
                  >
                    <AnimatedBackgroundItem active={effectiveView === value} className="border border-indigo-100 bg-white shadow-sm" />
                    {label}
                  </button>
                ))}
              </AnimatedBackground>
            </div>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <Search aria-hidden="true" className="size-4 text-slate-400" />
              <input
                aria-label="Search project titles and descriptions"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                maxLength={100}
                placeholder="Search projects"
                className="min-w-0 bg-transparent text-sm outline-none"
              />
            </label>
          </div>
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
            >
              {error}
              <button onClick={() => void load()} className="ml-3 underline">
                Retry
              </button>
            </div>
          )}
          {(loading || authLoading) && projects.length === 0 ? (
            <div className="grid gap-5 md:grid-cols-2">
              {[0, 1, 2, 3].map((n) => (
                <div
                  key={n}
                  aria-label="Loading project"
                  className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center">
              <Users className="mx-auto size-8 text-slate-300" />
              <h2 className="mt-5 text-lg font-semibold">
                {search
                  ? "No projects match your search"
                  : effectiveView === "mine"
                    ? "Your next project starts here"
                    : effectiveView === "joined"
                      ? "A team worth joining is out there"
                      : "The board is ready for your first idea"}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                {search
                  ? "Try a different title or clear the search."
                  : effectiveView === "joined"
                    ? "Explore projects and request to join. Accepted projects appear here."
                    : "Publish a real project to invite students to collaborate."}
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {projects.map((project) => (
                <article
                  key={project.id}
                  className="clay-card spotlight-card group flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-indigo-200"
                >
                  <Spotlight />
                  <div className="flex items-center justify-between gap-3 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    <span>Community project · {project.status.toLowerCase()}</span>
                    <span>
                      {new Date(project.createdAt).toLocaleDateString(
                        undefined,
                        { day: "numeric", month: "short" },
                      )}
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-semibold leading-snug tracking-tight">
                    <button
                      onClick={() => setSelected({ project, identity })}
                      className="text-left hover:text-indigo-700"
                    >
                      {project.title}
                    </button>
                  </h2>
                  <p className="mt-3 line-clamp-3 break-words text-sm leading-6 text-slate-500">
                    {project.description}
                  </p>
                  <div className="my-5 flex flex-wrap gap-1.5">
                    {project.skillsNeeded.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md border border-slate-100 bg-slate-50 px-2 py-1 text-[11px] text-slate-600"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-5">
                    <Person person={project.user} />
                    <span className="shrink-0 text-xs text-slate-400">
                      {project.memberCount}{" "}
                      {project.memberCount === 1 ? "member" : "members"}
                    </span>
                  </div>
                  <div className="mt-5">
                    {user?.id === project.user.id ? (
                      <button
                        onClick={() => setManaging(project)}
                        className="flex w-full items-center justify-between rounded-xl bg-slate-100 px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                      >
                        Manage requests
                        <span>{project.pendingCount || 0} pending</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => setSelected({ project, identity })}
                        className="flex w-full items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold text-slate-900 hover:text-indigo-700"
                      >
                        {project.myRequest?.status === "ACCEPTED"
                          ? "View your team"
                          : project.myRequest?.status === "PENDING"
                            ? "Request pending"
                            : project.myRequest?.status === "REJECTED"
                              ? "Request declined"
                              : "Explore project"}
                        <ArrowRight className="size-4" />
                      </button>
                    )}
                  </div>
                  {user?.id !== project.user.id && <ReportButton targetType="PROJECT_POST" targetId={project.id} />}
                </article>
              ))}
            </div>
          )}
          {page.nextCursor && (
            <button
              disabled={loading}
              onClick={() => void load(page.nextCursor!)}
              className="mx-auto mt-8 block rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-medium disabled:opacity-50"
            >
              {loading ? "Loading…" : "Load more projects"}
            </button>
          )}
        </section>
        <aside className="space-y-7">
          <div className="clay-card rounded-2xl bg-indigo-50 p-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              FROM IDEA TO TEAM
            </p>
            <h2 className="mt-4 text-xl font-semibold leading-snug tracking-tight">
              Make something
              <br />
              you want to exist.
            </h2>
            <ol className="mt-7 space-y-5">
              {[
                ["01", "Find your fit", "Read the idea and the skills needed."],
                [
                  "02",
                  "Start a conversation",
                  "Tell the owner how you can contribute.",
                ],
                [
                  "03",
                  "Build together",
                  "Join after approval. Keep in touch in private chat.",
                ],
              ].map(([n, title, detail]) => (
                <li key={n} className="flex gap-3">
                  <span className="pt-0.5 text-xs text-slate-400">{n}</span>
                  <div>
                    <p className="text-sm font-medium">{title}</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      {detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <p className="px-2 text-xs leading-6 text-slate-400">
            Projects are posted by community members. SkillVerse doesn&apos;t
            verify repositories, supervise the work, or guarantee a
            project&apos;s completion.
          </p>
        </aside>
      </div>
      {creating && user && (
        <Modal
          title="Start something together"
          onClose={() => setCreating(false)}
        >
          <ProjectForm
            onClose={() => setCreating(false)}
            onSaved={() => {
              setView("mine");
              setQuery("");
              void load();
            }}
          />
        </Modal>
      )}
      {selectedCurrent && (
        <ProjectDetails
          key={`${selectedCurrent.id}:${identity}`}
          project={selectedCurrent}
          onClose={() => setSelected(null)}
          onSaved={() => void load()}
        />
      )}
      {managing && managing.user.id === user?.id && (
        <RequestInbox
          key={managing.id}
          project={managing}
          onClose={() => setManaging(null)}
          onSaved={() => void load()}
        />
      )}
    </div>
  );
}
