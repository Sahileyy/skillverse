"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { X } from "@/components/ui/icons";
import { AnimatedBackground, AnimatedBackgroundItem } from "@/components/ui/animated-background";

export type NavbarLink = {
  label: string;
  href: string;
  active?: boolean;
};

type Navbar1Props = {
  brand: ReactNode;
  links: NavbarLink[];
  actions: ReactNode;
  mobileActions: (closeMenu: () => void) => ReactNode;
};

function MobileNavigation({
  brand,
  links,
  mobileActions,
  onClose,
}: Omit<Navbar1Props, "actions"> & { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) onClose();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener("change", closeOnDesktop);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      id="mobile-navigation"
      aria-label="Navigation menu"
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-x-hidden border-0 bg-white p-0 text-slate-900 backdrop:bg-slate-950/20"
    >
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, x: "100%" }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="mx-auto flex min-h-full max-w-xl flex-col px-6 py-6"
      >
        <div className="flex items-center justify-between">
          <div onClick={onClose}>{brand}</div>
          <button
            autoFocus
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="flex size-11 items-center justify-center rounded-full bg-slate-100 transition hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <nav aria-label="Mobile primary navigation" className="my-10 space-y-2">
          {links.map((link, index) => (
            <motion.div
              key={link.href}
              initial={reduceMotion ? false : { opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: reduceMotion ? 0 : index * 0.06 + 0.1 }}
            >
              <Link
                href={link.href}
                aria-current={link.active ? "page" : undefined}
                onClick={onClose}
                className={`block rounded-2xl px-4 py-4 text-lg font-semibold transition-colors ${link.active ? "bg-indigo-50 text-indigo-700" : "text-slate-800 hover:bg-slate-50"}`}
              >
                {link.label}
              </Link>
            </motion.div>
          ))}
        </nav>
        <div className="mt-auto border-t border-slate-100 pt-6">
          {mobileActions(onClose)}
        </div>
      </motion.div>
    </dialog>
  );
}

export function Navbar1({
  brand,
  links,
  actions,
  mobileActions,
}: Navbar1Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedHref, setHighlightedHref] = useState<string | null>(null);
  const closeMenu = useCallback(() => setIsOpen(false), []);
  const reduceMotion = useReducedMotion();

  return (
    <header className="sticky top-0 z-40 w-full bg-transparent px-3 py-3 sm:px-6 sm:py-5">
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-3 rounded-full border border-slate-200/70 bg-white px-5 py-3 shadow-[0_8px_30px_-10px_rgba(15,23,42,0.18)] sm:px-6 lg:gap-5"
      >
        <motion.div
          whileHover={reduceMotion ? undefined : { rotate: 2 }}
          className="shrink-0"
        >
          {brand}
        </motion.div>
        <nav
          aria-label="Primary navigation"
          onPointerLeave={() => setHighlightedHref(null)}
          className="hidden items-center gap-1 lg:flex"
        >
          <AnimatedBackground>
            {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onPointerEnter={() => setHighlightedHref(link.href)}
                  onFocus={() => setHighlightedHref(link.href)}
                  onBlur={() => setHighlightedHref(null)}
                  aria-current={link.active ? "page" : undefined}
                  className={`relative isolate inline-flex whitespace-nowrap rounded-full px-3 py-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 xl:text-[13px] ${link.active ? "text-indigo-700" : "text-slate-700 hover:bg-slate-50 hover:text-slate-950"}`}
                >
                  <AnimatedBackgroundItem active={highlightedHref ? highlightedHref === link.href : Boolean(link.active)} />
                  {link.label}
                </Link>
            ))}
          </AnimatedBackground>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          <motion.button
            type="button"
            aria-label="Open navigation menu"
            aria-haspopup="dialog"
            aria-controls={isOpen ? "mobile-navigation" : undefined}
            aria-expanded={isOpen}
            onClick={() => setIsOpen(true)}
            whileTap={reduceMotion ? undefined : { scale: 0.9 }}
            className="flex size-10 items-center justify-center rounded-full text-slate-800 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 lg:hidden"
          >
            <svg
              aria-hidden="true"
              className="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </motion.button>
        </div>
      </motion.div>
      {isOpen && (
        <MobileNavigation
          brand={brand}
          links={links}
          mobileActions={mobileActions}
          onClose={closeMenu}
        />
      )}
    </header>
  );
}
