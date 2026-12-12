import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#172554] text-white",
        violet: "border-[#7557E8]/20 bg-[#7557E8]/10 text-[#7557E8]",
        brand: "border-[#635BFF]/20 bg-[#EEF2FF] text-[#4F46E5]",
        aqua: "border-[#06B6D4]/25 bg-[#ECFEFF] text-[#0E7490]",
        sky: "border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#0284C7]",
        secondary: "border-slate-200 bg-slate-100 text-slate-700",
        outline: "border-slate-200 text-slate-600 bg-white",
        demo: "border-amber-200 bg-amber-50 text-amber-800",
        success: "border-emerald-200 bg-emerald-50 text-emerald-700",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
