// Decompress input sequences (e.g. 3:R -> R R R)
const arg = process.argv.splice(2);
let arr = [];

for (const input of arg) {
    const [a, b] = input.split(":");
    if (b === undefined) {
        // no :
        let key = a;
        arr.push(key);
    } else {
        let [repetition, key] = [+a!, b];
        arr.push(...key.repeat(repetition));
    }
}

let result = arr.join(" ");
console.log("\n");
console.log(result);
