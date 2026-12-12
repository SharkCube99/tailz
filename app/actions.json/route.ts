import type { ActionsJson } from "@solana/actions-spec";
import { ACTION_HEADERS, actionOptions } from "@/lib/blink";

/**
 * Solana Actions discovery file. Maps the shareable website URL /blink to the Actions API,
 * so a tailz link posted on X can unfurl as a playable blink.
 */
export function GET() {
  const body: ActionsJson = {
    rules: [
      { pathPattern: "/blink", apiPath: "/api/actions/swipe" },
      { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
    ],
  };
  return new Response(JSON.stringify(body), { headers: ACTION_HEADERS });
}

export const OPTIONS = actionOptions;
