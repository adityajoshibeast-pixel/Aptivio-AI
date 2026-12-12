"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const A4_WIDTH_PX = 793.7; // 210mm @ 96dpi

interface ResumePreviewFrameProps {
  children: React.ReactNode;
  title?: string;
}

/**
 * Scales a fixed 210mm A4 resume preview to fit any container width using
 * ResizeObserver + dynamic wrapper height so CSS transform never leaves
 * empty scrollable ghost space underneath.
 */
export function ResumePreviewFrame({
  children,
  title = "Full A4 Resume Preview",
}: ResumePreviewFrameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  const [scaledHeight, setScaledHeight] = useState<number>(460);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const inner = innerRef.current;
    if (!container || !inner) return;

    const update = () => {
      const availW = container.clientWidth;
      if (availW <= 0) return;
      const nextScale = Math.min(1, availW / A4_WIDTH_PX);
      const naturalH = inner.scrollHeight || 1122.5;
      setScale(nextScale);
      setScaledHeight(Math.ceil(naturalH * nextScale));
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(container);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [children]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-500">
          Live A4 preview ({Math.round(scale * 100)}%)
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setExpanded(true)}
          className="h-7 gap-1 px-2 text-xs text-slate-600"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          Expand
        </Button>
      </div>

      <div
        ref={containerRef}
        className="max-h-[540px] w-full overflow-y-auto overflow-x-hidden rounded-md border border-slate-200 bg-slate-100 p-2 shadow-sm"
      >
        <div
          style={{
            height: `${scaledHeight}px`,
            width: "100%",
            overflow: "hidden",
          }}
        >
          <div
            ref={innerRef}
            style={{
              width: `${A4_WIDTH_PX}px`,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            {children}
          </div>
        </div>
      </div>

      <Dialog open={expanded} onOpenChange={setExpanded}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              Scroll vertically to inspect multi-page A4 flow. Export PDF for
              the final downloadable file.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[75dvh] overflow-auto rounded-lg border border-slate-200 bg-slate-100 p-4">
            <div className="mx-auto w-fit shadow-md">{children}</div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
