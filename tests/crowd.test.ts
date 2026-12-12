import { describe, expect, it } from "vitest";
import { crowdMessage, upPct } from "@/components/Crowd";

describe("crowd sentiment", () => {
  it("upPct", () => {
    expect(upPct({ up: 0, down: 0 })).toBeNull();
    expect(upPct({ up: 3, down: 1 })).toBe(75);
  });
  it("messages", () => {
    expect(crowdMessage("BONK", "UP", { up: 0, down: 0 })).toBe("You're the first to call $BONK");
    expect(crowdMessage("BONK", "UP", { up: 1, down: 0 })).toBe("1 other player also said up");
    expect(crowdMessage("BONK", "UP", { up: 0, down: 1 })).toBe("Contrarian! 1 other player said down");
    expect(crowdMessage("BONK", "DOWN", { up: 1, down: 3 })).toBe("75% of 4 players agree with you");
    expect(crowdMessage("BONK", "UP", { up: 1, down: 3 })).toBe("Contrarian! 3 of 4 players said down");
  });
});
