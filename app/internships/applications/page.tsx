import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";
import ApplicationList from "@/components/internships/application-list";

export const metadata = { title: "My internship applications — SkillVerse" };
export default function ApplicationsPage() {
  return (
    <LoginModalProvider>
      <WorkspaceShell>
        <div className="internship-area space-y-8">
          <header className="border-b border-slate-100 pb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">
              Stay in the loop
            </p>
            <h1 className="mt-4 text-4xl font-medium tracking-tight">
              Your applications.
            </h1>
            <p className="mt-5 text-sm text-slate-500">
              Follow company decisions, review your history, or withdraw your
              shared information.
            </p>
          </header>
          <ApplicationList />
        </div>
      </WorkspaceShell>
    </LoginModalProvider>
  );
}
