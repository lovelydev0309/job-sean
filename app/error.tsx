"use client";

import { useEffect } from "react";
import { isStaleBuildError, reloadForNewVersion } from "@/lib/staleBuild";

// Shown instead of Next.js's blank "This page couldn't load" screen.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = isStaleBuildError(error);

  useEffect(() => {
    console.error(error);
    if (stale) reloadForNewVersion();
  }, [error, stale]);

  return (
    <div className="error-screen">
      <div className="card">
        <h2>⚠️ Something went wrong</h2>
        {stale ? (
          <p>The site was updated while this page was open. Reload to get the latest version.</p>
        ) : (
          <p>Your saved jobs are safe. Reload the page to continue.</p>
        )}
        <pre className="error-detail">
          {error.message || "Unknown error"}
          {error.digest ? `\n(ref: ${error.digest})` : ""}
        </pre>
        <div className="actions">
          <button onClick={() => window.location.reload()}>Reload</button>
          <button className="secondary" onClick={() => reset()}>
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
