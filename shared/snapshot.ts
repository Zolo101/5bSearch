import type { KeyCode } from "../search/game";
import { WeightedSampler } from "../search/sampler";

/**
 * Everything the physics needs to carry on from a frame, packed into numbers:
 * - `data`: scalar globals, then each character's dynamic fields, then the tiles that can change
 *   (switch blocks in thisLevel, and button/lever state in tileFrames).
 * - `lists`: each character's stoodOnBy and (flattened) buttonsPressed, or null when all are empty,
 *   which is most frames.
 */
export type State = {
    data: Float64Array;
    lists: number[][] | null;
};

export type Snapshot = {
    visited: number;
    score: number;
    // The path here is stored as a chain instead of a full copy per snapshot: this snapshot was
    // reached by playing `actions` from `parent`'s state. trajectory() rebuilds the whole thing.
    parent: Snapshot | null;
    actions: KeyCode[][];
    depth: number; // frames from the level start, i.e. trajectory(this).length
    state: State;
};

// The archive: one snapshot per cell. Snapshots live in an array so the sampler can pick one by
// index; `slots` maps a cell key to its index there.
export const slots = new Map<string, number>();
// TODO: dont make these weird global vars...
export const snapshots: Snapshot[] = [];
export const sampler = new WeightedSampler();
const weight = (s: Snapshot) => 1 / Math.sqrt(s.visited + 1);

export function add_snapshot(key: string, s: Snapshot) {
    const slot = sampler.push(weight(s));
    snapshots.push(s);
    slots.set(key, slot);
}

export function replace_snapshot(slot: number, s: Snapshot) {
    snapshots[slot] = s;
    sampler.set(slot, weight(s));
}

export function visit(slot: number) {
    const s = snapshots[slot]!;
    s.visited++;
    sampler.set(slot, weight(s));
}

export function choose() {
    return sampler.sample();
}

/** Every action from the level start to this snapshot. */
export function trajectory(s: Snapshot): KeyCode[][] {
    const segments: KeyCode[][][] = [];
    for (let at: Snapshot | null = s; at; at = at.parent) segments.push(at.actions);
    return segments.reverse().flat();
}
