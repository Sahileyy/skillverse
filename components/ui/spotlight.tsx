"use client";

// Adapted from ibelick's Motion Primitives Spotlight, featured on 21st.dev.
// Source and MIT license: README.md, “Community component credits”.
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef } from "react";

/** Decorative only. The parent card supplies the spotlight-card class. */
export function Spotlight() {
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const x = useSpring(0, { stiffness: 170, damping: 30 });
  const y = useSpring(0, { stiffness: 170, damping: 30 });
  const left = useTransform(x, (value) => value - 180);
  const top = useTransform(y, (value) => value - 180);

  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent || reduceMotion) return;

    const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const move = (event: PointerEvent) => {
      if (!pointer.matches || event.pointerType === "touch") return;
      const bounds = parent.getBoundingClientRect();
      x.set(event.clientX - bounds.left);
      y.set(event.clientY - bounds.top);
    };
    const enter = (event: PointerEvent) => {
      if (!pointer.matches || event.pointerType === "touch") return;
      const bounds = parent.getBoundingClientRect();
      x.jump(event.clientX - bounds.left);
      y.jump(event.clientY - bounds.top);
    };
    parent.addEventListener("pointerenter", enter);
    parent.addEventListener("pointermove", move);
    return () => {
      parent.removeEventListener("pointerenter", enter);
      parent.removeEventListener("pointermove", move);
    };
  }, [reduceMotion, x, y]);

  return (
    <motion.div
      ref={ref}
      aria-hidden="true"
      className="card-spotlight pointer-events-none absolute -z-10 size-[360px] rounded-full"
      style={{ left, top }}
    />
  );
}
