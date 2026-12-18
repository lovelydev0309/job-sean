// Browser side of desktop push notifications.

export function pushSupported(): boolean {
  return typeof window !== "undefined" && window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  return navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(() => navigator.serviceWorker.ready);
}

/** Subscribe this browser (permission must already be granted) and tell the server. Returns the endpoint. */
export async function subscribeToPush(): Promise<string | null> {
  if (!pushSupported() || Notification.permission !== "granted") return null;
  const reg = await registration();
  const { publicKey } = await fetch("/api/push", { cache: "no-store" }).then((r) => r.json());
  let sub = await reg.pushManager.getSubscription();

  // If the server's key changed (e.g. data folder reset), re-subscribe with the new one.
  const current = sub?.options.applicationServerKey;
  if (sub && current) {
    const want = urlBase64ToUint8Array(publicKey);
    const have = new Uint8Array(current);
    if (have.length !== want.length || have.some((b, i) => b !== want[i])) {
      await sub.unsubscribe();
      sub = null;
    }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });

  await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription: sub.toJSON() }),
  });
  return sub.endpoint;
}
