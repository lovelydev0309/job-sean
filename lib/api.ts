// Browser-side helpers for calling the jobs API.

export type ApiResult = { ok: boolean; errors?: string[] };

/** Send a short diagnostic report to the server log using a plain GET. */
export function reportToServer(fields: Record<string, string | number | boolean>) {
  try {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries({ ...fields, ua: navigator.userAgent, page: location.href, online: navigator.onLine }).map(([k, v]) => [k, String(v)]))
    );
    const img = new Image();
    img.src = `/api/client-log?${qs}`;
  } catch {}
}

/** JSON request to our API. Network failures are reported to the server log, then re-thrown. */
export async function api(method: "POST" | "PUT" | "DELETE", url: string, body?: unknown): Promise<ApiResult> {
  const started = performance.now();
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch (err) {
    const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    reportToServer({ what: `${method} ${url}`, error: msg, ms: Math.round(performance.now() - started) });
    throw err;
  }
  const data = (await res.json().catch(() => ({}))) as ApiResult & { error?: string };
  if (!res.ok && !data.errors) throw new Error(data.error || `Server answered ${res.status}`);
  return data;
}
