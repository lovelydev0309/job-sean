"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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
export function useNewJobNotifications(onNewJob: () => void) {
  const [tabId] = useState(() => Math.random().toString(36).slice(2) + Date.now().toString(36));
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [canNotify, setCanNotify] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const onNewJobRef = useRef(onNewJob);
  onNewJobRef.current = onNewJob;

  useEffect(() => {
    const supported = "Notification" in window && window.isSecureContext;
    setCanNotify(supported);
    setPermission(supported ? Notification.permission : "unsupported");
  }, []);

  const dismiss = useCallback((key: number) => setToasts((t) => t.filter((x) => x.key !== key)), []);

  useEffect(() => {
    const es = new EventSource("/api/events");

    es.addEventListener("job", (msg) => {
      const evt = JSON.parse((msg as MessageEvent).data) as NewJobEvent;
      onNewJobRef.current();
      if (evt.by === tabId) return;

      const text = describe(evt);
      const key = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-3), { key, text }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.key !== key)), 8000);

      if ("Notification" in window && window.isSecureContext && Notification.permission === "granted") {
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

    return () => es.close();
  }, [tabId]);

  const enable = useCallback(async () => {
    if (!("Notification" in window)) return;
    setPermission(await Notification.requestPermission());
  }, []);

  return { tabId, permission, canNotify, enable, toasts, dismiss };
}
