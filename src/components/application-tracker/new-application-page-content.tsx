"use client";

import { useRouter } from "next/navigation";
import { ApplicationForm } from "@/components/application-tracker/application-form";
import type { ApplicationRecord } from "@/types";

export function NewApplicationPageContent() {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div><h1 className="text-2xl font-bold text-[#172554]">Add an application</h1><p className="mt-1 text-sm text-slate-500">Track an opportunity and decide what to do next.</p></div>
      <ApplicationForm
        onSaved={(application: ApplicationRecord) => router.push(`/dashboard/applications/${application.id}`)}
        onCancel={() => router.push("/dashboard/applications")}
      />
    </div>
  );
}
