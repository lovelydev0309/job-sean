import "server-only";
import { EventEmitter } from "node:events";

// One in-process event bus shared by server actions and the SSE route.
// Kept on globalThis so every bundle/layer in the Next.js server sees the same instance.
export type NewJobEvent = {
  type: "job-created";
  id: number;
  jobTitle: string;
  company: string;
  clientName: string;
  jobLink: string;
  by: string | null; // browser tab id of the uploader, so it can skip its own notification
};

const g = globalThis as unknown as { __jobsBus?: EventEmitter };
export const bus = (g.__jobsBus ??= (() => {
  const e = new EventEmitter();
  e.setMaxListeners(0); // one listener per connected browser tab
  return e;
})());

export function publishNewJob(evt: NewJobEvent) {
  bus.emit("job", evt);
}
