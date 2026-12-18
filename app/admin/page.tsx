import AdminDashboardView from "@/components/admin/admin-dashboard-view";
import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";

export const metadata = {
  title:
    "Admin Command Center — User Moderation & Platform Analytics | SkillVerse",
  description:
    "Comprehensive administrative control center to manage student & mentor accounts, peer ads, booking requests, XP distributions, and community safety on SkillVerse.",
};

export default function AdminPage() {
  return (
    <div>
      <LoginModalProvider>
        <WorkspaceShell>
          <AdminDashboardView />
        </WorkspaceShell>
      </LoginModalProvider>
    </div>
  );
}
