export const dynamic = "force-dynamic";

// GET /api/client-log?...  Browsers report failed requests here (a plain GET, so it
// still gets through when something on the visitor's computer blocks POSTs).
// The report is written to the server log (logs\server.log).
export function GET(req: Request) {
  const url = new URL(req.url);
  const fields: Record<string, string> = {};
  for (const [k, v] of url.searchParams) fields[k] = v.slice(0, 500);
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  console.error(`[${new Date().toISOString()}] CLIENT REPORT from ${ip}:`, JSON.stringify(fields));
  return new Response(null, { status: 204 });
}
