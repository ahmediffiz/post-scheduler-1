import { Suspense } from "react";
import ComposeClient from "@/components/dashboard/ComposeClient";

export const dynamic = "force-dynamic";

export default function ComposePage() {
  return (
    <Suspense fallback={null}>
      <ComposeClient />
    </Suspense>
  );
}
