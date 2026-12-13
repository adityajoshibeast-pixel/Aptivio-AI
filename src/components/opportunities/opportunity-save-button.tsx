"use client";

import { Bookmark, BookmarkCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface OpportunitySaveButtonProps {
  opportunityId: string | null;
  saved: boolean;
  saving?: boolean;
  onToggle: () => void;
}

export function OpportunitySaveButton({
  opportunityId,
  saved,
  saving = false,
  onToggle,
}: OpportunitySaveButtonProps) {
  const unavailable = !opportunityId;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={saving || unavailable}
      onClick={onToggle}
      className={`h-8 gap-1.5 px-3 text-xs font-medium ${
        saved
          ? "border-[#7557E8]/40 bg-[#F4F1FE] text-[#7557E8] hover:bg-[#EDE8FD]"
          : "text-[#172554] hover:border-slate-300"
      }`}
      aria-pressed={saved}
      aria-label={unavailable ? "Saving unavailable for this listing" : saved ? "Remove saved opportunity" : "Save opportunity"}
    >
      {saving
        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
        : saved
          ? <BookmarkCheck className="h-3.5 w-3.5 text-[#7557E8]" />
          : <Bookmark className="h-3.5 w-3.5" />}
      <span>{unavailable ? "Unavailable" : saved ? "Saved" : "Save"}</span>
    </Button>
  );
}
