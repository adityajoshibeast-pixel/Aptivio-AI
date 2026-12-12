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
      title={unavailable ? "Saving becomes available once this listing is added to the opportunity catalogue." : undefined}
      aria-label={unavailable ? "Saving unavailable for this listing" : saved ? "Remove saved opportunity" : "Save opportunity"}
    >
      {saving
        ? <Loader2 className="h-4 w-4 animate-spin" />
        : saved
          ? <BookmarkCheck className="h-4 w-4 text-[#7557E8]" />
          : <Bookmark className="h-4 w-4" />}
      <span>{unavailable ? "Save unavailable" : saved ? "Saved" : "Save"}</span>
    </Button>
  );
}
