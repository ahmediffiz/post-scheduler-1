"use client";

/**
 * Browser-side Paddle.js loader + overlay checkout.
 * Only called after /api/billing/checkout has returned a transaction id, so
 * it never loads Paddle.js in free mode.
 */

interface PaddleGlobal {
  Environment: { set: (env: "sandbox" | "production") => void };
  Initialize: (opts: { token: string; eventCallback?: (e: { name?: string }) => void }) => void;
  Checkout: { open: (opts: { transactionId: string }) => void };
}

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

const PADDLE_JS_URL = "https://cdn.paddle.com/paddle/v2/paddle.js";

let scriptPromise: Promise<PaddleGlobal> | null = null;

function loadPaddleJs(): Promise<PaddleGlobal> {
  if (window.Paddle) return Promise.resolve(window.Paddle);
  if (!scriptPromise) {
    scriptPromise = new Promise<PaddleGlobal>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = PADDLE_JS_URL;
      s.async = true;
      s.onload = () => (window.Paddle ? resolve(window.Paddle) : reject(new Error("Paddle.js failed to load")));
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error("Could not load Paddle.js"));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export async function openPaddleCheckout(opts: {
  transactionId: string;
  clientToken: string;
  environment: "sandbox" | "production";
  onCompleted: () => void;
}) {
  const paddle = await loadPaddleJs();
  if (opts.environment === "sandbox") paddle.Environment.set("sandbox");
  paddle.Initialize({
    token: opts.clientToken,
    eventCallback: (e) => {
      if (e.name === "checkout.completed") opts.onCompleted();
    },
  });
  paddle.Checkout.open({ transactionId: opts.transactionId });
}
