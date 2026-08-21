import { db } from "@/db";
import { channels } from "@/db/schema";
import { eq } from "drizzle-orm";

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";

function apiUrl(method: string): string {
  return `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`;
}

export interface TelegramBotInfo {
  id: number;
  username: string;
  first_name: string;
}

export interface TelegramChat {
  id: number;
  type: string;
  title?: string;
  username?: string;
  first_name?: string;
}

/** Verifies the bot token is valid and returns the bot's own identity. */
export async function getTelegramBotInfo(): Promise<TelegramBotInfo> {
  const res = await fetch(apiUrl("getMe"));
  const data = await res.json();
  if (!data.ok) throw new Error(data.description || "Invalid Telegram bot token");
  return data.result;
}

/** Verifies the bot has access to the given chat and returns its details. */
export async function getTelegramChat(chatId: string): Promise<TelegramChat> {
  const res = await fetch(apiUrl("getChat"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId }),
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(
      data.description ||
        "Bot cannot access this chat — add the bot to it first (as admin for channels/groups)"
    );
  }
  return data.result;
}

/** Sends a text message to the chat stored for this channel row. */
export async function sendTelegramMessage(channelId: number, text: string) {
  const channelRows = await db.select().from(channels).where(eq(channels.id, channelId)).limit(1);
  const chatId = channelRows[0]?.platformUserId;
  if (!chatId) throw new Error("Telegram channel is missing a chat ID — reconnect it");

  const res = await fetch(apiUrl("sendMessage"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  const data = await res.json();
  if (!data.ok) {
    console.error("Telegram sendMessage failed:", data);
    throw new Error(data.description || "Failed to send Telegram message");
  }
  return data.result as { message_id: number };
}
