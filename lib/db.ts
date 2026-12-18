import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

// The database is a single file inside the project folder: data/jobs.db
const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "jobs.db");

export type Job = {
  id: number;
  jobTitle: string;
  jobLink: string;
  clientName: string;
  company: string;
  phones: string[];
  emails: string[];
  notes: string;
  checked: boolean;
  checkedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type JobInput = Omit<Job, "id" | "checked" | "checkedAt" | "createdAt" | "updatedAt">;

function open(): DatabaseSync {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS jobs (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      job_title   TEXT NOT NULL DEFAULT '',
      job_link    TEXT NOT NULL,
      client_name TEXT NOT NULL DEFAULT '',
      company     TEXT NOT NULL DEFAULT '',
      phones      TEXT NOT NULL DEFAULT '[]',  -- JSON array
      emails      TEXT NOT NULL DEFAULT '[]',  -- JSON array
      notes       TEXT NOT NULL DEFAULT '',
      created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `);

  // Add the "checked" columns to databases created before they existed.
  const cols = (db.prepare("PRAGMA table_info(jobs)").all() as Row[]).map((c) => String(c.name));
  if (!cols.includes("checked")) db.exec("ALTER TABLE jobs ADD COLUMN checked INTEGER NOT NULL DEFAULT 0");
  if (!cols.includes("checked_at")) db.exec("ALTER TABLE jobs ADD COLUMN checked_at TEXT");
  return db;
}

// Reuse one connection across hot reloads in dev.
const g = globalThis as unknown as { __jobsDb?: DatabaseSync };
export const db = (g.__jobsDb ??= open());

type Row = Record<string, unknown>;

function toJob(r: Row): Job {
  return {
    id: Number(r.id),
    jobTitle: String(r.job_title),
    jobLink: String(r.job_link),
    clientName: String(r.client_name),
    company: String(r.company),
    phones: JSON.parse(String(r.phones)),
    emails: JSON.parse(String(r.emails)),
    notes: String(r.notes),
    checked: Number(r.checked) === 1,
    checkedAt: r.checked_at == null ? null : String(r.checked_at),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function listJobs(): Job[] {
  return (db.prepare("SELECT * FROM jobs ORDER BY created_at DESC, id DESC").all() as Row[]).map(toJob);
}

export function createJob(j: JobInput): number {
  const res = db
    .prepare(
      `INSERT INTO jobs (job_title, job_link, client_name, company, phones, emails, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(j.jobTitle, j.jobLink, j.clientName, j.company, JSON.stringify(j.phones), JSON.stringify(j.emails), j.notes);
  return Number(res.lastInsertRowid);
}

export function updateJob(id: number, j: JobInput): boolean {
  const res = db
    .prepare(
      `UPDATE jobs SET job_title = ?, job_link = ?, client_name = ?, company = ?,
         phones = ?, emails = ?, notes = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`
    )
    .run(j.jobTitle, j.jobLink, j.clientName, j.company, JSON.stringify(j.phones), JSON.stringify(j.emails), j.notes, id);
  return Number(res.changes) > 0;
}

export function setChecked(id: number, checked: boolean): void {
  db.prepare(
    `UPDATE jobs SET checked = ?, checked_at = CASE WHEN ? = 1 THEN strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ELSE NULL END
     WHERE id = ?`
  ).run(checked ? 1 : 0, checked ? 1 : 0, id);
}

export function setCheckedMany(ids: number[], checked: boolean): void {
  for (const id of ids) setChecked(id, checked);
}

export function deleteJob(id: number): void {
  db.prepare("DELETE FROM jobs WHERE id = ?").run(id);
}
