import { game, replayFrames } from "../search/game";
import { formatTime, parseKeys } from "../shared/format";

const level = game.headlessStartLevel;
const optimised = Bun.file(`${import.meta.dir}/../optimise/results/${level}.txt`);
const file = process.argv[3]
    ? Bun.file(process.argv[3])
    : (await optimised.exists())
      ? optimised
      : Bun.file(`${import.meta.dir}/../search/results/${level}.txt`);

if (!(await file.exists())) {
    console.error(process.argv[3] ? `File not found: ${file.name}` : `No saved solution for level ${level}`);
    process.exit(1);
}

const solution = parseKeys(await file.text());
const frames = replayFrames(solution);
console.log("Keys:", solution.length, "|", formatTime(frames));
if (frames === undefined) process.exitCode = 1;
