import { editJob, deleteJob, handle, parseId } from "@/lib/jobs";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

// PUT /api/jobs/:id  { job }  -> update a job
export function PUT(req: Request, { params }: Ctx) {
  return handle("PUT /api/jobs/:id", async () => {
    const id = parseId((await params).id);
    const body = await req.json();
    const res = editJob(id, body?.job ?? {});
    return Response.json(res, { status: res.ok ? 200 : 400 });
  });
}

// DELETE /api/jobs/:id  -> delete a job
export function DELETE(_req: Request, { params }: Ctx) {
  return handle("DELETE /api/jobs/:id", async () => {
    deleteJob(parseId((await params).id));
    return Response.json({ ok: true });
  });
}
