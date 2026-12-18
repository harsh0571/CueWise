"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "dilwise_install_dismissed_until";
const LEGACY_DISMISS_KEY = "cuewise_install_dismissed_until";
const DISMISS_EVENT = "dilwise-install-dismiss";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function subscribeToDismiss(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(DISMISS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(DISMISS_EVENT, callback);
  };
}

function getIsDismissed(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw =
      window.localStorage.getItem(DISMISS_KEY) ||
      window.localStorage.getItem(LEGACY_DISMISS_KEY);
    if (!raw) return false;
    const until = Number.parseInt(raw, 10);
    return Number.isFinite(until) && Date.now() < until;
  } catch {
    return false;
  }
}

function getIsStandalone(): boolean {
  if (typeof window === "undefined") return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function getIsIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return isIos && isSafari;
}

export function InstallBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);

  const dismissed = useSyncExternalStore(
    subscribeToDismiss,
    getIsDismissed,
    () => true
  );
  const isStandalone = useSyncExternalStore(
    () => () => {},
    getIsStandalone,
    () => true
  );
  const isIosSafari = useSyncExternalStore(
    () => () => {},
    getIsIosSafari,
    () => false
  );

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalledNow(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isStandalone || installedNow || dismissed) {
    return null;
  }

  if (!deferredPrompt && !isIosSafari) {
    return null;
  }

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(
        DISMISS_KEY,
        String(Date.now() + SEVEN_DAYS_MS)
      );
      window.dispatchEvent(new Event(DISMISS_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalledNow(true);
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-rose-200/80 bg-rose-50/75 px-3.5 py-2.5 text-xs text-[#2A161F] shadow-2xs">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-rose-600 border border-rose-100">
          {deferredPrompt ? (
            <Smartphone className="h-4 w-4" />
          ) : (
            <Share className="h-4 w-4" />
          )}
        </span>

        {deferredPrompt ? (
          <div className="min-w-0">
            <p className="font-semibold text-[#2A161F]">
              Install Dilwise on your device
            </p>
            <p className="text-[11px] text-[#735562] truncate">
              Quick home-screen access &amp; discreet reflection nudges.
            </p>
          </div>
        ) : (
          <p className="text-xs leading-snug text-[#2A161F]">
            Add Dilwise to your Home Screen: tap{" "}
            <span className="font-semibold">Share → Add to Home Screen</span>{" "}
            for full-screen access &amp; notifications.
          </p>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs hover:from-rose-600 hover:to-pink-700 transition-all"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Install App</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install banner"
          className="rounded-lg p-1 text-[#735562] hover:bg-rose-100 hover:text-[#2A161F] transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
