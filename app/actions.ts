"use server";

import { revalidatePath } from "next/cache";
import { createJob, updateJob, deleteJob, setChecked, setCheckedMany, type JobInput } from "@/lib/db";
import { publishNewJob } from "@/lib/events";

export type ActionResult = { ok: true } | { ok: false; errors: string[] };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+()\d\s.\-]{5,25}$/;

function cleanList(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : [];
}

function validate(raw: Partial<JobInput>): { job: JobInput; errors: string[] } {
  const job: JobInput = {
    jobTitle: String(raw.jobTitle ?? "").trim().slice(0, 200),
    jobLink: String(raw.jobLink ?? "").trim(),
    clientName: String(raw.clientName ?? "").trim().slice(0, 200),
    company: String(raw.company ?? "").trim().slice(0, 200),
    phones: cleanList(raw.phones),
    emails: cleanList(raw.emails),
    notes: String(raw.notes ?? "").trim().slice(0, 5000),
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

export async function saveJob(id: number | null, raw: Partial<JobInput>, tabId: string | null = null): Promise<ActionResult> {
  const { job, errors } = validate(raw);
  if (errors.length) return { ok: false, errors };

  if (id == null) {
    const newId = createJob(job);
    publishNewJob({
      type: "job-created",
      id: newId,
      jobTitle: job.jobTitle,
      company: job.company,
      clientName: job.clientName,
      jobLink: job.jobLink,
      by: tabId ? String(tabId).slice(0, 64) : null,
    });
  } else if (!updateJob(id, job)) return { ok: false, errors: ["That job no longer exists."] };

  revalidatePath("/");
  return { ok: true };
}

export async function toggleChecked(id: number, checked: boolean): Promise<void> {
  setChecked(Number(id), Boolean(checked));
  revalidatePath("/");
}

export async function markAllChecked(ids: number[]): Promise<void> {
  if (!Array.isArray(ids)) return;
  setCheckedMany(ids.map(Number).filter(Number.isInteger).slice(0, 5000), true);
  revalidatePath("/");
}

export async function removeJob(id: number): Promise<void> {
  deleteJob(id);
  revalidatePath("/");
}
