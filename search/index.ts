import { formatKeys, formatTime } from "../shared/format";
import {
    add_snapshot,
    choose,
    visit,
    replace_snapshot,
    slots,
    snapshots,
    trajectory,
    type Snapshot
} from "../shared/snapshot.ts";
import {
    game,
    get_cell_key,
    replayFrames,
    make_snapshot,
    randomAction,
    restore_snapshot,
    step,
    type KeyCode,
    Key,
    randomMovementAction
} from "./game.ts";
import { WeightedSampler } from "./sampler.ts";

let done = false;
add_snapshot(get_cell_key(), make_snapshot());
let previous_action = randomAction();
let solution: KeyCode[][] = [];
const K = 50; // 50 to 100. 50 was used first

let steps = 0;
let steps_per_action = 1; // we're not trying to tas...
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
    for (let i = 0; i < K; i++) {
        let action = Math.random() > 0.95 ? randomAction() : previous_action;

        // Would cause repeated switching, so we stop that
        // TODO: Those long pauses are very annoying but idk if i can just add it here
        if (
            previous_action[0] === Key.Switch ||
            previous_action[0] === Key.Up ||
            previous_action[0] === Key.Down ||
            previous_action[0] === Key.Jump ||
            previous_action[1] === Key.Jump ||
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

let after_time = Date.now();

console.log("Done!");
const frames = replayFrames(solution);
if (frames === undefined)
    console.warn("WARNING: solution does not win when replayed from the level start");
// For https://whirli.ng/HTML5b/
const format = formatKeys(solution);
console.log(format);
const outFile = `${import.meta.dir}/results/${game.headlessStartLevel}.txt`;
await Bun.write(outFile, format + "\n");
console.log("Wrote solution to", outFile);
console.log("Keys:", solution.length.toLocaleString(), "|", formatTime(frames));
console.log("Time taken:", (after_time - before_time) / 1000, "seconds");
