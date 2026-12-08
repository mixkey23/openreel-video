/**
 * Framesmith -> OpenReel: transitions between the clips Framesmith imports.
 *
 * Framesmith sends `config.transitions` next to `config.clips`: one entry per CUT where the two scenes are not a
 * continuous shot (a continuous cut needs none). Each entry names the two Framesmith clip ids; the init hook maps them
 * to the timeline clips it created and adds a normal OpenReel transition between them (`addClipTransition`).
 *
 * Pure planning only (no store): `planTransitions` decides which entries become transitions and which are skipped.
 */

export interface FramesmithTransitionSpec {
  from_clip_id: string;
  to_clip_id: string;
  /** One of OpenReel's TRANSITION_TYPES ("crossfade", "dipToBlack", "whipPan"...). */
  type: string;
  /** Seconds. */
  duration: number;
  params?: Record<string, unknown>;
}

export interface PlacedClip {
  id: string;
  startTime: number;
  duration: number;
}

export interface PlannedTransition {
  clipAId: string;
  clipBId: string;
  type: string;
  duration: number;
  params: Record<string, unknown>;
}

export interface SkippedTransition {
  spec: FramesmithTransitionSpec;
  reason: string;
}

/** Shortest transition worth adding (s): below it the cut reads as a cut. */
export const MIN_TRANSITION_SECONDS = 0.1;

export function planTransitions(
  specs: readonly FramesmithTransitionSpec[] | undefined,
  placed: ReadonlyMap<string, PlacedClip>,
  knownTypes: readonly string[],
): { add: PlannedTransition[]; skipped: SkippedTransition[] } {
  const add: PlannedTransition[] = [];
  const skipped: SkippedTransition[] = [];
  const seen = new Set<string>();
  for (const spec of specs ?? []) {
    const a = placed.get(spec.from_clip_id);
    const b = placed.get(spec.to_clip_id);
    if (!a || !b) {
      skipped.push({ spec, reason: "a clip of the cut was not imported" });
      continue;
    }
    if (!knownTypes.includes(spec.type)) {
      skipped.push({ spec, reason: `unknown transition type "${spec.type}"` });
      continue;
    }
    const key = `${a.id}>${b.id}`;
    if (seen.has(key)) {
      skipped.push({ spec, reason: "two transitions for the same cut" });
      continue;
    }
    // The transition is centred on the cut: it may never be longer than the shorter of the two clips.
    const duration = Math.min(Number(spec.duration) || 0, a.duration, b.duration);
    if (!(duration >= MIN_TRANSITION_SECONDS)) {
      skipped.push({ spec, reason: "duration too short" });
      continue;
    }
    seen.add(key);
    add.push({ clipAId: a.id, clipBId: b.id, type: spec.type, duration, params: { ...(spec.params ?? {}) } });
  }
  return { add, skipped };
}
