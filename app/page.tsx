import { Suspense } from "react";
import { listJobs } from "@/lib/db";
import JobsApp from "./JobsApp";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <Suspense>
      <JobsApp jobs={listJobs()} />
    </Suspense>
  );
}
