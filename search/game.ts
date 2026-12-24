import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import vm from "node:vm";
import type { Snapshot } from "../shared/snapshot";

import { pathToFileURL } from "node:url";
// @ts-ignore: imported as text, not as a module
import gameSource from "../game/5b.js" with { type: "text" };
// @ts-ignore: resolves to a file path
import levelsPath from "../game/data/levels.txt" with { type: "file" };

const levelArg = process.argv[2];
if (levelArg !== undefined) {
    const level = Number(levelArg);
    if (!Number.isInteger(level) || level < 1) {
        console.error(`Invalid level "${levelArg}": expected a positive integer (1-indexed)`);
        process.exit(1);
    }
    (globalThis as any).HEADLESS_START_LEVEL = level;
}

// 5b.js is a browser script so we gotta be weird
vm.runInThisContext(gameSource as unknown as string, { filename: "5b.js" });

// A levels.txt next to the compiled executable replaces the embedded one. When running from source,
// process.execPath is bun itself, so this doesn't apply: edit game/data/levels.txt instead.
const isCompiled = Bun.embeddedFiles.length > 0;
const customLevels = join(dirname(process.execPath), "levels.txt");
const useCustomLevels = isCompiled && existsSync(customLevels);
if (useCustomLevels) console.log("Using levels from", customLevels);
try {
    await loadingScreen(pathToFileURL(useCustomLevels ? customLevels : levelsPath).href);
} catch (e) {
    console.error(
        `Couldn't load ${useCustomLevels ? customLevels : "levels.txt"}:`,
        (e as Error).message
    );
    process.exit(1);
}

declare function loadingScreen(levelsUrl?: string): Promise<void>;
declare function playLevel(level: number): void;
declare function draw(): void;
declare const _keysDown: boolean[];
declare let headlessStartLevel: number; // 1-indexed level the headless game boots into
declare let char: Character[];
declare let control: number;
declare let currentLevel: number;
declare let levelTimer: number;
declare let wipeTimer: number;
declare let charsAtEnd: number;
declare let charCount2: number;
declare let HPRC2: number; // index of the HPRC crank; 1000000 if the level has none
declare let thisLevel: number[][]; // current tile ids, [y][x]
declare let levelHeight: number; // in tiles
declare const switchable: [number, number][][]; // per switch colour, the [x, y] of every tile it flips
declare const switches: number[][]; // per switch colour, pairs of tile ids [a0, b0, a1, b1, ...]
declare let tileFrames: { cf: number; playing: boolean; rotation: number }[][]; // per-tile animation/state, [y][x]
declare const blockProperties: number[][]; // per tile id; [11] is 1-12 for levers, 13+ for buttons

export interface Character {
    x: number;
    y: number;
    vx: number;
    vy: number;
    atEnd: number;
    deathTimer: number;
    charState: number; // 10 = playable, 9 = rescuable, 2 = being recovered, 1 = dead
    hasArms: boolean;
    [key: string]: unknown;
}

/** Key codes the game reads during play. */
export const Key = {
    Left: 37,
    Right: 39,
    Jump: 32, // Space
    Nothing: 31, // 31 for now, idk how I'd do idle
    Up: 38,
    Down: 40,
    Switch: 90 // Z: switch character
    // Restart: 82 // R
} as const;

// might need to prebuild all combos
export const Actions = {
    "-": [Key.Nothing],
    L: [Key.Left],
    R: [Key.Right],
    J: [Key.Jump],
    LJ: [Key.Left, Key.Jump],
    RJ: [Key.Right, Key.Jump],

    // TODO: maybe disable these if there is nothing to pickup or a entity isnt near
    RU: [Key.Right, Key.Up],
    LU: [Key.Left, Key.Up],

    RD: [Key.Right, Key.Down],
    LD: [Key.Left, Key.Down],

    RJU: [Key.Right, Key.Jump, Key.Up],
    LJU: [Key.Left, Key.Jump, Key.Up],

    RJD: [Key.Right, Key.Jump, Key.Down],
    LJD: [Key.Left, Key.Jump, Key.Down],

    U: [Key.Up],
    D: [Key.Down]
    //TODO: Only for levels that have multiple playable characters
    // Z: [Key.Switch]
};

