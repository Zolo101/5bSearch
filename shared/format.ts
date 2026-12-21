import type { KeyCode } from "../search/game";

const symbols: Record<KeyCode, string> = {
    37: "L",
    39: "R",
    32: "J",
    31: "-",
    38: "U",
    40: "D",
    90: "Z"
};

const codes = new Map(Object.entries(symbols).map(([code, symbol]) => [symbol, Number(code) as KeyCode]));

export function formatTime(frames: number | undefined): string {
    if (frames === undefined) return "Frames: unfinished";
    return `Frames: ${frames} | Time: ${(frames / 60).toFixed(3)}s`;
}

export function formatKeys(solution: readonly (readonly KeyCode[])[]): string {
    return solution.map(action => action.map(key => symbols[key]).join("")).join(" ");
}

export function parseKeys(input: string): KeyCode[][] {
    return (input.match(/\S+/g) ?? []).map(action =>
        Array.from(action, symbol => {
            const code = codes.get(symbol);
            if (code === undefined) throw new Error(`Unknown key: ${symbol}`);
            return code;
        })
    );
}
