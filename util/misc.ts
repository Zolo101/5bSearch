export function pick<T>(arr: T[]) {
    return arr[Math.floor(Math.random() * arr.length)] as T;
}

// Source - https://stackoverflow.com/a/29246176
// Posted by Lior Elrom, modified by community. See post 'Timeline' for change history
// Retrieved 2026-12-22, License - CC BY-SA 4.0

export function randomInteger(min: number, max: number) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}
