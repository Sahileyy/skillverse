import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";
import InternshipDetail from "@/components/internships/internship-detail";

export const metadata = { title: "Internship details — SkillVerse" };
export default async function InternshipPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <LoginModalProvider>
      <WorkspaceShell>
        <InternshipDetail id={id} />
      </WorkspaceShell>
    </LoginModalProvider>
  );
}
