"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";

const pageNames: Record<string, string> = {
  "/search": "Find mentors",
  "/roadmap": "My roadmap",
  "/assessment": "Assessments",
  "/community": "Projects",
  "/messages": "Messages",
  "/mentor/dashboard": "My studio",
  "/profile": "My profile",
  "/admin": "Administration",
  "/company": "Company workspace",
  "/internships": "Internships",
  "/internships/applications": "My applications",
};

export default function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="workspace-page">
      <SiteHeader />
      <div className="workspace-frame">
        <main className="workspace-content">
          <div className="workspace-location">
            <span>SkillVerse</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-700">
              {pageNames[pathname] || (pathname.startsWith("/internships/") ? "Internship details" : "Mentor profile")}
            </span>
          </div>
          {children}
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
