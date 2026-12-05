import { Key, game, step } from "./game.ts";

const archive = {};

// The game is already loaded and sitting at the start of level 1 (game/5b.js: headlessStartLevel).
console.log("start", game.level, game.player.x, game.player.y);

for (let frame = 0; frame < 120; frame++) step([Key.Right]);

console.log("after 120 frames of Right", game.player.x, game.player.y);
