import Link from "next/link";
import { ArrowLeft, Clock, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ComingSoonPanelProps {
  title: string;
  description: string;
  phaseLabel?: string;
}

export function ComingSoonPanel({
  title,
  description,
  phaseLabel = "Scheduled for a future phase",
}: ComingSoonPanelProps) {
  return (
    <Card className="border-dashed border-slate-300 bg-white">
      <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F1FE] text-[#7557E8]">
          <Sparkles className="h-7 w-7" />
        </div>

        <Badge variant="violet" className="mt-5 gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          Coming Soon &mdash; {phaseLabel}
        </Badge>

        <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#172554]">
          {title}
        </h2>

        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-slate-600">
          {description}
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Button variant="default" asChild className="gap-2">
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" />
              Back to Overview
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/profile">Review My Profile</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
