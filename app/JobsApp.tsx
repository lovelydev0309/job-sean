"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Job } from "@/lib/db";
import { api } from "@/lib/api";
import NotifyBar from "./NotifyBar";
import { useNewJobNotifications } from "./useNewJobNotifications";
import { isStaleBuildError, reloadForNewVersion } from "@/lib/staleBuild";

type FormState = {
  jobLink: string;
  jobTitle: string;
  clientName: string;
  company: string;
  notes: string;
  phones: string[];
  emails: string[];
};

const EMPTY: FormState = {
  jobLink: "",
  jobTitle: "",
  clientName: "",
  company: "",
  notes: "",
  phones: [""],
  emails: [""],
};

// ---------- dates (grouped by the viewer's local day) ----------
function dayKey(d: Date | string) {
  const x = typeof d === "string" ? new Date(d) : d;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

function dayLabel(key: string) {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (key === dayKey(today)) return "Today";
  if (key === dayKey(yesterday)) return "Yesterday";
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(y !== today.getFullYear() ? { year: "numeric" } : {}),
  });
}

type View = { kind: "add" } | { kind: "all" } | { kind: "day"; key: string };

export default function JobsApp({ jobs, buildId }: { jobs: Job[]; buildId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [form, setForm] = useState<FormState>(EMPTY);
  const formRef = useRef<FormState>(EMPTY);
  useEffect(() => {
    formRef.current = form;
  });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [onlyUnchecked, setOnlyUnchecked] = useState(false);
  const [pending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);

  // Run a change (save/check/delete) without letting a failure crash the page; refresh the list after.
  function run(task: () => Promise<void>) {
    setActionError(null);
    startTransition(async () => {
      try {
        await task();
        router.refresh();
      } catch (err) {
        console.error(err);
        if (isStaleBuildError(err) && reloadForNewVersion()) return;
        const detail = err instanceof Error ? err.message : String(err);
        setActionError(
          /fetch|network|load failed/i.test(detail)
            ? `Your browser couldn't send this to the server (${detail}). Your form is kept. If the server is running, something on this computer (a browser extension, antivirus web protection or VPN) may be blocking it — try another browser or a private/incognito window.`
            : `Something went wrong: ${detail}`
        );
      }
    });
  }
  const topRef = useRef<HTMLDivElement>(null);
  const { tabId, permission, canNotify, enable, toasts, dismiss, online, newVersion, pushEndpoint, pushError, connectPush } = useNewJobNotifications(
    () => router.refresh(),
    buildId,
    () => formRef.current !== EMPTY // someone is typing in the form
  );

  // ---------- current view from the URL ----------
  const todayKey = mounted ? dayKey(new Date()) : "";
  const view: View =
    params.get("view") === "add"
      ? { kind: "add" }
      : params.get("view") === "all"
        ? { kind: "all" }
        : { kind: "day", key: params.get("day") || todayKey };

  function go(next: View) {
    const qs = next.kind === "add" ? "?view=add" : next.kind === "all" ? "?view=all" : next.key === todayKey ? "/" : `?day=${next.key}`;
    router.push(qs.startsWith("?") ? `/${qs}` : qs, { scroll: false });
    setQuery("");
    topRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  // ---------- sidebar data: one entry per day ----------
  const days = useMemo(() => {
    if (!mounted) return [];
    const map = new Map<string, { total: number; unchecked: number }>();
    map.set(todayKey, { total: 0, unchecked: 0 });
    for (const j of jobs) {
      const k = dayKey(j.createdAt);
      const e = map.get(k) ?? { total: 0, unchecked: 0 };
      e.total++;
      if (!j.checked) e.unchecked++;
      map.set(k, e);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [jobs, mounted, todayKey]);

  const totalUnchecked = jobs.filter((j) => !j.checked).length;

  // ---------- list for the current view ----------
  const inView = useMemo(() => {
    if (view.kind === "add") return [];
    let list = view.kind === "day" ? jobs.filter((j) => dayKey(j.createdAt) === view.key) : jobs;
    if (onlyUnchecked) list = list.filter((j) => !j.checked);
    const q = query.trim().toLowerCase();
    if (q)
      list = list.filter((j) =>
        [j.jobTitle, j.jobLink, j.clientName, j.company, j.notes, ...j.phones, ...j.emails].join(" ").toLowerCase().includes(q)
      );
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs, view.kind, view.kind === "day" ? view.key : "", query, onlyUnchecked]);

  // ---------- form ----------
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setListItem = (key: "phones" | "emails", i: number, value: string) =>
    set(key, form[key].map((v, idx) => (idx === i ? value : v)));
  const removeListItem = (key: "phones" | "emails", i: number) => {
    const next = form[key].filter((_, idx) => idx !== i);
    set(key, next.length ? next : [""]);
  };

  function reset() {
    setForm(EMPTY);
    setEditingId(null);
    setErrors([]);
  }

  function startEdit(job: Job) {
    setForm({
      jobLink: job.jobLink,
      jobTitle: job.jobTitle,
      clientName: job.clientName,
      company: job.company,
      notes: job.notes,
      phones: job.phones.length ? job.phones : [""],
      emails: job.emails.length ? job.emails : [""],
    });
    setEditingId(job.id);
    setErrors([]);
    go({ kind: "add" });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const wasEditing = editingId != null;
    run(async () => {
      const res = wasEditing ? await api("PUT", `/api/jobs/${editingId}`, { job: form }) : await api("POST", "/api/jobs", { job: form, tabId, pushEndpoint });
      if (!res.ok) return setErrors(res.errors ?? ["Couldn't save."]);
      reset();
      go(wasEditing ? { kind: "all" } : { kind: "day", key: dayKey(new Date()) });
    });
  }

  function onDelete(job: Job) {
    if (!confirm(`Delete "${job.jobTitle || job.jobLink}"?`)) return;
    run(async () => {
      await api("DELETE", `/api/jobs/${job.id}`);
      if (editingId === job.id) reset();
    });
  }

  if (!mounted) return <div className="shell" />;

  const viewTitle = view.kind === "add" ? (editingId ? "Edit job" : "Add a job") : view.kind === "all" ? "All saved jobs" : dayLabel(view.key);
  const uncheckedInView = inView.filter((j) => !j.checked);

  return (
    <div className="shell">
      {/* ================= sidebar ================= */}
      <aside className="sidebar">
        <div className="brand">
          <h1>Job &amp; Client Contacts</h1>
          <p className="sub">Job links + client phones &amp; emails</p>
        </div>

        <nav>
          <button className={`nav-item ${view.kind === "add" ? "active" : ""}`} onClick={() => go({ kind: "add" })}>
            <span>➕ {editingId ? "Editing job" : "Add job"}</span>
          </button>
          <button className={`nav-item ${view.kind === "all" ? "active" : ""}`} onClick={() => go({ kind: "all" })}>
            <span>📋 All saved jobs</span>
            <span className="nav-count">{jobs.length}</span>
          </button>
        </nav>

        <div className="nav-section">
          <span>📅 Daily</span>
          {totalUnchecked > 0 && <span className="badge" title="Not checked yet">{totalUnchecked} new</span>}
        </div>
        <nav className="days">
          {days.map(([key, d]) => (
            <button
              key={key}
              className={`nav-item ${view.kind === "day" && view.key === key ? "active" : ""}`}
              onClick={() => go({ kind: "day", key })}
            >
              <span>{dayLabel(key)}</span>
              <span className="nav-meta">
                {d.unchecked > 0 && <span className="badge">{d.unchecked}</span>}
                <span className="nav-count">{d.total}</span>
              </span>
            </button>
          ))}
        </nav>
      </aside>

      {/* ================= content ================= */}
      <div className="content" ref={topRef}>
        <NotifyBar
          canNotify={canNotify}
          permission={permission}
          pushOn={!!pushEndpoint}
          pushError={pushError}
          onEnable={enable}
          onRetry={connectPush}
        />

        {newVersion && (
          <div className="action-error" role="status">
            <span>✨ The site was updated. Finish and save this job, then reload to get the new version.</span>
            <button type="button" onClick={() => window.location.reload()}>
              Reload
            </button>
          </div>
        )}

        {!online && (
          <div className="action-error" role="status">
            <span>🔌 Lost connection to the server — reconnecting… Saving won&apos;t work until it&apos;s back.</span>
          </div>
        )}

        {actionError && (
          <div className="action-error" role="alert">
            <span>⚠️ {actionError}</span>
            <button type="button" onClick={() => window.location.reload()}>
              Reload
            </button>
          </div>
        )}

        {view.kind === "add" ? (
          <section className="card">
            <h2>{viewTitle}</h2>
            <form onSubmit={onSubmit} noValidate>
              <div className="grid">
                <label>
                  Job link *
                  <input type="url" placeholder="https://..." value={form.jobLink} onChange={(e) => set("jobLink", e.target.value)} />
                </label>
                <label>
                  Job title
                  <input placeholder="e.g. Frontend Developer" value={form.jobTitle} onChange={(e) => set("jobTitle", e.target.value)} />
                </label>
                <label>
                  Client name
                  <input placeholder="e.g. Jane Smith" value={form.clientName} onChange={(e) => set("clientName", e.target.value)} />
                </label>
                <label>
                  Company
                  <input placeholder="e.g. Acme Inc." value={form.company} onChange={(e) => set("company", e.target.value)} />
                </label>
              </div>

              {(["phones", "emails"] as const).map((key) => (
                <fieldset key={key}>
                  <legend>{key === "phones" ? "Phone numbers" : "Emails"}</legend>
                  <div className="multi">
                    {form[key].map((value, i) => (
                      <div className="multi-row" key={i}>
                        <input
                          type={key === "phones" ? "tel" : "email"}
                          placeholder={key === "phones" ? "+1 555 123 4567" : "name@example.com"}
                          value={value}
                          onChange={(e) => setListItem(key, i, e.target.value)}
                        />
                        <button type="button" className="icon" title="Remove" onClick={() => removeListItem(key, i)}>
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                  <button type="button" className="link" onClick={() => set(key, [...form[key], ""])}>
                    + Add {key === "phones" ? "phone" : "email"}
                  </button>
                </fieldset>
              ))}

              <label>
                Notes
                <textarea rows={3} placeholder="Anything else worth remembering" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
              </label>

              {errors.length > 0 && (
                <ul className="errors">
                  {errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              )}

              <div className="actions">
                <button type="submit" disabled={pending}>
                  {pending ? "Saving…" : editingId ? "Update" : "Save"}
                </button>
                {editingId && (
                  <button type="button" className="secondary" onClick={reset}>
                    Cancel edit
                  </button>
                )}
              </div>
            </form>
          </section>
        ) : (
          <section className="card">
            <div className="list-head">
              <h2>
                {viewTitle} <span className="count">({inView.length})</span>
              </h2>
              <div className="list-tools">
                <label className="inline">
                  <input type="checkbox" checked={onlyUnchecked} onChange={(e) => setOnlyUnchecked(e.target.checked)} />
                  Only not checked
                </label>
                {uncheckedInView.length > 0 && (
                  <button
                    type="button"
                    className="secondary small"
                    disabled={pending}
                    onClick={() => run(async () => void (await api("POST", "/api/jobs/checked", { ids: uncheckedInView.map((j) => j.id) })))}
                  >
                    ✓ Mark all checked
                  </button>
                )}
              </div>
            </div>
            <input type="search" className="search" placeholder="Search title, client, company, phone, email…" value={query} onChange={(e) => setQuery(e.target.value)} />

            {inView.length === 0 && (
              <div className="empty">
                <p>{query || onlyUnchecked ? "No matches." : view.kind === "day" ? `No jobs added ${view.key === todayKey ? "today" : "on this day"} yet.` : "No jobs saved yet."}</p>
                <button type="button" onClick={() => go({ kind: "add" })}>
                  ➕ Add a job
                </button>
              </div>
            )}

            {inView.map((job) => {
              const who = [job.clientName, job.company].filter(Boolean).join(" · ");
              return (
                <article className={`entry ${job.checked ? "is-checked" : "is-new"}`} key={job.id}>
                  <div className="entry-top">
                    <div>
                      <h3>
                        {!job.checked && <span className="new-dot" title="Not checked yet" />}
                        {job.jobTitle || "Untitled job"}
                      </h3>
                      <a className="job" href={job.jobLink} target="_blank" rel="noopener noreferrer">
                        {job.jobLink}
                      </a>
                      {who && <div className="meta">{who}</div>}
                    </div>
                    <div className="entry-actions">
                      <button
                        className={job.checked ? "checked-btn on" : "checked-btn"}
                        disabled={pending}
                        onClick={() => run(async () => void (await api("POST", "/api/jobs/checked", { id: job.id, checked: !job.checked })))}
                        title={job.checked ? "Mark as not checked" : "Mark as checked"}
                      >
                        {job.checked ? "✓ Checked" : "Mark checked"}
                      </button>
                      <button className="secondary" onClick={() => startEdit(job)}>
                        Edit
                      </button>
                      <button className="danger" onClick={() => onDelete(job)} disabled={pending}>
                        Delete
                      </button>
                    </div>
                  </div>

                  {(job.phones.length > 0 || job.emails.length > 0) && (
                    <div className="contacts">
                      {job.phones.map((p) => (
                        <a key={p} className="chip phone" href={`tel:${p.replace(/[^\d+]/g, "")}`}>
                          📞 {p}
                        </a>
                      ))}
                      {job.emails.map((m) => (
                        <a key={m} className="chip" href={`mailto:${m}`}>
                          ✉️ {m}
                        </a>
                      ))}
                    </div>
                  )}

                  {job.notes && <p className="notes">{job.notes}</p>}
                  <div className="meta">
                    Added {view.kind === "all" ? new Date(job.createdAt).toLocaleString() : new Date(job.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                    {job.checked && job.checkedAt && ` · checked ${new Date(job.checkedAt).toLocaleString()}`}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div className="toast" key={t.key}>
            <strong>New job added</strong>
            <span>{t.text}</span>
            <button type="button" className="icon" title="Dismiss" onClick={() => dismiss(t.key)}>
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
