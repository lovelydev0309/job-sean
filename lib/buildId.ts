import "server-only";
import fs from "node:fs";
import path from "node:path";

// The id of the build this server is running (changes on every `npm run build`).
let id = "dev";
try {
  id = fs.readFileSync(path.join(process.cwd(), ".next", "BUILD_ID"), "utf8").trim();
} catch {}

export const BUILD_ID = id;
