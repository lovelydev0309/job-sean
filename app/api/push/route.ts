import { handle } from "@/lib/jobs";
import { vapidPublicKey, isValidSubscription, saveSubscription, removeSubscription } from "@/lib/push";

export const dynamic = "force-dynamic";

// GET /api/push  -> the public key browsers need to subscribe
export function GET() {
  return Response.json({ publicKey: vapidPublicKey() });
}

// POST /api/push  { subscription }  -> start sending this browser desktop notifications
export function POST(req: Request) {
  return handle("POST /api/push", async () => {
    const { subscription } = await req.json();
    if (!isValidSubscription(subscription)) return Response.json({ ok: false, errors: ["Invalid subscription"] }, { status: 400 });
    saveSubscription(subscription, req.headers.get("user-agent") ?? "");
    return Response.json({ ok: true });
  });
}

// DELETE /api/push  { endpoint }  -> stop sending to this browser
export function DELETE(req: Request) {
  return handle("DELETE /api/push", async () => {
    const { endpoint } = await req.json();
    if (typeof endpoint === "string") removeSubscription(endpoint);
    return Response.json({ ok: true });
  });
}
