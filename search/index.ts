import {
    game,
    get_cell_key,
    startLevel,
    make_snapshot,
    randomAction,
    restore_snapshot,
    step,
    trajectory,
    type KeyCode,
    type Snapshot,
    Key,
    randomMovementAction
} from "./game.ts";
import { WeightedSampler } from "./sampler.ts";

// The game is already loaded and sitting at the start of level 1 (game/5b.js: headlessStartLevel).

// The archive: one snapshot per cell. Snapshots live in an array so the sampler can pick one by
// index; `slots` maps a cell key to its index there.
const slots = new Map<string, number>();
const snapshots: Snapshot[] = [];
const sampler = new WeightedSampler();

const weight = (s: Snapshot) => 1 / Math.sqrt(s.visited + 1);

function add_snapshot(key: string, s: Snapshot) {
    const slot = sampler.push(weight(s));
    snapshots.push(s);
    slots.set(key, slot);
}

/** Put a better snapshot in an existing cell. The old one may still be another's parent. */
function replace_snapshot(slot: number, s: Snapshot) {
    snapshots[slot] = s;
    sampler.set(slot, weight(s));
}

function visit(slot: number) {
    const s = snapshots[slot]!;
    s.visited++;
    sampler.set(slot, weight(s));
}

/** Pick a snapshot's slot, favouring ones visited less. */
function choose() {
    return sampler.sample();
}

let done = false;
add_snapshot(get_cell_key(), make_snapshot());
let previous_action = randomAction();
let solution: KeyCode[][] = [];
const K = 100; // 50 to 100. 50 was used first

let steps = 0;
let steps_per_action = 3; // we're not trying to tas...
let before_time = Date.now();

console.log("Cell key looks like this:", get_cell_key());

while (!done) {
    steps++;
    if (steps % 10000 === 0) {
        console.log("Steps:", steps, "Archive size:", snapshots.length);
    }

    // Select
    const slot = choose();
    const start = snapshots[slot]!;
    visit(slot);

    // Go
    restore_snapshot(start);

    // Explore. New snapshots chain off the last one found in this run, so each stores only the
    // actions since then rather than its whole trajectory.
    let parent = start;
    let segment: KeyCode[][] = [];
    for (let i = 0; i < 50; i++) {
        let action = Math.random() > 0.95 ? randomAction() : previous_action;

        // Would cause repeated switching, so we stop that
        // TODO: Those long pauses are very annoying but idk if i can just add it here
        if (
            previous_action[0] === Key.Switch ||
            previous_action[0] === Key.Up ||
            previous_action[0] === Key.Down ||
            previous_action[0] === Key.Jump ||
            previous_action.length === 2 // LJ, RJ
        )
            action = randomMovementAction();

        // reward is for standing at the exit maybe but we're not doing policy
        for (let i = 0; i < steps_per_action - 1; i++) {
            step(action);
            segment.push(action);
        }
        const { reward, dead, won } = step(action);
        // console.log(reward, dead, won);

        if (dead) break;
        segment.push(action);
        // score += reward
        previous_action = action;

        // Update
        const depth = parent.depth + segment.length;
        const key = get_cell_key();
        const old = slots.get(key);
        if (old === undefined || depth < snapshots[old]!.depth) {
            const s = make_snapshot();
            s.parent = parent;
            s.actions = segment;
            s.depth = depth;
            if (old === undefined) add_snapshot(key, s);
            else replace_snapshot(old, s);
            parent = s;
            segment = [];
        } else {
            visit(old);
        }

        if (won) {
            done = true;
            solution = [...trajectory(parent), ...segment];
            console.log("Steps: ", steps, "Archive size:", snapshots.length);
            break;
        }
    }
}

function formatKeys() {
    const sequences = [];
    for (const action of solution) {
        let str = "";
        for (const k of action) {
            switch (k) {
                case 37:
                    str += "L";
                    break;

                case 39:
                    str += "R";
                    break;

                case 32:
                    str += "J";
                    break;

                case 31:
                    str += "-";
                    break;

                case 38:
                    str += "U";
                    break;

                case 40:
                    str += "D";
                    break;

                case 90:
                    str += "Z";
                    break;
                default:
                    throw "Unknown key";
            }
        }
        sequences.push(str);
    }

    return sequences.join(" ");
}
let after_time = Date.now();

// verify it actually beats the level...
function replayWins() {
    startLevel(game.level);
    for (const action of solution) if (step(action).won) return true;
    return false;
}

console.log("Done!");
if (!replayWins())
    console.warn("WARNING: solution does not win when replayed from the level start");
// For https://whirli.ng/HTML5b/
const format = formatKeys();
console.log(format);
console.log(
    "Keys:",
    solution.length.toLocaleString(),
    "| Time:",
    Math.round(solution.length / 60).toLocaleString(),
    "seconds"
);
console.log("Time taken:", (after_time - before_time) / 1000, "seconds");
