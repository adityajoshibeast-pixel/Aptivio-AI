"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type RevealDirection = "up" | "left" | "right" | "zoom" | "none";

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  /** Delay in milliseconds before the reveal transition starts. */
  delay?: number;
  direction?: RevealDirection;
  /** Re-hide the element when it leaves the viewport. Defaults to false. */
  once?: boolean;
}

interface PendingReveal {
  element: HTMLElement;
  show: () => void;
}

/**
 * Shared fallback registry. IntersectionObserver is the primary trigger, but
 * some environments (occluded tabs, suspended renderers) suspend observer and
 * rAF callbacks. A single throttled scroll/resize listener keeps content from
 * ever being stuck at `opacity: 0`.
 */
const pending = new Set<PendingReveal>();
let listening = false;
let checkTimer: ReturnType<typeof setTimeout> | null = null;

function checkPending() {
  if (checkTimer !== null) {
    clearTimeout(checkTimer);
    checkTimer = null;
  }
  const viewportHeight = window.innerHeight;

  pending.forEach((entry) => {
    const rect = entry.element.getBoundingClientRect();
    const inView = rect.top < viewportHeight * 0.95 && rect.bottom > 0;
    if (inView) {
      entry.show();
      pending.delete(entry);
    }
  });

  if (pending.size === 0) {
    stopListening();
  }
}

function scheduleCheck() {
  if (checkTimer !== null) return;
  // setTimeout (not rAF) so the fallback also runs in suspended renderers.
  checkTimer = setTimeout(checkPending, 120);
}

function startListening() {
  if (listening) return;
  listening = true;
  window.addEventListener("scroll", scheduleCheck, { passive: true });
  window.addEventListener("resize", scheduleCheck);
}

function stopListening() {
  if (!listening) return;
  listening = false;
  window.removeEventListener("scroll", scheduleCheck);
  window.removeEventListener("resize", scheduleCheck);
  if (checkTimer !== null) {
    clearTimeout(checkTimer);
    checkTimer = null;
  }
}

/**
 * Lightweight scroll reveal built on IntersectionObserver + CSS transitions,
 * with a visibility-safe fallback. Falls back to fully visible content when
 * reduced motion is requested or IntersectionObserver is unavailable.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  direction = "up",
  once = true,
}: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const show = () => setVisible(true);

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      show();
      return;
    }

    const entry: PendingReveal = { element: node, show };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const observed of entries) {
          if (observed.isIntersecting) {
            show();
            pending.delete(entry);
            if (once) observer.unobserve(observed.target);
          } else if (!once) {
            setVisible(false);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    observer.observe(node);

    pending.add(entry);
    startListening();
    scheduleCheck();

    return () => {
      observer.disconnect();
      pending.delete(entry);
      if (pending.size === 0) stopListening();
    };
  }, [once]);

  return (
    <div
      ref={ref}
      data-visible={visible ? "true" : "false"}
      data-dir={direction}
      style={{ "--reveal-delay": `${delay}ms` } as React.CSSProperties}
      className={cn("reveal", className)}
    >
      {children}
    </div>
  );
}
