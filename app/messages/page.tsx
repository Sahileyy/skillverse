import ChatView from "@/components/chat/chat-view";
import { Suspense } from "react";
import LoginModalProvider from "@/components/auth/login-modal-provider";
import WorkspaceShell from "@/components/layout/workspace-shell";

export const metadata = {
  title: "Direct Messages & Session Chat — SkillVerse",
  description:
    "Direct 1-on-1 messaging and video meeting scheduling with peer mentors on SkillVerse.",
};

export default function MessagesPage() {
  return (
    <div>
      <LoginModalProvider>
        <WorkspaceShell>
          <Suspense
            fallback={
              <p className="p-8 text-center text-slate-500">
                Loading messages…
              </p>
            }
          >
            <ChatView />
          </Suspense>
        </WorkspaceShell>
      </LoginModalProvider>
    </div>
  );
}
