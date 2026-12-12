import { Fragment } from "react";
import { cn } from "@/lib/utils";

interface MarqueeProps {
  items: React.ReactNode[];
  direction?: "left" | "right";
  className?: string;
}

/**
 * CSS-only marquee row. The items are rendered twice so the -50% translate
 * loop is seamless; animation pauses on hover/focus and is disabled entirely
 * for reduced-motion users via globals.css.
 */
export function Marquee({ items, direction = "left", className }: MarqueeProps) {
  const doubled = [...items, ...items];

  return (
    <div className={cn("marquee-viewport overflow-hidden", className)}>
      <div className="marquee-track" data-direction={direction}>
        {doubled.map((item, index) => (
          <Fragment key={index}>
            <span className="marquee-item">{item}</span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
