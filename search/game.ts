import vm from "node:vm";
import { fileURLToPath } from "node:url";

const gameDir = new URL("../game/", import.meta.url);
const gameFile = new URL("5b.js", gameDir);

// 5b.js is a classic browser script, not a module, so it can't be imported. Running it as a global
// script instead makes its top-level let/const/functions globals of this process (the `declare`s
// below tell TypeScript about the ones we use). With no `document`, it starts in headless mode.
vm.runInThisContext(await Bun.file(gameFile).text(), { filename: fileURLToPath(gameFile) });
await loadingScreen(gameDir.href);

declare function loadingScreen(baseUrl?: string): Promise<void>;
declare function playLevel(level: number): void;
declare function draw(): void;
declare const _keysDown: boolean[];
declare let char: Character[];
declare let control: number;
declare let currentLevel: number;

export interface Character {
    x: number;
    y: number;
    vx: number;
    vy: number;
    atEnd: number;
    deathTimer: number;
    charState: number; // 1 = dead
    [key: string]: unknown;
}

/** Key codes the game reads during play. */
export const Key = {
    Left: 37,
    Right: 39,
    Jump: 32, // Space
    Nothing: 31 // 31 for now, idk how I'd do idle
    // Up: 38,
    // Down: 40
    // Switch: 90 // Z: switch character
    // Restart: 82 // R
} as const;
export type KeyCode = (typeof Key)[keyof typeof Key];

export function randomAction() {
    const actionKeys = Object.keys(Key);
    const picked_key = actionKeys[
        Math.floor(Math.random() * actionKeys.length)
    ] as keyof typeof Key;
    return Key[picked_key] as KeyCode;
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
        state: make_snapshot(),
        reward: 0,
        dead: game.player.deathTimer < 30 || game.player.charState === 1,
        won: game.player.atEnd
    };
}

/** Live view of the game state. Add getters here for any other 5b.js globals you need. */
export const game = {
    get chars() {
        return char;
    },
    get player() {
        return char[control]!;
    },
    get level() {
        return currentLevel;
    }
};

// 5bSearch
export type State = {
    book_x: number;
    book_y: number;
};

export type Snapshot = {
    visited: number;
    score: number;
    traj: KeyCode[];
    state: State;
};

export function restore_snapshot(s: Snapshot) {
    // Restart level and go back
    // We gotta do this incase book dies
    startLevel(game.level);
    for (const k of s.traj) step([k]);
    // game.player.x = s.state.book_x;
    // game.player.y = s.state.book_y;
}

/** Returns state of a game */
export function make_snapshot(): Snapshot {
    return {
        visited: 0,
        score: 0,
        traj: [],
        state: {
            book_x: game.player.x,
            book_y: game.player.y
        }
    };
}

// 30 = tile, 1 = pixel
// TODO: TBH we could probably get away with closer to 1
// const cellSize = 30;
const cellSize = 15;
// const cellSize = 5;

/** The key for a snapshot */
export function get_cell_key() {
    // const k = {};
    //
    // if (true) {
    // k["book"] = [char[0].x, char[0].y];
    // }

    return [Math.floor(game.player.x / cellSize), Math.floor(game.player.y / cellSize)].toString();
}
