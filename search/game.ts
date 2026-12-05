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
    [key: string]: unknown;
}

/** Key codes the game reads during play. */
export const Key = {
    Left: 37,
    Right: 39,
    Jump: 32, // Space
    Up: 38,
    Down: 40,
    Switch: 90, // Z: switch character
    Restart: 82 // R
} as const;
export type KeyCode = (typeof Key)[keyof typeof Key];

/** Start (or restart) a level, 0-indexed. */
export function startLevel(level: number): void {
    playLevel(level);
}

/** Advance the game one frame with exactly these keys held down. */
export function step(keys: readonly KeyCode[] = []): void {
    _keysDown.fill(false);
    for (const key of keys) _keysDown[key] = true;
    draw();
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

/** Returns state of a game */
export function get_snapshot() {}

/** The key for a snapshot */
export function get_cell_key() {
    const k = {};

    if (true) {
        k["book"] = [char[0].x, char[0].y];
    }

    return k;
}
