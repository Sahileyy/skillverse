import { Suspense } from "react";
import AIAssessmentView from "@/components/assessment/ai-assessment-view";
import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export const metadata = {
  title: "AI Skill Assessment & Verification — SkillVerse",
  description:
    "Practice technical topics with AI-generated or curated questions and server-graded feedback.",
};

export default async function AssessmentPage() {
  if ((await getSession())?.role === "COMPANY") redirect("/company");
  return (
    <div>
      <LoginModalProvider>
        <WorkspaceShell>
          <Suspense
            fallback={
              <div className="flex min-h-[60vh] items-center justify-center">
                <div className="flex items-center gap-3 text-sm font-semibold text-slate-500">
                  <span className="size-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                  Loading Technical Assessment...
                </div>
              </div>
            }
          >
            <AIAssessmentView />
          </Suspense>
        </WorkspaceShell>
      </LoginModalProvider>
    </div>
  );
}
