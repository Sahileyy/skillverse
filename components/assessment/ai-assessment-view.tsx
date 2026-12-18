"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/auth-context";
import { useLoginModal } from "@/components/auth/login-modal-provider";

type Question = { id: number; question: string; options: string[] };
type Attempt = {
  attemptId: string;
  source: "AI" | "PRACTICE";
  expiresAt: string;
  quiz: { skillName: string; difficulty: string; questions: Question[] };
};
type Assessment = {
  id: string;
  skillName: string;
  score: number;
  isVerified: boolean;
  serverGraded: boolean;
  feedback: string;
  createdAt: string;
};
type Result = {
  assessment: Assessment;
  xpAwarded: number;
  source: string;
  review: (Question & { correctAnswer: number; explanation: string })[];
};
const field =
  "mt-2 block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-indigo-500";
const button =
  "rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50";

export default function AIAssessmentView() {
  const { user, refreshUser } = useAuth();
  const login = useLoginModal();
  const params = useSearchParams();
  const [skill, setSkill] = useState(params.get("skill") || "React");
  const [difficulty, setDifficulty] = useState("MEDIUM");
  const [purposeOverride, setPurpose] = useState<string | null>(null);
  const purpose =
    purposeOverride ??
    (params.get("quiz") === "mentor_accreditation" || user?.role === "MENTOR"
      ? "MENTOR"
      : "SKILL");
  const [attemptData, setAttempt] = useState<Attempt | null>(null);
  const [ownerId, setOwnerId] = useState("");
  const attempt = ownerId === user?.id ? attemptData : null;
  const [historyOwner, setHistoryOwner] = useState("");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [history, setHistory] = useState<Assessment[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let ignore = false;
    if (!user) return;
    void fetch("/api/assessment/history", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load assessment history");
        const data = await response.json();
        if (!ignore) {
          setHistory(data.assessments);
          setHistoryOwner(user.id);
        }
      })
      .catch(() => {
        if (!ignore)
          setError(
            "Assessment history is unavailable. Please refresh to retry.",
          );
      });
    return () => {
      ignore = true;
    };
  }, [user]);
  async function start(practice = false, topic = skill) {
    if (!user) {
      login();
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/ai/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skill: topic, difficulty, purpose, practice }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Unable to start assessment");
      setOwnerId(user.id);
      setAttempt(data);
      setAnswers({});
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to start assessment",
      );
    } finally {
      setBusy(false);
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!attempt) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        purpose === "MENTOR"
          ? "/api/mentor/assessment"
          : "/api/assessment/submit",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ attemptId: attempt.attemptId, answers }),
          signal: AbortSignal.timeout(40000),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Unable to submit answers");
      setResult(data);
      setHistoryOwner(user!.id);
      setHistory((current) => [
        data.assessment,
        ...current.filter((item) => item.id !== data.assessment.id),
      ]);
      await refreshUser();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Submission failed. Your answers are kept so you can retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="workspace-view assessment-view">
      <div className="page-heading">
        <div>
          <p className="page-eyebrow">SKILLS & SELF-DISCOVERY</p>
          <h1>Find your starting point.</h1>
          <p className="page-description">
            Answer questions, get a server-graded result, and use the feedback
            to plan your learning.
          </p>
        </div>
      </div>
      {error && (
        <p
          role="alert"
          className="my-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          {error}
        </p>
      )}
      {!attempt ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void start();
            }}
            className="clay-card rounded-2xl border border-slate-200 p-6 sm:p-8"
          >
            <h2 className="text-xl font-semibold">
              What would you like to practice?
            </h2>
            <label className="mt-6 block text-sm font-medium">
              Assessment track
              <select
                value={purpose}
                disabled={busy}
                onChange={(event) => setPurpose(event.target.value)}
                className={field}
              >
                <option value="SKILL">Skill assessment</option>
                <option value="MENTOR">Mentoring knowledge</option>
              </select>
            </label>
            <label className="mt-5 block text-sm font-medium">
              Skill or topic
              <input
                required
                minLength={2}
                maxLength={60}
                value={skill}
                disabled={busy}
                onChange={(event) => setSkill(event.target.value)}
                className={field}
              />
            </label>
            {!!user?.profile?.skills?.length && (
              <div className="mt-3 flex flex-wrap gap-2">
                {(user?.profile?.skills ?? []).map((item) => (
                  <button
                    type="button"
                    disabled={busy}
                    key={item}
                    onClick={() => setSkill(item)}
                    className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs text-indigo-800"
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
            <label className="mt-5 block text-sm font-medium">
              Difficulty
              <select
                value={difficulty}
                disabled={busy}
                onChange={(event) => setDifficulty(event.target.value)}
                className={field}
              >
                <option value="SIMPLE">Simple</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </label>
            <p className="my-5 text-xs leading-6 text-slate-500">
              Attempts expire after 30 minutes. Results are learning signals,
              not identity checks or professional certification. If AI is
              unavailable, supported topics use clearly labelled practice
              questions without credential or XP awards.
            </p>
            <button
              disabled={busy || skill.trim().length < 2}
              className={button}
            >
              {busy
                ? "Preparing questions…"
                : user
                  ? "Start assessment"
                  : "Sign in to start"}
            </button>
          </form>
          <aside className="space-y-5">
            <h2 className="text-sm font-medium text-slate-600">
              Or choose a practice track
            </h2>
            {["React", "Python"].map((topic) => (
              <div
                key={topic}
                className="clay-card rounded-2xl border border-slate-200 p-6"
              >
                <h3 className="font-semibold">{topic} practice</h3>
                <p className="my-3 text-sm leading-6 text-slate-500">
                  A curated question bank. Practice results do not grant
                  verified credentials.
                </p>
                <button
                  disabled={busy}
                  type="button"
                  onClick={() => {
                    setSkill(topic);
                    void start(true, topic);
                  }}
                  className="text-sm font-medium text-indigo-700"
                >
                  Start practice →
                </button>
              </div>
            ))}
          </aside>
        </div>
      ) : result ? (
        <section className="clay-card rounded-2xl border border-slate-200 p-6 sm:p-8">
          <p className="page-eyebrow">
            {result.source === "AI"
              ? "SERVER-GRADED ASSESSMENT"
              : "PRACTICE RESULT"}
          </p>
          <h2 className="mt-4 text-3xl font-semibold">
            {result.assessment.score}% ·{" "}
            {result.assessment.score >= 60 ? "Passed" : "Keep practicing"}
          </h2>
          <p className="mt-4 text-sm leading-7 text-slate-600">
            {result.assessment.feedback}
          </p>
          {result.xpAwarded > 0 && (
            <p className="mt-3 text-sm font-medium text-indigo-700">
              +{result.xpAwarded} XP for your first eligible pass.
            </p>
          )}
          <div className="mt-8 space-y-6">
            {result.review.map((question, index) => (
              <article
                key={question.id}
                className="border-t border-slate-100 pt-5"
              >
                <h3 className="text-sm font-medium">
                  {index + 1}. {question.question}
                </h3>
                <p className="mt-2 text-sm text-slate-600">
                  Your answer: {question.options[answers[question.id]]}
                </p>
                <p className="mt-2 text-sm text-indigo-800">
                  Correct answer: {question.options[question.correctAnswer]}
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {question.explanation}
                </p>
              </article>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-5">
            <button
              className={button}
              onClick={() => {
                setAttempt(null);
                setResult(null);
              }}
            >
              Choose another assessment
            </button>
            <Link
              href="/roadmap"
              className="self-center text-sm font-medium text-indigo-700"
            >
              Explore your roadmap →
            </Link>
          </div>
        </section>
      ) : (
        <form
          onSubmit={submit}
          className="clay-card rounded-2xl border border-slate-200 p-6 sm:p-8"
        >
          <p className="page-eyebrow">
            {attempt.source === "AI"
              ? "AI QUESTIONS · SERVER GRADED"
              : "CURATED PRACTICE · NO CREDENTIAL"}
          </p>
          <h2 className="mt-3 text-2xl font-semibold">
            {attempt.quiz.skillName}
          </h2>
          <p className="mt-3 text-xs text-slate-500">
            Expires {new Date(attempt.expiresAt).toLocaleTimeString()}. Answer
            every question before submitting.
          </p>
          <div className="mt-8 space-y-8">
            {attempt.quiz.questions.map((question, index) => (
              <fieldset key={question.id}>
                <legend className="mb-3 text-sm font-semibold leading-7">
                  {index + 1}. {question.question}
                </legend>
                <div className="space-y-2">
                  {question.options.map((option, optionIndex) => (
                    <label
                      key={optionIndex}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm leading-6 ${answers[question.id] === optionIndex ? "border-indigo-300 bg-indigo-50" : "border-slate-200"}`}
                    >
                      <input
                        required
                        type="radio"
                        disabled={busy}
                        name={`question-${question.id}`}
                        checked={answers[question.id] === optionIndex}
                        onChange={() =>
                          setAnswers((current) => ({
                            ...current,
                            [question.id]: optionIndex,
                          }))
                        }
                        className="mt-1 accent-indigo-600"
                      />
                      {option}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="mt-8 flex gap-5">
            <button
              disabled={
                busy ||
                Object.keys(answers).length !== attempt.quiz.questions.length
              }
              className={button}
            >
              {busy ? "Grading…" : "Submit answers"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setAttempt(null);
                setAnswers({});
              }}
              className="text-sm text-slate-500"
            >
              Leave attempt
            </button>
          </div>
        </form>
      )}
      {historyOwner === user?.id && history.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">Your assessment history</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {history.slice(0, 20).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap justify-between gap-3 py-4 text-sm"
              >
                <span>{item.skillName}</span>
                <span className="text-slate-500">
                  {item.score}% ·{" "}
                  {item.serverGraded
                    ? item.isVerified
                      ? "Assessment passed"
                      : "Practice / learning result"
                    : "Legacy result · unverified"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
