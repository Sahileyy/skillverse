"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { useLoginModal } from "@/components/auth/login-modal-provider";
import { useAuth, type AuthUser } from "@/components/auth/auth-context";
import { Navbar1, type NavbarLink } from "@/components/ui/navbar-1";

function Avatar({ user }: { user: AuthUser }) {
  const parts = user.name.trim().split(/\s+/);
  const initials =
    parts.length > 1
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`
      : user.name.slice(0, 2);

  return user.image ? (
    <Image
      src={user.image}
      alt=""
      width={32}
      height={32}
      unoptimized
      className="size-8 shrink-0 rounded-full object-cover"
    />
  ) : (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-indigo-950 text-[11px] font-bold text-white">
      {initials.toUpperCase() || "U"}
    </span>
  );
}

const studentLinks: NavbarLink[] = [
  { label: "Find Mentors", href: "/search" },
  { label: "Skill Assessment", href: "/assessment" },
  { label: "Career Roadmap", href: "/roadmap" },
  { label: "Community Projects", href: "/community" },
  { label: "Internships", href: "/internships" },
];
const mentorLinks: NavbarLink[] = [
  { label: "Mentor Studio", href: "/mentor/dashboard" },
  { label: "Internships", href: "/internships" },
  { label: "Community Projects", href: "/community" },
  { label: "Accreditation", href: "/assessment?quiz=mentor_accreditation" },
  { label: "Messages", href: "/messages" },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const isAdminPage = pathname.startsWith("/admin");
  const { user, logout, isLoading } = useAuth();
  const openLoginModal = useLoginModal();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent | FocusEvent) {
      if (!profileRef.current?.contains(event.target as Node))
        setIsProfileOpen(false);
    }
    function handleEscape(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        profileRef.current?.contains(document.activeElement)
      ) {
        setIsProfileOpen(false);
        profileButtonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("focusin", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("focusin", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const links = (
    user?.role === "ADMIN"
      ? [{ label: "Admin Dashboard", href: "/admin" }]
      : isAdminPage
        ? []
        : user?.role === "MENTOR"
          ? mentorLinks
          : user?.role === "COMPANY"
            ? [{ label: "Company workspace", href: "/company" }, { label: "Internships", href: "/internships" }]
          : studentLinks
  ).map((link) => ({ ...link, active: pathname === link.href.split("?")[0] }));
  const roleLabel =
    user?.role === "ADMIN"
      ? "Administrator"
      : user?.role === "MENTOR"
        ? "Mentor"
        : user?.role === "COMPANY" ? "Company"
        : "Member";
  const xp = user?.xp ?? 0;
  const accountLinks = [
    { label: user?.role === "COMPANY" ? "Company profile" : "My Profile", href: user?.role === "COMPANY" ? "/company" : "/profile" },
    ...(user?.role === "STUDENT" || user?.role === "MENTOR" ? [{ label: "My applications", href: "/internships/applications" }] : []),
    ...(user?.role !== "ADMIN"
      ? [{ label: "Direct Messages", href: "/messages" }]
      : []),
    ...(user?.role === "MENTOR"
      ? [{ label: "Post Skill Ad", href: "/mentor/dashboard" }]
      : []),
  ];
  const primaryButton =
    "items-center justify-center rounded-full bg-slate-950 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900";

  const brand = (
    <Link
      href={user?.role === "ADMIN" ? "/admin" : user?.role === "COMPANY" ? "/company" : "/"}
      className="flex flex-col rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
    >
      <Image
        src="/skillverse-logo-transparent.png"
        alt="Skill-Verse"
        width={1034}
        height={220}
        sizes="132px"
        className="h-auto w-[120px] sm:w-[132px]"
        preload
      />
      <span className="-mt-0.5 whitespace-nowrap pl-[29px] text-[7px] font-medium uppercase leading-none tracking-[0.16em] text-slate-500 sm:pl-[32px]">
        {isAdminPage ? "Admin Portal" : "Peer Network"}
      </span>
    </Link>
  );

  return (
    <Navbar1
      brand={brand}
      links={links}
      actions={
        isLoading ? (
          <span
            aria-label="Loading account"
            className="h-9 w-20 animate-pulse rounded-full bg-slate-100"
          />
        ) : user ? (
          <>
            {user.role !== "ADMIN" && (
              <Link
                href="/messages"
                aria-label="Messages"
                className="hidden size-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 sm:flex"
              >
                <svg
                  aria-hidden="true"
                  className="size-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2V11.5a9.5 9.5 0 0 1 19 0Z" />
                  <path d="M7 12h.01M12 12h.01M17 12h.01" />
                </svg>
              </Link>
            )}
            <Link
              href={user.role === "COMPANY" ? "/company" : "/profile"}
              aria-label="My Profile"
              className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 lg:hidden"
            >
              <Avatar user={user} />
            </Link>
            <div ref={profileRef} className="relative hidden lg:block">
              <button
                ref={profileButtonRef}
                type="button"
                aria-label={`Account options for ${user.name}`}
                aria-expanded={isProfileOpen}
                aria-controls={isProfileOpen ? "account-navigation" : undefined}
                onClick={() => setIsProfileOpen((open) => !open)}
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white p-1 pr-3 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <Avatar user={user} />
                <span className="hidden max-w-24 truncate text-xs font-semibold text-slate-800 xl:block">
                  {user.name}
                </span>
                <svg
                  aria-hidden="true"
                  className={`size-3.5 text-slate-500 transition-transform ${isProfileOpen ? "rotate-180" : ""}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {isProfileOpen && (
                <div
                  id="account-navigation"
                  className="absolute right-0 top-full mt-3 w-64 rounded-3xl border border-slate-200 bg-white p-3 text-slate-900 shadow-xl shadow-slate-900/10"
                >
                  <div className="mb-2 rounded-2xl bg-slate-50 p-3">
                    <p className="truncate text-sm font-semibold">
                      {user.name}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {user.email}
                    </p>
                    <p className="mt-2 text-xs text-indigo-700">
                      {roleLabel}
                      {(user.role === "STUDENT" || user.role === "MENTOR") &&
                        ` · Level ${Math.floor(xp / 100) + 1} · ${xp} XP`}
                    </p>
                  </div>
                  <nav aria-label="Account navigation">
                    {[
                      ...accountLinks,
                      ...links.filter(
                        (link) =>
                          !accountLinks.some(
                            (account) => account.href === link.href,
                          ),
                      ),
                    ].map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setIsProfileOpen(false)}
                        className="block rounded-xl px-3 py-2.5 text-xs font-medium transition hover:bg-slate-50"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </nav>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      void logout();
                    }}
                    className="mt-2 w-full rounded-xl border-t border-slate-100 px-3 py-2.5 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </>
        ) : !isAdminPage ? (
          <>
            <button
              type="button"
              onClick={openLoginModal}
              className="hidden rounded-full px-3 py-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={openLoginModal}
              className={`${primaryButton} hidden min-[400px]:inline-flex`}
            >
              Get Started
            </button>
          </>
        ) : null
      }
      mobileActions={(closeMenu) =>
        isLoading ? (
          <div
            aria-label="Loading account"
            className="h-12 animate-pulse rounded-full bg-slate-100"
          />
        ) : user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 px-2">
              <Avatar user={user} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="text-xs text-slate-500">
                  {roleLabel}
                  {(user.role === "STUDENT" || user.role === "MENTOR") && ` · ${xp} XP`}
                </p>
              </div>
            </div>
            {accountLinks
              .filter((link) => !links.some((nav) => nav.href === link.href))
              .map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={closeMenu}
                  className="block rounded-xl px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {link.label}
                </Link>
              ))}
            <button
              type="button"
              onClick={() => {
                closeMenu();
                void logout();
              }}
              className={`${primaryButton} flex w-full py-3`}
            >
              Sign Out
            </button>
          </div>
        ) : !isAdminPage ? (
          <button
            type="button"
            onClick={() => {
              closeMenu();
              openLoginModal();
            }}
            className={`${primaryButton} flex w-full py-3`}
          >
            Get Started
          </button>
        ) : null
      }
    />
  );
}
