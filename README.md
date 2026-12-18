# Job & Client Contacts

Save job links together with the client's phone numbers and emails. Built with Next.js and SQLite.

- Add, edit, search and delete jobs (multiple phones/emails per job)
- Sidebar with all saved jobs and a daily view, with "Mark checked" to track what you've reviewed each day
- Live desktop notifications for everyone when a new job is added
- Satirical "job market spearfishing" cartoon background

## Run

Requires Node.js 22.13+ (uses the built-in `node:sqlite`).

```bash
npm install
npm run dev          # http://localhost:3000 (this computer only)

npm run build
npm start            # production, this computer only
npm run start:lan    # production, reachable by others on your network (no login!)
```

On Windows you can also double-click `scripts/start-server.cmd`: it runs the network server and writes output to `logs/server.log`. Always stop the server before `npm run build`.

Data is stored in `data/jobs.db` and the push keys in `data/vapid.json` (both git-ignored). Back them up by copying the `data` folder.

## Desktop notifications

New jobs trigger Web Push notifications (via a service worker) to every subscribed browser, even when the site's tab is closed, as long as the browser is running. Browsers only allow this on HTTPS or `localhost`, so on a plain-HTTP network address each user does a one-time setup in Chrome/Edge (`chrome://flags/#unsafely-treat-insecure-origin-as-secure` → add the site's address → Enabled → Relaunch). The page shows these steps with copy buttons. The server needs internet access to reach the browsers' push services.

Regenerate the background after editing `scripts/make-background.mjs`: `npm run background`.
