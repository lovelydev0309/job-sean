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

Data is stored in `data/jobs.db` (git-ignored). Back it up by copying the `data` folder.

Desktop notifications need `localhost` or HTTPS; over plain HTTP on a network, users still get in-page alerts.

Regenerate the background after editing `scripts/make-background.mjs`: `npm run background`.
