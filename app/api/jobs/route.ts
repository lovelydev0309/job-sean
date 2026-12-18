import { addJob, handle } from "@/lib/jobs";

export const dynamic = "force-dynamic";

// POST /api/jobs  { job, tabId, pushEndpoint }  -> create a job
export function POST(req: Request) {
  return handle("POST /api/jobs", async () => {
    const body = await req.json();
    const endpoint = typeof body?.pushEndpoint === "string" ? body.pushEndpoint : null;
    const res = addJob(body?.job ?? {}, body?.tabId ?? null, endpoint);
    return Response.json(res, { status: res.ok ? 201 : 400 });
  });
}
