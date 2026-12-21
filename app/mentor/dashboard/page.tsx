import MentorDashboardView from "@/components/mentor/mentor-dashboard-view";
import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Mentor Studio — Post Skill Ads & Connect with Students | SkillVerse",
  description:
    "Dedicated Mentor Portal to publish skill offerings, manage availability, and let students discover your 1-on-1 sessions on SkillVerse.",
};

export default async function MentorDashboardPage() {
  if ((await getSession())?.role === "COMPANY") redirect("/company");
  return (
    <div>
      <LoginModalProvider>
        <WorkspaceShell>
          <MentorDashboardView />
        </WorkspaceShell>
      </LoginModalProvider>
    </div>
  );
}
