import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";
import CompanyDashboard from "@/components/internships/company-dashboard";

export const metadata = {
  title: "Company workspace — SkillVerse",
  description:
    "Register your company, publish internships after admin approval and review student applications.",
};
export default function CompanyPage() {
  return (
    <LoginModalProvider>
      <WorkspaceShell>
        <CompanyDashboard />
      </WorkspaceShell>
    </LoginModalProvider>
  );
}
