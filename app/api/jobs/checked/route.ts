import { handle, setChecked, setCheckedMany } from "@/lib/jobs";

export const dynamic = "force-dynamic";

// POST /api/jobs/checked  { id, checked }  or  { ids: [...] }  -> mark checked / not checked
export function POST(req: Request) {
  return handle("POST /api/jobs/checked", async () => {
    const body = await req.json();
    if (Array.isArray(body?.ids)) {
      setCheckedMany(body.ids.map(Number).filter(Number.isInteger).slice(0, 5000), true);
    } else {
      const id = Number(body?.id);
      if (!Number.isInteger(id)) return Response.json({ ok: false, errors: ["Invalid job id"] }, { status: 400 });
      setChecked(id, Boolean(body?.checked));
    }
    return Response.json({ ok: true });
  });
}
