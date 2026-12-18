import ProfileView from "@/components/profile/profile-view";
import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";

export const metadata = {
  title: "My Profile — SkillVerse",
  description:
    "View and edit your SkillVerse profile, learning progress, self-reported skills and assessment results, and experience points.",
};

export default function ProfilePage() {
  return (
    <div>
      <LoginModalProvider>
        <WorkspaceShell>
          <ProfileView />
        </WorkspaceShell>
      </LoginModalProvider>
    </div>
  );
}
