import "server-only";
import fs from "node:fs";
import path from "node:path";
import * as webpush from "web-push";
import { db } from "@/lib/db";

// ---------- VAPID keys (identify this server to browser push services) ----------
// Created once and kept in data/vapid.json (git-ignored, like the database).
const KEY_FILE = path.join(process.cwd(), "data", "vapid.json");

function loadKeys(): { publicKey: string; privateKey: string } {
  try {
    return JSON.parse(fs.readFileSync(KEY_FILE, "utf8"));
  } catch {
    const keys = webpush.generateVAPIDKeys();
    fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
    fs.writeFileSync(KEY_FILE, JSON.stringify(keys, null, 2));
    return keys;
  }
}

const g = globalThis as unknown as { __vapid?: { publicKey: string; privateKey: string } };

/** Loaded on first use (not at build time). */
function vapid() {
  if (!g.__vapid) {
    g.__vapid = loadKeys();
    webpush.setVapidDetails("mailto:admin@job-contacts.local", g.__vapid.publicKey, g.__vapid.privateKey);
  }
  return g.__vapid;
}

export function vapidPublicKey(): string {
  return vapid().publicKey;
}

// ---------- subscriptions ----------
db.exec(`
  CREATE TABLE IF NOT EXISTS push_subscriptions (
    endpoint   TEXT PRIMARY KEY,
    p256dh     TEXT NOT NULL,
    auth       TEXT NOT NULL,
    user_agent TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
`);

export type BrowserSubscription = { endpoint: string; keys: { p256dh: string; auth: string } };

export function isValidSubscription(s: unknown): s is BrowserSubscription {
  const x = s as BrowserSubscription;
  return (
    !!x &&
    typeof x.endpoint === "string" &&
    /^https:\/\//.test(x.endpoint) &&
    x.endpoint.length < 1000 &&
    typeof x.keys?.p256dh === "string" &&
    typeof x.keys?.auth === "string"
  );
}

export function saveSubscription(s: BrowserSubscription, userAgent: string) {
  db.prepare(
    `INSERT INTO push_subscriptions (endpoint, p256dh, auth, user_agent) VALUES (?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent`
  ).run(s.endpoint, s.keys.p256dh, s.keys.auth, userAgent.slice(0, 300));
}

export function removeSubscription(endpoint: string) {
  db.prepare("DELETE FROM push_subscriptions WHERE endpoint = ?").run(endpoint);
}

export function countSubscriptions(): number {
  return Number((db.prepare("SELECT COUNT(*) AS n FROM push_subscriptions").get() as { n: number }).n);
}

/** Send a notification to every subscribed browser except `skipEndpoint` (the sender's own). */
export async function pushToAll(payload: { title: string; body: string; url: string; tag: string }, skipEndpoint?: string | null) {
  vapid();
  const subs = db.prepare("SELECT endpoint, p256dh, auth FROM push_subscriptions").all() as {
    endpoint: string;
    p256dh: string;
    auth: string;
  }[];
  const body = JSON.stringify(payload);
  await Promise.all(
    subs
      .filter((s) => s.endpoint !== skipEndpoint)
      .map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 60 * 60 * 24, urgency: "high" });
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) removeSubscription(s.endpoint); // browser unsubscribed
          else console.error(`[${new Date().toISOString()}] push to ${new URL(s.endpoint).host} failed:`, status ?? err);
        }
      })
  );
}
