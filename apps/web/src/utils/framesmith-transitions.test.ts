import { describe, it, expect } from "vitest";
import { planTransitions, type PlacedClip } from "./framesmith-transitions";

const KNOWN = ["crossfade", "dipToBlack", "whipPan"] as const;
const placed = new Map<string, PlacedClip>([
  ["s1", { id: "c1", startTime: 0, duration: 8 }],
  ["s2", { id: "c2", startTime: 8, duration: 0.4 }],
  ["s3", { id: "c3", startTime: 8.4, duration: 6 }],
]);

describe("planTransitions", () => {
  it("maps Framesmith clip ids to timeline clips", () => {
    const { add, skipped } = planTransitions([{ from_clip_id: "s1", to_clip_id: "s2", type: "crossfade", duration: 0.3 }], placed, KNOWN);
    expect(skipped).toEqual([]);
    expect(add).toEqual([{ clipAId: "c1", clipBId: "c2", type: "crossfade", duration: 0.3, params: {} }]);
  });
  it("never exceeds the shorter clip", () => {
    const { add } = planTransitions([{ from_clip_id: "s1", to_clip_id: "s2", type: "dipToBlack", duration: 2 }], placed, KNOWN);
    expect(add[0].duration).toBe(0.4);
  });
  it("skips unknown types, missing clips, too-short durations and duplicates", () => {
    const { add, skipped } = planTransitions(
      [
        { from_clip_id: "s1", to_clip_id: "s2", type: "nope", duration: 1 },
        { from_clip_id: "s1", to_clip_id: "zz", type: "crossfade", duration: 1 },
        { from_clip_id: "s2", to_clip_id: "s3", type: "crossfade", duration: 0.01 },
        { from_clip_id: "s1", to_clip_id: "s2", type: "crossfade", duration: 1 },
        { from_clip_id: "s1", to_clip_id: "s2", type: "whipPan", duration: 1 },
      ],
      placed,
      KNOWN,
    );
    expect(add).toHaveLength(1);
    expect(skipped.map((s) => s.reason)).toEqual([
      'unknown transition type "nope"',
      "a clip of the cut was not imported",
      "duration too short",
      "two transitions for the same cut",
    ]);
  });
  it("does nothing without transitions", () => {
    expect(planTransitions(undefined, placed, KNOWN)).toEqual({ add: [], skipped: [] });
  });
});
