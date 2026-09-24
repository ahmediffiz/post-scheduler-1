"use client";

import { createContext, useContext, type ReactNode } from "react";
import { FREE_COPY, type BillingCopy } from "@/lib/billing-copy";

const BillingCopyContext = createContext<BillingCopy>(FREE_COPY);

/** Mounted once in the root layout; the server decides which variant to pass. */
export function BillingCopyProvider({ copy, children }: { copy: BillingCopy; children: ReactNode }) {
  return <BillingCopyContext.Provider value={copy}>{children}</BillingCopyContext.Provider>;
}

export function useBillingCopy(): BillingCopy {
  return useContext(BillingCopyContext);
}
