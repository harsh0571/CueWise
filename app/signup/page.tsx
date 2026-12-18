import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { isSupabaseAuthConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Sign Up",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SignupPage() {
  const supabaseConfigured = isSupabaseAuthConfigured();

  return (
    <Suspense fallback={null}>
      <AuthForm mode="signup" supabaseConfigured={supabaseConfigured} />
    </Suspense>
  );
}
