import {
    game,
    get_cell_key,
    startLevel,
    make_snapshot,
    randomAction,
    restore_snapshot,
    step,
    type KeyCode,
    type Snapshot,
    Key,
    randomMovementAction
} from "./game.ts";

const archive = new Map<string, Snapshot>();

// The game is already loaded and sitting at the start of level 1 (game/5b.js: headlessStartLevel).
function weightedChoice<T>(items: T[], weightFn: (e: T) => number, rand = Math.random) {
    let total = 0;
    const weights = new Array(items.length);
    for (let i = 0; i < items.length; i++) {
        weights[i] = weightFn(items[i]);
        total += weights[i];
    }

    let r = rand() * total;
    for (let i = 0; i < items.length; i++) {
        r -= weights[i];
        if (r < 0) return items[i];
    }
    return items[items.length - 1]; // guard against float rounding
}

function pick_snapshot() {
    // const keys = [...archive.keys()];
    const snapshots = [...archive.values()];
    // const picked_key = keys[Math.floor(Math.random() * keys.length)] as string;
    const picked_snapshot = weightedChoice(snapshots, (e) => 1 / Math.sqrt(e.visited + 1));

    // let snapshot = archive.get(picked_key);
    // if (snapshot === undefined) throw `Snapshot with key ${picked_key} is undefined`;

    if (picked_snapshot === undefined) throw `Snapshot is undefined`;

    // return snapshot;
    return picked_snapshot;
}

function choose() {
    return pick_snapshot();
}

let done = false;
let current_snapshot = make_snapshot();
archive.set(get_cell_key(), current_snapshot);
let previous_action = randomAction();
let solution: KeyCode[][] = [];
const K = 100; // 50 to 100. 50 was used first

let steps = 0;
let steps_per_action = 2; // we're not trying to tas...
let before_time = Date.now();

console.log("Cell key looks like this:", get_cell_key());

while (!done) {
    steps++;
    if (steps % 1000 === 0) {
        console.log("Steps:", steps, "Archive size:", archive.size);
    }

    // Select
    current_snapshot = choose();
    // current_snapshot is NOT a copy, it also changes whats in the archive
    // so we must clone trajectory before adding to it
    const traj = [...current_snapshot.traj];

    current_snapshot.visited++;

    // Go
    restore_snapshot(current_snapshot);

    // Explore
    let found_new = false;
    for (let i = 0; i < K; i++) {
        let action = Math.random() > 0.95 ? randomAction() : previous_action;

        // Would cause repeated switching, so we stop that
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
            traj.push(action);
        }

        const { reward, dead, won } = step(action);
        // console.log(reward, dead, won);

        if (dead) break;
        traj.push(action);
        // score += reward
        previous_action = action;

        // Update
        let key = get_cell_key();
        let old = archive.get(key);
        if (old === undefined || traj.length < old.traj.length) {
            found_new = true;
            let new_snapshot = make_snapshot();
            new_snapshot.traj = [...traj];
            archive.set(key, new_snapshot);
        } else {
            old.visited++;
        }

        if (won) {
            done = true;
            solution = traj;
            console.log("Steps: ", steps, "Archive size:", archive.size);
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
