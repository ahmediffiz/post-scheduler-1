/**
 * Shared Meta Graph API plumbing for the Facebook and Instagram integrations.
 * Every Graph call goes through these helpers so the API version lives in
 * one place and error messages never echo access tokens or the app secret.
 */

export const GRAPH_API_VERSION = "v23.0";
export const GRAPH_BASE_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

export const NO_FACEBOOK_PAGE_MESSAGE =
  "No Facebook Page was shared with Scheduliz. Reconnect and select your Page on the Facebook permission screen.";
export const NO_INSTAGRAM_ACCOUNT_MESSAGE =
  "Your Facebook Page has no linked Instagram Professional account. Link it in Meta Business Suite, then reconnect.";

export class GraphApiError extends Error {
  constructor(message: string, public status: number, public code?: number) {
    super(message);
  }
}

type GraphParams = Record<string, string>;

/** Builds a readable error from a Graph response without ever including the request URL or params. */
async function toGraphError(res: Response, context: string): Promise<GraphApiError> {
  let detail = `HTTP ${res.status}`;
  let code: number | undefined;
  try {
    const body = await res.json();
    if (body?.error?.message) detail = body.error.message;
    code = body?.error?.code;
  } catch {
    // Non-JSON body — keep the status-only detail.
  }
  return new GraphApiError(`${context} failed (${res.status}): ${detail.slice(0, 300)}`, res.status, code);
}

export async function graphGet<T>(path: string, params: GraphParams, context: string): Promise<T> {
  const url = new URL(`${GRAPH_BASE_URL}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url);
  if (!res.ok) throw await toGraphError(res, context);
  return res.json() as Promise<T>;
}

export async function graphPost<T>(path: string, params: GraphParams, context: string): Promise<T> {
  const res = await fetch(`${GRAPH_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  if (!res.ok) throw await toGraphError(res, context);
  return res.json() as Promise<T>;
}

/**
 * Whether a stored Facebook/Instagram channel row has what publishing needs.
 * Rows connected before Page discovery was fixed lack these and must be
 * reconnected rather than left to fail at publish time.
 */
export function metaChannelNeedsReconnect(platform: string, metadata: Record<string, string> | null): boolean {
  if (platform === "facebook") return !metadata?.pageId || !metadata?.pageAccessToken;
  if (platform === "instagram") return !metadata?.igUserId || !metadata?.pageAccessToken;
  return false;
}
