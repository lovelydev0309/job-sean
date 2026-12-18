"use client";

import { useEffect } from "react";
import { isStaleBuildError, reloadForNewVersion } from "@/lib/staleBuild";

// Last-resort error screen (when even the layout fails). Inline styles: globals.css may not have loaded.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
    if (isStaleBuildError(error)) reloadForNewVersion();
  }, [error]);

  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, background: "#8fc9e6" }}>
        <div style={{ background: "#fff", padding: "1.5rem", borderRadius: 12, maxWidth: 520 }}>
          <h2 style={{ marginTop: 0 }}>⚠️ Something went wrong</h2>
          <p>Your saved jobs are safe. Reload the page to continue.</p>
          <pre style={{ whiteSpace: "pre-wrap", background: "#f3f4f6", padding: ".75rem", borderRadius: 8, fontSize: ".8rem" }}>
            {error.message || "Unknown error"}
            {error.digest ? `\n(ref: ${error.digest})` : ""}
          </pre>
          <button onClick={() => window.location.reload()} style={{ padding: ".55rem 1rem", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
