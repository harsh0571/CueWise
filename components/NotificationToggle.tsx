"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Bell,
  BellOff,
  CheckCircle2,
  Loader2,
  Send,
  Smartphone,
  X,
} from "lucide-react";

interface NotificationToggleProps {
  vapidConfigured?: boolean;
  onUnauthorized?: () => void;
  variant?: "pill" | "sidebar";
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectIosNonStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true;
  return isIos && !isStandalone;
}

function detectPushSupport(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function NotificationToggle({
  vapidConfigured = true,
  onUnauthorized,
  variant = "pill",
}: NotificationToggleProps) {
  const [open, setOpen] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  const pushSupported = useSyncExternalStore(
    () => () => {},
    detectPushSupport,
    () => false
  );
  const isIosBrowser = useSyncExternalStore(
    () => () => {},
    detectIosNonStandalone,
    () => false
  );

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const refreshSubscriptionStatus = async () => {
    setChecking(true);
    try {
      let endpointParam = "";
      if (pushSupported) {
        const reg = await navigator.serviceWorker.getRegistration();
        const existingSub = await reg?.pushManager.getSubscription();
        if (existingSub?.endpoint) {
          endpointParam = `?endpoint=${encodeURIComponent(existingSub.endpoint)}`;
        }
      }
      const res = await fetch(`/api/push/subscribe${endpointParam}`);
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { subscribed?: boolean };
        setSubscribed(Boolean(data.subscribed));
      }
    } catch {
      // Ignore silent status check errors
    } finally {
      setChecking(false);
    }
  };

  const handleToggleOpen = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    setError(null);
    setStatusMessage(null);
    if (nextOpen) {
      void refreshSubscriptionStatus();
    }
  };

  const handleEnable = async () => {
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
    if (!vapidConfigured || !vapidPublicKey) {
      setError(
        "Web Push VAPID keys are not configured yet in your environment."
      );
      return;
    }

    if (!pushSupported) {
      setError("Push notifications are not supported in this browser.");
      return;
    }

    setBusy(true);
    setError(null);
    setStatusMessage(null);

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setError(
          "Notification permission was denied. Enable notifications in browser settings."
        );
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));

      const json = subscription.toJSON();
      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;
      if (!json.endpoint || !p256dh || !auth) {
        throw new Error("Browser returned an incomplete push subscription.");
      }

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: { p256dh, auth },
        }),
      });

      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not save notification settings.");
      }

      setSubscribed(true);
      setStatusMessage("Discreet reflection nudges enabled.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not enable push notifications."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    setError(null);
    setStatusMessage(null);

    try {
      let endpoint: string | undefined;
      if (pushSupported) {
        const reg = await navigator.serviceWorker.getRegistration();
        const existing = await reg?.pushManager.getSubscription();
        if (existing) {
          endpoint = existing.endpoint;
          await existing.unsubscribe();
        }
      }

      const res = await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(endpoint ? { endpoint } : {}),
      });

      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Could not disable notifications.");
      }

      setSubscribed(false);
      setStatusMessage("Notifications turned off.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not disable notifications."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    setError(null);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not send test notification.");
      }
      setStatusMessage("Discreet test notification sent!");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not send test notification."
      );
    } finally {
      setTesting(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      {variant === "sidebar" ? (
        <button
          type="button"
          onClick={handleToggleOpen}
          aria-expanded={open}
          aria-label="Notification settings"
          className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-200/50 hover:text-stone-900 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Bell className="h-3.5 w-3.5 text-stone-500" />
            <span>Check-in Nudges</span>
          </span>
          {subscribed && (
            <span className="h-2 w-2 rounded-full bg-rose-700" />
          )}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleToggleOpen}
          aria-expanded={open}
          aria-label="Notification settings"
          title="Discreet reflection nudges"
          className={`relative inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-colors ${
            subscribed
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900"
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          {subscribed && (
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-rose-700 ring-2 ring-white" />
          )}
        </button>
      )}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-[1px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-4 text-stone-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    Discreet Check-In Nudges
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-stone-500">
                    Lock-screen reminders never mention names, profiles, or chats.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications menu"
                  className="rounded-xl p-1 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {isIosBrowser && (
                <div className="flex items-start gap-2 rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-[11px] leading-relaxed text-stone-700">
                  <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-700" />
                  <span>
                    On iPhone, add Dilwise to your Home Screen first (Share → Add to
                    Home Screen) to enable notifications.
                  </span>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-1.5 rounded-xl border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] text-red-800">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              {statusMessage && (
                <div className="flex items-start gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{statusMessage}</span>
                </div>
              )}

              <div className="space-y-2">
                {checking ? (
                  <div className="flex items-center justify-center gap-2 py-2 text-xs text-stone-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-700" />
                    <span>Checking device status...</span>
                  </div>
                ) : subscribed ? (
                  <>
                    <button
                      type="button"
                      onClick={handleDisable}
                      disabled={busy}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 transition-colors"
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <BellOff className="h-3.5 w-3.5" />
                      )}
                      <span>Disable Nudges</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSendTest}
                      disabled={testing}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-700 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50 transition-colors"
                    >
                      {testing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {testing ? "Sending..." : "Send Test Notification"}
                      </span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleEnable}
                    disabled={busy || isIosBrowser || !pushSupported}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-700 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50 transition-colors"
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Bell className="h-3.5 w-3.5" />
                    )}
                    <span>{busy ? "Enabling..." : "Enable Nudges"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
