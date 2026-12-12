import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  inverted?: boolean;
  className?: string;
}

export function Logo({
  href = "/",
  size = "md",
  showTagline = false,
  inverted = false,
  className,
}: LogoProps) {
  const wordmarkHeights = {
    sm: "h-7",
    md: "h-8",
    lg: "h-10",
  };

  const iconSizes = {
    sm: "h-7 w-7",
    md: "h-8 w-8",
    lg: "h-10 w-10",
  };

  const textSizes = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-xl",
  };

  const content =
    !inverted && !showTagline ? (
      <span className={cn("inline-flex items-center", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo/aptivio-wordmark.png"
          alt="Aptivio AI"
          width={972}
          height={260}
          className={cn(wordmarkHeights[size], "w-auto shrink-0 select-none")}
        />
      </span>
    ) : (
      <span className={cn("inline-flex items-center gap-2.5", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo/aptivio-icon.png"
          alt=""
          width={512}
          height={512}
          aria-hidden="true"
          className={cn(
            iconSizes[size],
            "shrink-0 rounded-lg select-none",
            inverted && "ring-1 ring-white/25"
          )}
        />
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              "font-display font-bold tracking-tight",
              textSizes[size],
              inverted ? "text-white" : "text-[#172554]"
            )}
          >
            Aptivio{" "}
            <span className={inverted ? "text-[#38BDF8]" : "text-[#635BFF]"}>
              AI
            </span>
          </span>
          {showTagline && (
            <span
              className={cn(
                "mt-0.5 text-[10px] font-medium uppercase tracking-wide",
                inverted ? "text-slate-300" : "text-slate-500"
              )}
            >
              Discover. Develop. Advance.
            </span>
          )}
        </span>
      </span>
    );

  if (!href) return content;

  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7557E8]"
    >
      {content}
    </Link>
  );
}
