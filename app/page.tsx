import { Suspense } from "react";
import { listJobs } from "@/lib/db";
import { BUILD_ID } from "@/lib/buildId";
import JobsApp from "./JobsApp";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <Suspense>
      <JobsApp jobs={listJobs()} buildId={BUILD_ID} />
    </Suspense>
  );
}