export type KeyCode = (typeof Key)[keyof typeof Key];

export function randomAction(): KeyCode[] {
    const actionKeys = Object.keys(Actions);
    const picked_action = actionKeys[
        Math.floor(Math.random() * actionKeys.length)
    ] as keyof typeof Actions;
    return Actions[picked_action];
}

export function randomMovementAction(): KeyCode[] {
    // const actionKeys = ["-", "L", "R", "J", "LJ", "RJ"];
    const actionKeys = ["-", "L", "R"];
    const picked_action = actionKeys[
        Math.floor(Math.random() * actionKeys.length)
    ] as keyof typeof Actions;
    return Actions[picked_action];
}

/** Start (or restart) a level, 0-indexed. */
export function startLevel(level: number) {
    playLevel(level);
}

/** Advance the game one frame with exactly these keys held down. */
export function step(keys: readonly KeyCode[] = []) {
    _keysDown.fill(false);
    for (const key of keys) _keysDown[key] = true;
    draw();

    // console.log(game.player);

    return {
        reward: 0,
        dead: isStuck(),
        won: game.numCharactersAtEnd >= game.charactersNeededToWin
    };
}

/** Replay through the exit, stopping just before draw() loads the next level. */
export function replayFrames(solution: readonly (readonly KeyCode[])[]): number | undefined {
    startLevel(game.level);
    for (const action of solution) {
        if (!step(action).won) continue;

        // The winning draw starts the wipe and advances it from 1 to 2.
        // HTML5b finishes the level when the next draw starts with wipeTimer == 30.
        while (wipeTimer < 30) {
            if (!step().won) return undefined;
        }
        return levelTimer;
    }
    return undefined;
}

/** Playable or rescuable, and not in the middle of dying. */
function isLiving(c: Character) {
    return c.charState >= 9 && c.deathTimer >= 30;
}

export function isStuck() {
    const living = game.chars.filter(isLiving);
    if (living.length >= game.charactersNeededToWin) return false;

    // Someone needed has died. With an HPRC in the level they can be brought back, but only by a
    // living playable character with arms, since that's who can work the crank.
    if (game.hasHPRC && living.some((c) => c.charState === 10 && c.hasArms)) return false;

    return true;
}

/** Live view of the game state. Add getters here for any other 5b.js globals you need. */
export const game = {
    get numCharactersAtEnd() {
        return charsAtEnd;
    },
    get charactersNeededToWin() {
        return charCount2;
    },
    get hasHPRC() {
        return HPRC2 < 1000000;
    },
    get chars() {
        return char;
    },
    get player() {
        return char[control]!;
    },
    get level() {
        return currentLevel;
    },
    get headlessStartLevel() {
        return headlessStartLevel;
    }
};

// 5bSearch

// What a snapshot saves. Left out on purpose:
// - fields fixed for the whole level (id, w, h, weight, h2, friction, speed, motionString, hasArms, ...)
// - fields only the renderer reads, which headless mode never runs (frame, poseTimer, leg*, expr,
//   burstFrame, diaMouthFrame, acidDropTimer, legAnimationFrame, doorLightFade, doorLightFadeDire)
// If a restored run ever diverges from a replay, a field missing from these lists is the first suspect.
const GLOBAL_NUMS = [
    "levelTimer",
    "wipeTimer",
    "control",
    "charsAtEnd",
    "recover2",
    "recoverTimer",
    "qTimer",
    "cornerHangTimer",
    "goal"
];
const GLOBAL_BOOLS = ["recover", "qPress", "upPress", "downPress", "gotThisCoin"];
const CHAR_NUMS = [
    "x",
    "y",
    "px",
    "py",
    "vx",
    "vy",
    "dire",
    "carryObject",
    "carriedBy",
    "landTimer",
    "deathTimer",
    "charState",
    "standingOn",
    "weight2",
    "fricGoal",
    "justChanged",
    "pcharState",
    "submerged",
    "temp",
    "heated"
];
const CHAR_BOOLS = ["onob", "carry", "atEnd"];
const GLOBAL_COUNT = GLOBAL_NUMS.length + GLOBAL_BOOLS.length;
const CHAR_STRIDE = CHAR_NUMS.length + CHAR_BOOLS.length;

