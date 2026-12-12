import { redirect } from "next/navigation";

/**
 * Shareable blink URL. Blink-aware clients (wallet extensions on X, dial.to) read /actions.json and
 * render the playable card from /api/actions/swipe; everyone else lands on the game.
 */
export default function BlinkPage() {
  redirect("/play");
}
