import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { isSupabaseAuthConfigured } from "@/lib/supabase/config";

export default function SignupPage() {
  const supabaseConfigured = isSupabaseAuthConfigured();

  return (
    <Suspense fallback={null}>
      <AuthForm mode="signup" supabaseConfigured={supabaseConfigured} />
    </Suspense>
  );
}
