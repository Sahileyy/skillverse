"use client";

// Adapted from ibelick's Motion Primitives, featured on 21st.dev.
// Source and MIT license: README.md, “Community component credits”.
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AnimatedBackground({ children }: { children: ReactNode }) {
  const id = useId();
  return <LayoutGroup id={id}>{children}</LayoutGroup>;
}

export function AnimatedBackgroundItem({
  active,
  className,
}: {
  active: boolean;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  if (!active) return null;

  return (
    <motion.span
      aria-hidden="true"
      layoutId={reduceMotion ? undefined : "active-background"}
      initial={false}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-indigo-50",
        className,
      )}
    />
  );
}
