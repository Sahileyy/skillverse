"use client";

// Simplified word reveal adapted from ibelick's Motion Primitives on 21st.dev.
// Source and MIT license: README.md, “Community component credits”.
import { motion, useReducedMotion } from "motion/react";
import { Fragment } from "react";

export function TextEffect({
  children,
  className,
  delay = 0,
}: {
  children: string;
  className?: string;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <span>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {children.split(" ").map((word, index) => (
          <Fragment key={`${index}-${word}`}>
            {index > 0 ? " " : null}
            <motion.span
              className={`text-effect-word inline-block ${className ?? ""}`}
              initial={false}
              animate={
                reduceMotion
                  ? undefined
                  : { opacity: [0, 1], y: [12, 0], filter: ["blur(4px)", "blur(0px)"] }
              }
              transition={{
                duration: 0.5,
                delay: delay + index * 0.035,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {word}
            </motion.span>
          </Fragment>
        ))}
      </span>
    </span>
  );
}
