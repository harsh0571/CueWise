"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            nonce?: string;
            use_fedcm_for_prompt?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, unknown>
          ) => void;
        };
      };
    };
  }
}

async function generateNonce(): Promise<[string, string]> {
  const rawNonce = btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))
  );
  const encoded = new TextEncoder().encode(rawNonce);
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  const hashedNonce = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return [rawNonce, hashedNonce];
}

interface GoogleSignInButtonProps {
  nextPath?: string;
}

export function GoogleSignInButton({
  nextPath = "/app",
}: GoogleSignInButtonProps) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || "";
  const [scriptReady, setScriptReady] = useState(
    () => typeof window !== "undefined" && Boolean(window.google)
  );
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(() =>
    clientId
      ? null
      : "Google Sign-In is unavailable: NEXT_PUBLIC_GOOGLE_CLIENT_ID is not configured."
  );
  const router = useRouter();

  useEffect(() => {
    if (!clientId || !scriptReady || !window.google || !buttonRef.current) {
      return;
    }

    let cancelled = false;

    async function initGoogleSignIn() {
      if (!buttonRef.current) return;

      const [rawNonce, hashedNonce] = await generateNonce();
      if (cancelled || !buttonRef.current) return;

      window.google!.accounts.id.initialize({
        client_id: clientId,
        nonce: hashedNonce, // Google receives the SHA-256 hashed nonce
        use_fedcm_for_prompt: true,
        callback: async (response) => {
          setError(null);
          setSigningIn(true);
          try {
            const supabase = createClient();
            const { error: authError } = await supabase.auth.signInWithIdToken({
              provider: "google",
              token: response.credential,
              nonce: rawNonce, // Supabase receives the raw unhashed nonce
            });

            if (authError) {
              setError(authError.message);
              setSigningIn(false);
              return;
            }

            const safeTarget =
              nextPath.startsWith("/") &&
              !nextPath.startsWith("//") &&
              nextPath !== "/"
                ? nextPath
                : "/app";
            router.push(safeTarget);
            router.refresh();
          } catch (err) {
            setError(
              err instanceof Error
                ? err.message
                : "Could not complete Google Sign-In. Please try again."
            );
            setSigningIn(false);
          }
        },
      });

      const containerWidth = buttonRef.current.parentElement?.clientWidth ?? 320;
      const buttonWidth = Math.min(340, Math.max(240, containerWidth));

      buttonRef.current.innerHTML = "";
      window.google!.accounts.id.renderButton(buttonRef.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        width: buttonWidth,
      });
    }

    void initGoogleSignIn();
    return () => {
      cancelled = true;
    };
  }, [clientId, scriptReady, router, nextPath]);

  return (
    <div className="flex w-full flex-col items-center gap-2">
      {clientId && (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onReady={() => setScriptReady(true)}
          onError={() =>
            setError("Could not load Google Sign-In script. Please try email sign-in.")
          }
        />
      )}

      {signingIn ? (
        <div className="flex h-[44px] w-full max-w-[340px] items-center justify-center gap-2 rounded-full border border-stone-200 bg-white px-4 text-xs font-medium text-stone-700">
          <Loader2 className="h-4 w-4 animate-spin text-rose-700" />
          <span>Signing in with Google...</span>
        </div>
      ) : (
        <div
          ref={buttonRef}
          className={`flex w-full justify-center ${clientId ? "min-h-[44px]" : ""}`}
        />
      )}

      {error && (
        <p className="text-center text-xs text-red-600">{error}</p>
      )}
    </div>
  );
}
