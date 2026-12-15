import type { User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { isSupabaseAuthConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export type AuthResult =
  | { user: User; errorResponse: null }
  | { user: null; errorResponse: NextResponse };

export async function requireUser(): Promise<AuthResult> {
  if (!isSupabaseAuthConfigured()) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        {
          error:
            "Supabase Auth is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment.",
          code: "AUTH_NOT_CONFIGURED",
        },
        { status: 503 }
      ),
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return {
        user: null,
        errorResponse: NextResponse.json(
          { error: "Unauthorized. Please sign in.", code: "UNAUTHORIZED" },
          { status: 401 }
        ),
      };
    }

    return { user, errorResponse: null };
  } catch {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Unauthorized. Please sign in.", code: "UNAUTHORIZED" },
        { status: 401 }
      ),
    };
  }
}
