import "server-only";
import { createJob, updateJob, deleteJob, setChecked, setCheckedMany, type JobInput } from "@/lib/db";
import { publishNewJob } from "@/lib/events";
import { pushToAll } from "@/lib/push";

export type SaveResult = { ok: true } | { ok: false; errors: string[] };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+()\d\s.\-]{5,25}$/;

function cleanList(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : [];
}

export function validate(raw: Partial<JobInput>): { job: JobInput; errors: string[] } {
  const job: JobInput = {
    jobTitle: String(raw?.jobTitle ?? "").trim().slice(0, 200),
    jobLink: String(raw?.jobLink ?? "").trim(),
    clientName: String(raw?.clientName ?? "").trim().slice(0, 200),
    company: String(raw?.company ?? "").trim().slice(0, 200),
    phones: cleanList(raw?.phones),
    emails: cleanList(raw?.emails),
    notes: String(raw?.notes ?? "").trim().slice(0, 5000),
  };
  const errors: string[] = [];

  if (!job.jobLink) errors.push("Job link is required.");
  else {
    try {
      const u = new URL(job.jobLink);
      if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
    } catch {
      errors.push("Job link must be a valid http(s) URL.");
    }
  }
  for (const p of job.phones) if (!PHONE_RE.test(p)) errors.push(`Invalid phone: ${p}`);
  for (const e of job.emails) if (!EMAIL_RE.test(e)) errors.push(`Invalid email: ${e}`);

  return { job, errors };
}

export function addJob(raw: Partial<JobInput>, tabId: string | null, senderEndpoint: string | null = null): SaveResult {
  const { job, errors } = validate(raw);
  if (errors.length) return { ok: false, errors };
  const id = createJob(job);

  // Desktop notification to every subscribed browser (works with the tab in the background or closed).
  const who = [job.clientName, job.company].filter(Boolean).join(" · ");
  void pushToAll(
    {
      title: "New job added",
      body: `${job.jobTitle || "Untitled job"}${who ? ` — ${who}` : ""}`,
      url: "/",
      tag: `job-${id}`,
    },
    senderEndpoint
  ).catch((err) => console.error(`[${new Date().toISOString()}] push failed:`, err));

  publishNewJob({
    type: "job-created",
    id,
    jobTitle: job.jobTitle,
    company: job.company,
    clientName: job.clientName,
    jobLink: job.jobLink,
    by: tabId ? String(tabId).slice(0, 64) : null,
  });
  return { ok: true };
}

export function editJob(id: number, raw: Partial<JobInput>): SaveResult {
  const { job, errors } = validate(raw);
  if (errors.length) return { ok: false, errors };
  if (!updateJob(id, job)) return { ok: false, errors: ["That job no longer exists."] };
  return { ok: true };
}

export { deleteJob, setChecked, setCheckedMany };

/** Wraps an API handler: logs unexpected errors and returns them as JSON. */
export async function handle(where: string, fn: () => Promise<Response> | Response): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[${new Date().toISOString()}] ${where} failed:`, err);
    return Response.json({ ok: false, errors: [`Server error: ${msg}`] }, { status: 500 });
  }
}

export function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new Error("Invalid job id");
  return id;
}
