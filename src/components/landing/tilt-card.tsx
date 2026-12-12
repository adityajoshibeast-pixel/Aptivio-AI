"use client";

import { useRef } from "react";
import type { MouseEvent } from "react";
import { cn } from "@/lib/utils";

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Subtle 3D tilt + shine wrapper. The effect is pointer-driven and only
 * activates on fine pointers, so touch devices and reduced-motion users
 * simply get the static card.
 */
export function TiltCard({ children, className }: TiltCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const frame = useRef<number | null>(null);

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const node = ref.current;
    if (!node) return;
    if (typeof window === "undefined") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    if (frame.current !== null) cancelAnimationFrame(frame.current);
    const { clientX, clientY } = event;

    frame.current = requestAnimationFrame(() => {
      const rect = node.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width - 0.5;
      const y = (clientY - rect.top) / rect.height - 0.5;
      node.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(
        2
      )}deg) rotateY(${(x * 7).toFixed(2)}deg) translateY(-4px)`;
    });
  };

  const handleMouseLeave = () => {
    const node = ref.current;
    if (!node) return;
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    node.style.transform = "";
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={cn("tilt-shine", className)}
    >
      {children}
    </div>
  );
}
