import { describe, it, expect } from "vitest";
import { parseId } from "./api-guard";
import { canRefresh } from "./token-refresh";

describe("parseId", () => {
  it("accepts positive integers", () => {
    expect(parseId("1")).toBe(1);
    expect(parseId("42")).toBe(42);
  });

  it("rejects values parseInt would have silently accepted", () => {
    // parseInt("12abc") is 12 — a junk segment used to address a real row.
    expect(parseId("12abc")).toBeNull();
    expect(parseId("abc")).toBeNull();
    expect(parseId("")).toBeNull();
  });

  it("rejects zero, negatives and fractions", () => {
    expect(parseId("0")).toBeNull();
    expect(parseId("-1")).toBeNull();
    expect(parseId("1.5")).toBeNull();
  });

  it("rejects values that would reach Postgres as NaN", () => {
    // NaN comparisons match nothing, turning a bad request into a confusing
    // 404 instead of a 400.
    expect(parseId("NaN")).toBeNull();
    expect(parseId("Infinity")).toBeNull();
  });
});

describe("canRefresh", () => {
  it("knows which platforms have a renewal path", () => {
    for (const p of ["twitter", "linkedin", "youtube", "threads", "facebook", "instagram"]) {
      expect(canRefresh(p), `${p} should be refreshable`).toBe(true);
    }
  });

  it("skips platforms whose tokens don't expire or are handled elsewhere", () => {
    // Mastodon tokens don't expire; Bluesky sessions and the Telegram bot
    // token are renewed by their own modules.
    for (const p of ["mastodon", "bluesky", "telegram"]) {
      expect(canRefresh(p), `${p} should not be refreshed here`).toBe(false);
    }
  });

  it("returns false for an unknown platform rather than throwing", () => {
    expect(canRefresh("myspace")).toBe(false);
  });
});
