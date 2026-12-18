import CommunityProjectsView from "@/components/community/community-projects-view";
import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";

export const metadata = {
  title: "Community Projects & Collaboration — SkillVerse",
  description:
    "Join open student projects, collaborate with peer engineers and mentors, and build real-world software on SkillVerse.",
};

export default function CommunityPage() {
  return (
    <div>
      <LoginModalProvider>
        <WorkspaceShell>
          <CommunityProjectsView />
        </WorkspaceShell>
      </LoginModalProvider>
    </div>
  );
}
