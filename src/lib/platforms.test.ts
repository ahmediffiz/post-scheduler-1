import { describe, it, expect } from "vitest";
import {
  ACTIVE_PLATFORMS,
  PLATFORM_LIMITS,
  getPlatformRetiredReason,
  getStrictestCharLimit,
  isPlatformRetired,
} from "./platforms";
import { getMediaBlocker, getMediaBlockers } from "./media-limits";

describe("retired platforms", () => {
  it("marks Reddit and Medium retired", () => {
    expect(isPlatformRetired("reddit")).toBe(true);
    expect(isPlatformRetired("medium")).toBe(true);
    expect(getPlatformRetiredReason("reddit")).toMatch(/API/i);
  });

  it("keeps the working platforms active", () => {
    for (const p of ["twitter", "instagram", "linkedin", "facebook", "threads", "bluesky"]) {
      expect(isPlatformRetired(p), `${p} should be active`).toBe(false);
    }
  });

  it("excludes retired platforms from ACTIVE_PLATFORMS", () => {
    expect(ACTIVE_PLATFORMS).not.toContain("reddit");
    expect(ACTIVE_PLATFORMS).not.toContain("medium");
    // The marketing copy promises 12; keep the two in step.
    expect(ACTIVE_PLATFORMS).toHaveLength(12);
  });

  it("does not advertise a retired platform as having an integration", () => {
    for (const [name, limits] of Object.entries(PLATFORM_LIMITS)) {
      if (limits.retiredReason) {
        expect(limits.hasIntegration, `${name} must not claim an integration`).toBe(false);
      }
    }
  });
});

describe("getMediaBlocker", () => {
  it("blocks YouTube when only an image is attached", () => {
    // The exact failure from the publish report: YouTube was selectable with
    // an image and failed inside the API call.
    const blocker = getMediaBlocker(["/uploads/logo.png"], "youtube");
    expect(blocker).toMatch(/requires a video/i);
  });

  it("allows YouTube once a video is attached", () => {
    expect(getMediaBlocker(["/uploads/clip.mp4"], "youtube")).toBeNull();
  });

  it("recognises videos regardless of query string", () => {
    expect(getMediaBlocker(["/uploads/clip.mov?token=abc"], "youtube")).toBeNull();
  });

  it("blocks video on a platform that doesn't support it", () => {
    expect(getMediaBlocker(["/uploads/clip.mp4"], "medium")).toMatch(/doesn't support video/i);
  });

  it("blocks more images than the platform allows", () => {
    const five = ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg"];
    expect(getMediaBlocker(five, "twitter")).toMatch(/at most 4 images/i);
  });

  it("allows a post with no media at all", () => {
    expect(getMediaBlocker([], "twitter")).toBeNull();
    expect(getMediaBlocker([], "linkedin")).toBeNull();
  });

  it("blocks a video-only platform when nothing is attached", () => {
    // YouTube cannot take a text-only post, so selecting it with no media is
    // just as certain to fail as selecting it with an image.
    expect(getMediaBlocker([], "youtube")).toMatch(/requires a video/i);
  });
});

describe("getMediaBlockers (composer side)", () => {
  it("reports one blocker per offending platform", () => {
    const media = [{ mimeType: "image/png", fileName: "logo.png", sizeBytes: 1000 }];
    const blockers = getMediaBlockers(media, ["twitter", "youtube", "linkedin"]);

    expect(blockers).toHaveLength(1);
    expect(blockers[0]).toMatch(/YouTube/);
  });

  it("is empty when every selected platform accepts the media", () => {
    const media = [{ mimeType: "image/png", fileName: "logo.png", sizeBytes: 1000 }];
    expect(getMediaBlockers(media, ["twitter", "linkedin", "facebook"])).toEqual([]);
  });
});

describe("getStrictestCharLimit", () => {
  it("takes the tightest limit across selected platforms", () => {
    // Bluesky (300) is tighter than X (280)? No — X is 280, Bluesky 300.
    expect(getStrictestCharLimit(["twitter", "linkedin"])).toBe(280);
    expect(getStrictestCharLimit(["bluesky", "linkedin"])).toBe(300);
  });

  it("falls back to a default with nothing selected", () => {
    expect(getStrictestCharLimit([])).toBe(5000);
  });
});
