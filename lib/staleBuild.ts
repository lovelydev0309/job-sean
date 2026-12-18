// Detects errors caused by a page that was loaded before the server was
// rebuilt/restarted (old JavaScript talking to a new server).
export function isStaleBuildError(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message ?? err ?? "");
  return /Server Action .* was not found|Failed to find Server Action|ChunkLoadError|Loading chunk .* failed|Failed to fetch dynamically imported module|Failed to load chunk/i.test(
    msg
  );
}

/** Reload once to pick up the new version (guarded so it can't loop). */
export function reloadForNewVersion(): boolean {
  const key = "jobs-reloaded-for-new-version";
  const last = Number(sessionStorage.getItem(key) || 0);
  if (Date.now() - last < 30_000) return false;
  sessionStorage.setItem(key, String(Date.now()));
  window.location.reload();
  return true;
}