// Indirect eval runs at global scope, where it can see 5b.js's top-level `let`s. Generating the
// copy loops once as straight-line code avoids a per-field lookup (and an eval) on every snapshot.
const ev = globalThis.eval; // called by another name, so it is an indirect (global-scope) eval
const readGlobals: (out: Float64Array) => void = ev(
    `(out) => { ${[...GLOBAL_NUMS, ...GLOBAL_BOOLS].map((g, i) => `out[${i}] = +${g};`).join(" ")} }`
);
const writeGlobals: (src: Float64Array) => void = ev(
    `(src) => { ${[
        ...GLOBAL_NUMS.map((g, i) => `${g} = src[${i}];`),
        ...GLOBAL_BOOLS.map((g, i) => `${g} = src[${GLOBAL_NUMS.length + i}] !== 0;`)
    ].join(" ")} }`
);
const readChar = new Function(
    "c",
    "out",
    "o",
    [...CHAR_NUMS, ...CHAR_BOOLS].map((f, i) => `out[o + ${i}] = +c.${f};`).join(" ")
) as (c: Character, out: Float64Array, o: number) => void;
const writeChar = new Function(
    "c",
    "src",
    "o",
    [
        ...CHAR_NUMS.map((f, i) => `c.${f} = src[o + ${i}];`),
        ...CHAR_BOOLS.map((f, i) => `c.${f} = src[o + ${CHAR_NUMS.length + i}] !== 0;`)
    ].join(" ")
) as (c: Character, src: Float64Array, o: number) => void;

/** Tiles whose state can change during play, worked out once per level. */
let tiles = { level: -1, switchXY: [] as number[], frameXY: [] as number[] };
function changingTiles() {
    if (tiles.level === currentLevel) return tiles;
    // Switch blocks: the only tiles leverSwitch() rewrites in thisLevel.
    const switchXY: number[] = [];
    for (const group of switchable) if (group) for (const [x, y] of group) switchXY.push(x, y);
    // Levers (blockProperties[..][11] 1-12) and buttons (13+): the physics reads a lever's
    // tileFrames rotation and a button's cf. Every other tileFrames field is only animation.
    const frameXY: number[] = [];
    for (let y = 0; y < thisLevel.length; y++)
        for (let x = 0; x < thisLevel[y]!.length; x++)
            if (blockProperties[thisLevel[y]![x]!]![11]! >= 1) frameXY.push(x, y);
    return (tiles = { level: currentLevel, switchXY, frameXY });
}

export function make_snapshot(): Snapshot {
    const chars = game.chars;
    const { switchXY, frameXY } = changingTiles();
    const data = new Float64Array(
        GLOBAL_COUNT + chars.length * CHAR_STRIDE + switchXY.length / 2 + frameXY.length
    );

    readGlobals(data);
    let o = GLOBAL_COUNT;
    let lists: number[][] | null = null;
    for (let i = 0; i < chars.length; i++, o += CHAR_STRIDE) {
        const c = chars[i]!;
        readChar(c, data, o);
        const on = c.stoodOnBy as number[];
        const buttons = c.buttonsPressed as [number, number][];
        if (on.length || buttons.length) {
            lists ??= new Array(chars.length * 2).fill(EMPTY);
            lists[i * 2] = on.slice();
            lists[i * 2 + 1] = buttons.flat();
        }
    }
    for (let k = 0; k < switchXY.length; k += 2)
        data[o++] = thisLevel[switchXY[k + 1]!]![switchXY[k]!]!;
    for (let k = 0; k < frameXY.length; k += 2) {
        const f = tileFrames[frameXY[k + 1]!]![frameXY[k]!]!;
        data[o++] = f.cf;
        data[o++] = f.rotation;
    }

    return { visited: 0, score: 0, parent: null, actions: [], depth: 0, state: { data, lists } };
}
const EMPTY: number[] = [];

