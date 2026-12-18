"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/auth-context";
import { useLoginModal } from "@/components/auth/login-modal-provider";
import type { GroqCareerGuidance } from "@/lib/groq";
type Plan = {
  id: string;
  source: string;
  guidance: GroqCareerGuidance;
  createdAt: string;
};
const button =
  "rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white disabled:opacity-50";
export default function AIRoadmapView() {
  const { user, isLoading, refreshUser } = useAuth();
  const login = useLoginModal();
  const [data, setData] = useState<{ userId: string; plans: Plan[] } | null>(
    null,
  );
  const plans = data?.userId === user?.id ? (data?.plans ?? []) : [];
  const [selected, setSelected] = useState("");
  const active = plans.find((plan) => plan.id === selected) ?? plans[0];
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!user) return;
    let ignore = false;
    void fetch("/api/ai/career-guidance", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (!ignore) setData({ userId: user.id, plans: result.plans });
      })
      .catch(() => {
        if (!ignore)
          setError("Unable to load saved plans. Please refresh to retry.");
      });
    return () => {
      ignore = true;
    };
  }, [user]);
  async function create(template?: string, title?: string) {
    if (!user) {
      login();
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/ai/career-guidance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: title || role,
          ...(template ? { template } : {}),
        }),
        signal: AbortSignal.timeout(30000),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Unable to create plan");
      setData((current) => ({
        userId: user.id,
        plans: [
          result.plan,
          ...(current?.userId === user.id ? current.plans : []),
        ],
      }));
      setSelected(result.plan.id);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to create plan",
      );
    } finally {
      setBusy(false);
    }
  }
  async function toggle(milestoneId: string, completed: boolean) {
    if (!active) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/roadmap/milestone-toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pathwayId: active.id, milestoneId, completed }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Unable to save progress");
      await refreshUser();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save progress",
      );
    } finally {
      setBusy(false);
    }
  }
  async function saveGoal() {
    if (!user || !active) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: user.name,
          careerGoal: active.guidance.targetRole,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      await refreshUser();
      setMessage("Career goal saved to your profile.");
    } catch {
      setError("Unable to save your career goal. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const finished =
    active?.guidance.milestones.filter((milestone) =>
      user?.completedActivities?.includes(
        `milestone:${active.id}:${milestone.id}`,
      ),
    ).length ?? 0;
  return (
    <div className="workspace-view roadmap-view">
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">A DIRECTION THAT IS YOURS</p>
          <h1>Make your next step clear.</h1>
          <p className="page-description">
            Save a learning plan, track your own progress, and find people who
            can help.
          </p>
        </div>
      </div>
      {error && (
        <p
          role="alert"
          className="my-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800"
        >
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="my-5 text-sm text-indigo-700">
          {message}
        </p>
      )}
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void create();
        }}
        className="clay-card rounded-2xl border border-slate-200 p-6"
      >
        <label className="block text-sm font-medium">
          What role are you working toward?
          <input
            required
            minLength={2}
            maxLength={80}
            value={role}
            onChange={(event) => setRole(event.target.value)}
            placeholder={user?.profile?.careerGoal || "e.g. Frontend developer"}
            className="mt-3 w-full rounded-xl border border-slate-200 p-3 text-sm"
          />
        </label>
        <p className="my-4 text-xs leading-6 text-slate-500">
          AI suggestions are a starting point, not job-readiness certification
          or a hiring forecast. Plans are saved to your account.
        </p>
        <button disabled={busy || role.trim().length < 2} className={button}>
          {busy ? "Preparing…" : "Generate a learning plan"}
        </button>
      </form>
      <div className="my-6 flex flex-wrap items-center gap-3">
        <span className="text-xs text-slate-500">
          Or start with a template:
        </span>
        {[
          ["fullstack", "Full-stack development"],
          ["aiml", "AI & machine learning"],
          ["uiux", "Product design"],
        ].map(([key, title]) => (
          <button
            key={key}
            disabled={busy}
            onClick={() => void create(key, title)}
            className="rounded-full border border-slate-200 px-4 py-2 text-xs font-medium"
          >
            {title}
          </button>
        ))}
      </div>
      {!user && !isLoading && (
        <div className="workspace-auth">
          <p className="mb-4">Sign in to save plans and track progress.</p>
          <button onClick={login} className={button}>
            Sign in
          </button>
        </div>
      )}
      {plans.length > 0 && (
        <>
          <label className="mt-8 block text-xs font-medium">
            Your saved plans
            <select
              value={active?.id ?? ""}
              disabled={busy}
              onChange={(event) => setSelected(event.target.value)}
              className="mt-2 block w-full rounded-xl border border-slate-200 p-3 text-sm"
            >
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.guidance.targetRole} ·{" "}
                  {new Date(plan.createdAt).toLocaleDateString()}
                </option>
              ))}
            </select>
          </label>
          {active && (
            <section className="mt-8">
              <div className="clay-card rounded-2xl border border-slate-200 p-6">
                <p className="page-eyebrow">
                  {active.source === "AI"
                    ? "AI-SUGGESTED PLAN"
                    : "STARTER TEMPLATE"}
                </p>
                <h2 className="mt-3 text-2xl font-semibold">
                  {active.guidance.targetRole}
                </h2>
                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {active.guidance.careerSummary}
                </p>
                <p className="mt-3 text-xs text-slate-500">
                  Suggested duration: {active.guidance.estimatedMonths}. Your
                  pace may vary.
                </p>
                <p className="mt-5 text-sm font-medium">
                  {finished} / {active.guidance.milestones.length} milestones
                  marked complete
                </p>
                <p className="mt-2 text-xs leading-6 text-slate-500">
                  Progress is self-reported. Checking a box does not award XP,
                  prove attendance, or verify a skill.
                </p>
                <button
                  disabled={busy}
                  onClick={() => void saveGoal()}
                  className="mt-4 text-xs font-medium text-indigo-700"
                >
                  Set as my career goal →
                </button>
              </div>
              <ol className="mt-6 space-y-5">
                {active.guidance.milestones.map((milestone, index) => (
                  <li
                    key={milestone.id}
                    className="clay-card rounded-2xl border border-slate-200 p-6"
                  >
                    <div className="flex items-start gap-4">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-700">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold">{milestone.title}</h3>
                        <p className="mt-3 text-sm leading-7 text-slate-600">
                          {milestone.description}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {milestone.skills.map((skill) => (
                            <Link
                              key={skill}
                              href={`/search?q=${encodeURIComponent(skill)}`}
                              className="rounded-md bg-indigo-50 px-2 py-1 text-xs text-indigo-800"
                            >
                              {skill}
                            </Link>
                          ))}
                        </div>
                        <p className="mt-4 text-xs leading-6 text-slate-500">
                          Resources to look up:{" "}
                          {milestone.resources.join(" · ")}
                        </p>
                        <label className="mt-5 flex cursor-pointer items-center gap-3 text-sm">
                          <input
                            type="checkbox"
                            disabled={busy}
                            checked={Boolean(
                              user?.completedActivities?.includes(
                                `milestone:${active.id}:${milestone.id}`,
                              ),
                            )}
                            onChange={(event) =>
                              void toggle(milestone.id, event.target.checked)
                            }
                          />
                          I completed this milestone
                        </label>
                        <Link
                          href={`/search?q=${encodeURIComponent(milestone.skills[0] || milestone.title)}`}
                          className="mt-4 inline-block text-xs font-medium text-indigo-700"
                        >
                          Find relevant mentor offerings →
                        </Link>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </div>
  );
}
