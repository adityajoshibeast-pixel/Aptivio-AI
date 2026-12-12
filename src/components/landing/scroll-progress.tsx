"use client";

import { useEffect, useState } from "react";

/** Thin scroll-progress bar pinned to the top of the viewport. */
export function ScrollProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const update = () => {
      timer = null;
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const next = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      setProgress(next);
    };

    // setTimeout (not rAF) so the bar still updates in throttled tabs.
    const onScroll = () => {
      if (timer === null) timer = setTimeout(update, 60);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (timer !== null) clearTimeout(timer);
    };
  }, []);

  return (
    <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[70] h-[3px] bg-transparent">
      <div
        className="h-full bg-gradient-to-r from-[#635BFF] via-[#4F46E5] to-[#06B6D4]"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
