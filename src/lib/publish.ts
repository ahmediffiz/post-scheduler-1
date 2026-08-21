import { postTweet } from "./twitter";
import { sendTelegramMessage } from "./telegram";
import { postToBluesky } from "./bluesky";
import { postToDiscord } from "./discord";
import { postToMastodon } from "./mastodon";
import { postToFacebook } from "./facebook";
import { postToInstagram } from "./instagram";
import { postToLinkedIn } from "./linkedin";
import { postToYoutube } from "./youtube";
import { postToTikTok } from "./tiktok";
import { postToPinterest } from "./pinterest";
import { postToReddit } from "./reddit";
import { postToThreads } from "./threads";
import { postToMedium } from "./medium";

/**
 * Publishes to a single platform via its connected channel and returns the
 * platform's external post/record id when one is available. Throws on
 * failure — callers publish per-platform in a loop so one failure doesn't
 * block the rest.
 */
export async function publishToPlatform(
  platform: string,
  channelId: number,
  text: string,
  mediaUrls?: string[]
): Promise<string | undefined> {
  switch (platform) {
    case "twitter": {
      const result = await postTweet(channelId, text, mediaUrls);
      return result.data?.id;
    }
    case "telegram": {
      const result = await sendTelegramMessage(channelId, text);
      return String(result.message_id);
    }
    case "bluesky": {
      const result = await postToBluesky(channelId, text);
      return result.uri;
    }
    case "discord": {
      const result = await postToDiscord(channelId, text, mediaUrls);
      return result.id;
    }
    case "mastodon": {
      const result = await postToMastodon(channelId, text, mediaUrls);
      return result.id;
    }
    case "facebook": {
      const result = await postToFacebook(channelId, text, mediaUrls);
      return result.post_id || result.id;
    }
    case "instagram": {
      const result = await postToInstagram(channelId, text, mediaUrls);
      return result.id;
    }
    case "linkedin": {
      const result = await postToLinkedIn(channelId, text);
      return result.id;
    }
    case "youtube": {
      const result = await postToYoutube(channelId, text, mediaUrls);
      return result.id;
    }
    case "tiktok": {
      const result = await postToTikTok(channelId, text, mediaUrls);
      return result.publishId;
    }
    case "pinterest": {
      const result = await postToPinterest(channelId, text, mediaUrls);
      return result.id;
    }
    case "reddit": {
      const result = await postToReddit(channelId, text);
      return result.id;
    }
    case "threads": {
      const result = await postToThreads(channelId, text, mediaUrls);
      return result.id;
    }
    case "medium": {
      const result = await postToMedium(channelId, text);
      return result.id;
    }
    default:
      throw new Error(`${platform} integration is not available`);
  }
}