export function restore_snapshot(s: Snapshot) {
    // simple ver if you think this is messing up
    // startLevel(game.level);
    // for (const k of trajectory(s)) step(k);

    const { data, lists } = s.state;
    const chars = game.chars;
    const { switchXY, frameXY } = changingTiles();

    writeGlobals(data);
    let o = GLOBAL_COUNT;
    for (let i = 0; i < chars.length; i++, o += CHAR_STRIDE) {
        const c = chars[i]!;
        writeChar(c, data, o);
        // Always build new arrays: the game pushes into these, and must not touch the archive's.
        c.stoodOnBy = lists ? lists[i * 2]!.slice() : [];
        const flat = lists ? lists[i * 2 + 1]! : EMPTY;
        const buttons: [number, number][] = [];
        for (let k = 0; k < flat.length; k += 2) buttons.push([flat[k]!, flat[k + 1]!]);
        c.buttonsPressed = buttons;
    }
    for (let k = 0; k < switchXY.length; k += 2)
        thisLevel[switchXY[k + 1]!]![switchXY[k]!] = data[o++]!;
    for (let k = 0; k < frameXY.length; k += 2) {
        const f = tileFrames[frameXY[k + 1]!]![frameXY[k]!]!;
        f.cf = data[o++]!;
        f.rotation = data[o++]!;
    }
}

// 30 = tile, 1 = pixel
// TODO: TBH we could probably get away with closer to 1
// const cellSize = 30;
// const cellSize = 60;
// const cellSize = 15;
// const cellPlayableSize = 15;
// const cellSize = 30; // >30 may cause the player to drop it, thinking nothing has changed

const SWITCH_NAMES = ["Y", "B", "G", "?", "?", "C"]; // yellow, blue, green, (unused), (unused), conveyor

/**
 * One letter per switch colour present in the level, followed by 0 or 1 for which way its blocks
 * currently are, e.g. "Y1G0". Every tile of a colour flips at once between the two ids of a pair
 * in switches[j], so the first tile's position in that pair stands for the whole colour.
 */
export function switch_state_key() {
    let key = "";
    for (let j = 0; j < switchable.length; j++) {
        const first = switchable[j]?.[0];
        if (!first) continue; // colour not used in this level
        const [x, y] = first;
        const index = switches[j]!.indexOf(thisLevel[y]![x]!);
        key += `${SWITCH_NAMES[j]}${index % 2}`;
    }
    return key;
}

// rounding the positions
type KeyOptions = {
    cellPlayableSize: number; // playable characters
    cellSize: number; // everything else
};

const defaultKeyOptions = {
    cellPlayableSize: 15,
    cellSize: 30
} as KeyOptions;

/** The key for a snapshot */
export function get_cell_key(options: KeyOptions = defaultKeyOptions) {
    // console.log(game.chars);

    // const k = {};
    //
    // if (true) {
    // k["book"] = [char[0].x, char[0].y];
    // }

    let key = "";
    const chars = game.chars.filter(
        // (c) => !(c.charState >= 3 && c.charState <= 5) || c.charState !== 8
        (c) => !(c.charState >= 3 && c.charState <= 5) && c.charState !== 8
    );

    key += `${control}|${switch_state_key()}|`;

    // TODO: Give the main characters a lower cell size?
    for (let i = 0; i < chars.length; i++) {
        const char = chars[i]!;
        // if (control !== i) continue;
        // key == ""
        // key += `${i}@${Math.floor(char.x / cellPlayableSize)} ${Math.floor(char.y / cellPlayableSize)}>`;
        // key += `${Math.floor(char.x / cellPlayableSize)} ${Math.floor(char.y / cellPlayableSize)}>`;
        // } else
        // A box that falls out of the level keeps falling forever and can never touch a tile again,
        // so every off-level position is the same state. Without this, each frame of the fall
        // made a new cell.
        if (char.y > levelHeight * 30 + 30) {
            key += "fell|";
            continue;
        }

        if (char.charState === 10) {
            key += `${Math.floor(char.x / options.cellPlayableSize)} ${Math.floor(char.y / options.cellPlayableSize)}`;
        } else {
            key += `${Math.floor(char.x / options.cellSize)} ${Math.floor(char.y / options.cellSize)}`;
        }

        // Not being carried is 200 when the level starts and -1 after being put down, so check the
        // range the game uses (5b.js: `carriedBy >= 0 && carriedBy <= 190`).
        const carriedBy = char.carriedBy as number;
        if (carriedBy >= 0 && carriedBy <= 190) {
            key += "^";
        }

        key += "|";
    }

    // console.log(key);
    return key;
}
