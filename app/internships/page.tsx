import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";
import InternshipsView from "@/components/internships/internships-view";

export const metadata = {
  title: "Internships — SkillVerse",
  description:
    "Browse internships from admin-reviewed companies and apply with your SkillVerse profile.",
};
export default function InternshipsPage() {
  return (
    <LoginModalProvider>
      <WorkspaceShell>
        <InternshipsView />
      </WorkspaceShell>
    </LoginModalProvider>
  );
}
