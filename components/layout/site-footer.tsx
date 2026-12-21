import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";

const linkGroups = [
  {
    title: "Learn",
    links: [
      { label: "Find mentors", href: "/search" },
      { label: "Skill assessment", href: "/assessment" },
      { label: "Career roadmap", href: "/roadmap" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "Explore projects", href: "/community" },
      { label: "Internships", href: "/internships" },
      { label: "Messages", href: "/messages" },
    ],
  },
  {
    title: "Your space",
    links: [
      { label: "My profile", href: "/profile" },
      { label: "Mentor studio", href: "/mentor/dashboard" },
      { label: "Company workspace", href: "/company" },
    ],
  },
  {
    title: "Discover",
    links: [
      { label: "Ways to learn", href: "/#sessions" },
      { label: "AI learning tools", href: "/#ai-tools" },
    ],
  },
];

export default function SiteFooter() {
  return (
    <footer role="contentinfo" className="relative isolate w-full overflow-hidden border-t border-white/10 bg-[#070b16] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-[-0.12em] select-none whitespace-nowrap text-center text-[clamp(5rem,17vw,22rem)] leading-[0.8] font-black tracking-[-0.065em] text-white/[0.035]"
      >
        SkillVerse
      </div>

      <div className="relative mx-auto max-w-6xl px-6 pt-14 pb-7 sm:px-8 sm:pt-18 sm:pb-8 lg:pt-20">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 lg:grid-cols-[minmax(240px,1.8fr)_repeat(4,minmax(0,1fr))] lg:gap-x-9">
          <div className="col-span-2 sm:col-span-4 lg:col-span-1 lg:pr-5">
            <Link
              href="/"
              aria-label="SkillVerse home"
              className="inline-flex rounded-md focus-visible:outline-2 focus-visible:outline-offset-6 focus-visible:outline-indigo-300"
            >
              <Image
                src="/skillverse-logo-transparent.png"
                alt="SkillVerse"
                width={158}
                height={34}
                className="h-auto w-[158px] brightness-0 invert"
              />
            </Link>
            <p className="mt-5 max-w-[270px] text-sm leading-7 text-slate-400">
              Learn with mentors. Share what you know. Build something meaningful
              with people on the same path.
            </p>
            <p className="mt-4 text-xs text-slate-400">
              Demo contact: <span className="text-slate-300">hello@skillverse.example</span>
            </p>
            <div className="mt-5 flex items-center gap-4 text-slate-400">
              <span title="X profile coming soon" aria-label="X profile coming soon">
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.5 5.4 22H2.2l8.3-9.5L.8 2h6.5l4.5 6.8L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" />
                </svg>
              </span>
              <span title="Instagram profile coming soon" aria-label="Instagram profile coming soon">
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
                </svg>
              </span>
              <span title="LinkedIn profile coming soon" aria-label="LinkedIn profile coming soon">
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M7.5 10v7M11.5 17v-7m0 3a3 3 0 0 1 6 0v4" />
                  <circle cx="7.5" cy="7" r="0.8" fill="currentColor" stroke="none" />
                </svg>
              </span>
              <span className="text-[10px] tracking-wide">Profiles coming soon</span>
            </div>
          </div>

          {linkGroups.map((group) => (
            <nav key={group.title} aria-label={`Footer: ${group.title}`}>
              <h2 className="mb-5 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400">
                {group.title}
              </h2>
              <ul className="space-y-3.5">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-block rounded-sm text-[13px] leading-6 text-slate-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-300"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-t border-white/10 pt-6 text-[11px] text-slate-400 sm:mt-16">
          <p>© {new Date().getFullYear()} SkillVerse. All rights reserved.</p>
          <p className="hidden sm:block">Learn from people. Build with people.</p>
          <a
            href="#page-top"
            className="inline-flex items-center gap-2 rounded-sm text-slate-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-300"
          >
            Back to top
            <ArrowRight aria-hidden="true" className="size-3.5 -rotate-90" />
          </a>
        </div>
      </div>
    </footer>
  );
}
