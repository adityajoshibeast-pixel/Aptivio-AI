import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Sign up for Aptivio AI and build your career baseline.",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Create your Aptivio AI account"
      subtitle="Start building your career baseline in under two minutes."
    >
      <SignupForm />
    </AuthShell>
  );
}
