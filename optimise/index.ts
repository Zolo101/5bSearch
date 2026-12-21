import { formatKeys, formatTime, parseKeys } from "../shared/format";
import {
    startLevel,
    game,
    step,
    make_snapshot,
    restore_snapshot,
    replayFrames
} from "../search/game";
import { trajectory, type Snapshot } from "../shared/snapshot";
import Mutator from "./modifier";
import { pick, randomInteger } from "../util/misc";

// Get solution
const outFile = Bun.file(`${import.meta.dir}/results/${game.headlessStartLevel}.txt`);
const file = (await outFile.exists())
    ? outFile
    : Bun.file(`${import.meta.dir}/../search/results/${game.headlessStartLevel}.txt`);
// const file = Bun.file(`${import.meta.dir}/../search/results/${game.headlessStartLevel}.txt`);

let solution = parseKeys(await file.text());
console.log("Current input size:", solution.length);

const level = game.level;
let bestFrames = replayFrames(solution);
let timing = formatTime(bestFrames);

// Keep the complete prefix even when several frames share an archive cell.

const snapshots: Snapshot[] = [];
function buildSnapshots() {
    startLevel(level);
    snapshots.length = 0;

    for (const action of solution) {
        snapshots.push(make_snapshot());
        if (step(action).won) break;
    }
    solution.length = snapshots.length;
}

buildSnapshots();

// after N tries go back to the current best and try again
// const STALL_TIMER = 1_000_000;

let steps = 0;
// let steps_since_best = 0;
let before_time = Date.now();
console.log("Archive size:", snapshots.length, "|", timing);

let alternateCandidates = [];

while (true) {
    steps++;
    if (steps % 10_000 === 0) {
        // console.log("Steps:", steps, "Archive size:", snapshots.length, "|", timing);
        console.log("Steps:", steps, "|", timing);
    }

    // const r = Math.random();
    // const f = r > 0.5 ? Mutator.trimRandom : Mutator.randomActions;
    // const { start, candidate } = f(solution);
    const mutations = randomInteger(1, 8);
    // const windowSize = Math.min(randomInteger(10, 320), solution.length);
    const windowSize = randomInteger(10, 80);
    const r = randomInteger(0, solution.length - windowSize);

    // start, end (both inclusive)
    const window: [number, number] = [r, r + windowSize - 1];
    Mutator.window = window;

    let { start, candidate } = Mutator.choose()(solution);
    for (let i = 0; i < mutations; i++) {
        const mutation = Mutator.choose()(candidate);
        start = Math.min(start, mutation.start);
        candidate = mutation.candidate;
    }

    // apparently I gotta do this because runs were failing just before the exit?
    if (candidate.length < solution.length) {
        const last = candidate[candidate.length - 1]!;
        candidate = [...candidate, ...new Array(solution.length - candidate.length).fill(last)];
    }

    // skip if the start is FOR SOME REASON MORE THAN THE KEY LENGTH
    if (start >= snapshots.length) continue;
    restore_snapshot(snapshots[start]!);

    if (alternateCandidates.length > 0 && Math.random() < 0.001) {
        // bestFrames = frames;
        const alt = pick(alternateCandidates);
        solution = alt;
        buildSnapshots();
        // console.log("Switched");
        continue;
    }

    for (let i = start; i < candidate.length; i++) {
        const { dead, won } = step(candidate[i]!);

        if (won) {
            // A winning replay stops one step before loading the next level.
            // End this attempt even if the replay doesn't improve the time.
            candidate.length = i + 1;
            const frames = replayFrames(candidate);

            if (frames !== undefined && frames === bestFrames) {
                if (candidate !== undefined) {
                    if (alternateCandidates.length > 64) {
                        alternateCandidates.shift();
                    }

                    // no dupes allowed
                    if (formatKeys(candidate) !== formatKeys(solution)) {
                        alternateCandidates.push(candidate);
                    }
                }

                // if (Math.random() < 0.001) {
                //     // bestFrames = frames;
                //     solution = candidate;
                //     buildSnapshots();
                //     console.log("Switched");
                // }
            }

            if (frames === undefined || (bestFrames !== undefined && frames >= bestFrames)) break;

            bestFrames = frames;
            solution = candidate;
            buildSnapshots();

            // Found better confirmed so we log & save
            timing = formatTime(frames);
            console.log("Found optimisation!", "|", timing);
            await Bun.write(outFile, formatKeys(solution) + "\n");
            const after_time = Date.now();
            console.log("Time taken:", (after_time - before_time) / 1000, "seconds");
            before_time = after_time;

            alternateCandidates = [];
            break;
        }

        if (dead) break;
    }

    // steps_since_best++;
    // if (steps_since_best > STALL_TIMER) {
    // }
}
