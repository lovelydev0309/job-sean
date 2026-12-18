"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { reloadForNewVersion } from "@/lib/staleBuild";
import { pushSupported, subscribeToPush } from "@/lib/pushClient";

type NewJobEvent = {
  type: "job-created";
  id: number;
  jobTitle: string;
  company: string;
  clientName: string;
  jobLink: string;
  by: string | null;
};

type Toast = { key: number; text: string };

function describe(e: NewJobEvent) {
  const title = e.jobTitle || "Untitled job";
  const who = [e.clientName, e.company].filter(Boolean).join(" · ");
  return who ? `${title} — ${who}` : title;
}

/**
 * Listens to /api/events for jobs added by anyone, shows a desktop notification
 * (if allowed) plus an in-page toast, and calls onNewJob so the list refreshes.
 * The tab that added the job is skipped (it already sees it).
 */
export function useNewJobNotifications(onNewJob: () => void, pageBuildId?: string, isBusy?: () => boolean) {
  const isBusyRef = useRef(isBusy);
  isBusyRef.current = isBusy;
  const [newVersion, setNewVersion] = useState(false);
  const [tabId] = useState(() => Math.random().toString(36).slice(2) + Date.now().toString(36));
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [canNotify, setCanNotify] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [online, setOnline] = useState(true);
  const onNewJobRef = useRef(onNewJob);
  onNewJobRef.current = onNewJob;

  const [pushEndpoint, setPushEndpoint] = useState<string | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);
  const pushEndpointRef = useRef<string | null>(null);
  pushEndpointRef.current = pushEndpoint;

  const connectPush = useCallback(async () => {
    try {
      setPushError(null);
      setPushEndpoint(await subscribeToPush());
    } catch (err) {
      console.error(err);
      setPushError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    const supported = pushSupported();
    setCanNotify(supported);
    setPermission(supported ? Notification.permission : "unsupported");
    // Already allowed on an earlier visit: make sure this browser is still subscribed.
    if (supported && Notification.permission === "granted") void connectPush();
  }, [connectPush]);

  const dismiss = useCallback((key: number) => setToasts((t) => t.filter((x) => x.key !== key)), []);

  useEffect(() => {
    const es = new EventSource("/api/events");
    let offlineTimer: ReturnType<typeof setTimeout> | undefined;

    // Show "offline" only if the connection stays down for a few seconds.
    es.onerror = () => {
      clearTimeout(offlineTimer);
      offlineTimer = setTimeout(() => setOnline(false), 4000);
    };

    // If the server is running a newer build than this page, reload to the new version.
    es.addEventListener("hello", (msg) => {
      clearTimeout(offlineTimer);
      setOnline(true);
      const { buildId } = JSON.parse((msg as MessageEvent).data) as { buildId: string };
      if (pageBuildId && buildId !== pageBuildId) {
        // Don't throw away a half-filled form: let the page ask instead.
        if (isBusyRef.current?.()) setNewVersion(true);
        else reloadForNewVersion();
      }
    });

    es.addEventListener("job", (msg) => {
      const evt = JSON.parse((msg as MessageEvent).data) as NewJobEvent;
      onNewJobRef.current();
      if (evt.by === tabId) return;

      const text = describe(evt);
      const key = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-3), { key, text }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.key !== key)), 8000);

      // With push active the service worker shows the desktop notification; this is only a fallback.
      if (!pushEndpointRef.current && "Notification" in window && window.isSecureContext && Notification.permission === "granted") {
        const n = new Notification("New job added", {
          body: text,
          tag: `job-${evt.id}`,
        });
        n.onclick = () => {
          window.focus();
          n.close();
        };
      }
    });

    return () => {
      clearTimeout(offlineTimer);
      es.close();
    };
  }, [tabId, pageBuildId]);

  const enable = useCallback(async () => {
    if (!("Notification" in window)) return;
    const p = await Notification.requestPermission();
    setPermission(p);
    if (p === "granted") await connectPush();
  }, [connectPush]);

  return { tabId, permission, canNotify, enable, toasts, dismiss, online, newVersion, pushEndpoint, pushError, connectPush };
}
