"use client";

import { useEffect, useState } from "react";

type Props = {
  canNotify: boolean;
  permission: NotificationPermission | "unsupported";
  pushOn: boolean;
  pushError: string | null;
  onEnable: () => void;
  onRetry: () => void;
};

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="secondary small"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // clipboard API needs a secure context; fall back to a hidden textarea
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.append(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? "Copied ✓" : "Copy"}
    </button>
  );
}

/** Explains how to turn desktop notifications on for this computer. */
export default function NotifyBar({ canNotify, permission, pushOn, pushError, onEnable, onRetry }: Props) {
  const [origin, setOrigin] = useState("");
  const [browser, setBrowser] = useState<"chrome" | "edge" | "firefox" | "other">("other");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    const ua = navigator.userAgent;
    setBrowser(/Edg\//.test(ua) ? "edge" : /Firefox\//.test(ua) ? "firefox" : /Chrome\//.test(ua) ? "chrome" : "other");
  }, []);

  if (!canNotify) {
    const flagsUrl = browser === "edge" ? "edge://flags/#unsafely-treat-insecure-origin-as-secure" : "chrome://flags/#unsafely-treat-insecure-origin-as-secure";
    return (
      <div className="notify-bar setup">
        <div className="notify-row">
          <span>
            🔔 <strong>Desktop notifications are off on this computer.</strong> One-time setup (1 minute) so you&apos;re alerted about new jobs even when this tab is closed.
          </span>
          <button type="button" onClick={() => setOpen((o) => !o)}>
            {open ? "Hide steps" : "Show me how"}
          </button>
        </div>
        {open &&
          (browser === "chrome" || browser === "edge" ? (
            <ol className="setup-steps">
              <li>
                Open a new tab and paste this into the address bar, then press Enter:
                <div className="copy-row">
                  <code>{flagsUrl}</code>
                  <CopyButton text={flagsUrl} />
                </div>
              </li>
              <li>
                In the highlighted <em>&quot;Insecure origins treated as secure&quot;</em> box, paste this address:
                <div className="copy-row">
                  <code>{origin}</code>
                  <CopyButton text={origin} />
                </div>
              </li>
              <li>
                Change the dropdown next to it from <em>Disabled</em> to <strong>Enabled</strong>.
              </li>
              <li>
                Click the <strong>Relaunch</strong> button at the bottom of the page.
              </li>
              <li>
                Come back here and click <strong>Enable notifications</strong>, then <strong>Allow</strong>.
              </li>
            </ol>
          ) : browser === "firefox" ? (
            <ol className="setup-steps">
              <li>
                Open <code>about:config</code> in a new tab and accept the warning.
              </li>
              <li>
                Search for <code>dom.securecontext.allowlist</code>, click ✏️ and enter <code>{new URL(origin || "http://x").hostname}</code>
                <CopyButton text={origin ? new URL(origin).hostname : ""} />
              </li>
              <li>Restart Firefox, come back here and click Enable notifications.</li>
            </ol>
          ) : (
            <p className="setup-steps">Please use Google Chrome or Microsoft Edge to get desktop notifications.</p>
          ))}
      </div>
    );
  }

  if (permission === "denied") {
    return (
      <div className="notify-bar">
        <span>
          🔕 Notifications are blocked for this site. Click the icon left of the address bar → <strong>Notifications</strong> → <strong>Allow</strong>, then
          reload.
        </span>
      </div>
    );
  }

  if (permission === "granted") {
    return (
      <div className="notify-bar">
        {pushOn ? (
          <span>🔔 Desktop notifications are on — you&apos;ll be alerted about new jobs even when this tab is closed (as long as the browser is running).</span>
        ) : pushError ? (
          <>
            <span>⚠️ Couldn&apos;t turn on background notifications: {pushError}</span>
            <button type="button" className="small" onClick={onRetry}>
              Try again
            </button>
          </>
        ) : (
          <span>🔔 Connecting desktop notifications…</span>
        )}
      </div>
    );
  }

  return (
    <div className="notify-bar">
      <span>🔔 Get a desktop notification whenever someone adds a job — even when this tab is closed.</span>
      <button type="button" onClick={onEnable}>
        Enable notifications
      </button>
    </div>
  );
}
