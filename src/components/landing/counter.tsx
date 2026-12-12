"use client";

import { useEffect, useRef, useState } from "react";

interface CounterProps {
  value: number;
  suffix?: string;
  prefix?: string;
  durationMs?: number;
  className?: string;
}

/**
 * Counts up once when scrolled into view. Renders `0` on the server and on
 * first client paint (so hydration matches), then animates. Reduced-motion
 * users see the final value immediately, and a scroll/resize fallback covers
 * environments where IntersectionObserver callbacks are throttled.
 */
export function Counter({
  value,
  suffix = "",
  prefix = "",
  durationMs = 1200,
  className,
}: CounterProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const started = useRef(false);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      setDisplay(value);
      return;
    }

    let tickTimer: ReturnType<typeof setTimeout> | null = null;

    const start = () => {
      if (started.current) return;
      started.current = true;
      cleanupListeners();

      const begin = performance.now();
      // setTimeout-driven so the count still advances in throttled tabs
      // where requestAnimationFrame callbacks are suspended.
      const tick = () => {
        const progress = Math.min(1, (performance.now() - begin) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(Math.round(value * eased));
        if (progress < 1) {
          tickTimer = setTimeout(tick, 40);
        } else {
          tickTimer = null;
        }
      };
      tick();
    };

    const isInView = () => {
      const rect = node.getBoundingClientRect();
      return rect.top < window.innerHeight * 0.95 && rect.bottom > 0;
    };

    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleFallbackCheck = () => {
      if (fallbackTimer !== null || started.current) return;
      fallbackTimer = setTimeout(() => {
        fallbackTimer = null;
        if (isInView()) start();
      }, 140);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          start();
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.4 }
    );

    function cleanupListeners() {
      window.removeEventListener("scroll", scheduleFallbackCheck);
      window.removeEventListener("resize", scheduleFallbackCheck);
      if (fallbackTimer !== null) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    }

    observer.observe(node);
    window.addEventListener("scroll", scheduleFallbackCheck, { passive: true });
    window.addEventListener("resize", scheduleFallbackCheck);
    scheduleFallbackCheck();

    return () => {
      observer.disconnect();
      cleanupListeners();
      if (tickTimer !== null) clearTimeout(tickTimer);
    };
  }, [value, durationMs]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {display.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}
