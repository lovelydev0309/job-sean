import { bus, type NewJobEvent } from "@/lib/events";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Server-Sent Events stream: every open browser tab listens here for new jobs.
export async function GET(req: Request) {
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const onJob = (evt: NewJobEvent) => send(`event: job\ndata: ${JSON.stringify(evt)}\n\n`);
      const heartbeat = setInterval(() => send(`: ping\n\n`), 25_000);

      cleanup = () => {
        clearInterval(heartbeat);
        bus.off("job", onJob);
        try {
          controller.close();
        } catch {}
      };

      bus.on("job", onJob);
      send(`retry: 3000\n\n`);
      req.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
