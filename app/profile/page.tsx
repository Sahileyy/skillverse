import ProfileView from "@/components/profile/profile-view";
import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export const metadata = {
  title: "My Profile — SkillVerse",
  description:
    "View and edit your SkillVerse profile, learning progress, self-reported skills and assessment results, and experience points.",
};

export default async function ProfilePage() {
  if ((await getSession())?.role === "COMPANY") redirect("/company");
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
