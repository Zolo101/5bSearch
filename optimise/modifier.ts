import { Actions, Key, randomAction, randomMovementAction, type KeyCode } from "../search/game";
import { pick, randomInteger } from "../util/misc";

// TODO: doesnt have to be number...
function arrayEquals(a: number[], b: number[]) {
    if (a.length !== b.length) return false;

    return a.every((v, i) => v === b[i]);
}

function removeKeyFromAction(action: KeyCode[], key: KeyCode) {
    // the same
    if (arrayEquals(action, [key])) return Actions["-"];

    // not in action
    if (action.includes(key)) return action;

    return action.filter((k) => k !== key);
}

function isGroupKey(key: KeyCode) {
    return key === Key.Jump || key === Key.Up || key === Key.Down;
}

export default class Mutator {
    static window: [number, number];

    // random index inside the window, clamped to the array actually being mutated
    // (earlier mutations in the chain may have shortened it)
    static randomStart(length: number) {
        const max = Math.min(Mutator.window[1], length - 1);
        const min = Math.min(Mutator.window[0], max);
        return randomInteger(min, max);
    }

    static pickByMovement(solution: KeyCode[][], actions: (keyof typeof Actions)[]) {
        // grab everything
        const indexes = [];
        for (let i = Mutator.window[0]; i < Mutator.window[1]; i++) {
            const actionCandidate = solution[i]!;
            if (actionCandidate === undefined) return undefined;

            // console.log(solution.length, solution[i], Mutator.window[1]);
            for (const action of actions) {
                if (arrayEquals(Actions[action], actionCandidate)) {
                    indexes.push(i);
                    break;
                }
            }
        }

        // pick
        return pick(indexes) as number | undefined;
    }

    static choose() {
        return pick([
            Mutator.trimRandom,
            Mutator.shiftJump,
            Mutator.shiftInteract,
            Mutator.shiftActionGroup,
            Mutator.flipJump,
            Mutator.changeMovement,
            Mutator.flipMovement,
            Mutator.removeWait,
            Mutator.combineAction
        ]);
        let r = Math.random();

        // TODO: Maybe have this be based on the number of steps in a frame
        // Have it higher the longer it takes
        if (r > 0.75) {
            return Mutator.trimRandom;
            // } else if (r > 0.35) {
            // return Mutator.modifyRepeatMovements;
        } else {
            return pick([
                Mutator.shiftJump,
                Mutator.shiftInteract,
                Mutator.shiftActionGroup,
                Mutator.flipJump,
                Mutator.changeMovement,
                Mutator.flipMovement,
                Mutator.removeWait,
                Mutator.combineAction
            ]);
            // return Mutator.modifyRepeatMovements;
            // } else {
            // return Mutator.randomActions;
        }
    }

    // removes a random amount of consecutive inputs
    static trimRandom(solution: KeyCode[][]) {
        const start = Mutator.randomStart(solution.length);
        const count = 1; // + Math.floor(Math.random() * 5);

        return {
            start,
            candidate: solution.toSpliced(start, count)
        };
    }

    // static shiftJump(solution: KeyCode[][]) {
    //     const start = Mutator.pickByMovement(solution, [
    //         "J",
    //         "LJ",
    //         "RJ",
    //         "RJU",
    //         "LJU",
    //         "RJD",
    //         "LJD"
    //     ]);
    //     const candidate = solution.slice();
    //     const current = solution[start];
    //     const next = solution[start + 1];

    //     if (current?.includes(Key.Jump) && next && !next.includes(Key.Jump)) {
    //         // slice() shares the frame arrays with the parent. Replace both edited frames.
    //         const from = current.filter((key) => key !== Key.Jump);
    //         const to: KeyCode[] = next.filter((key) => key !== Key.Nothing);
    //         const moving = to[0] === Key.Left || to[0] === Key.Right;
    //         to.splice(moving ? 1 : 0, 0, Key.Jump);
    //         candidate[start] = from.length ? from : [Key.Nothing];
    //         candidate[start + 1] = to;
    //     }

    //     return {
    //         start,
    //         candidate
    //     };
    // }

    static shiftJump(solution: KeyCode[][]) {
        const jumps = solution.flatMap((a, i) => (a.includes(Key.Jump) ? [i] : []));
        if (!jumps.length) return { start: 0, candidate: solution };

        const from = pick(jumps);
        const to = Math.max(0, Math.min(solution.length - 1, from + randomInteger(-10, 10)));
        if (solution[to]!.includes(Key.Jump)) return { start: from, candidate: solution };

        const candidate = solution.slice();
        const rest = solution[from]!.filter((key) => key !== Key.Jump);
        candidate[from] = rest.length ? rest : [Key.Nothing];

        const target: KeyCode[] = solution[to]!.filter((key) => key !== Key.Nothing);
        const moving = target[0] === Key.Left || target[0] === Key.Right;
        target.splice(moving ? 1 : 0, 0, Key.Jump);
        candidate[to] = target;

        return { start: Math.min(from, to), candidate };
    }

    static changeMovement(solution: KeyCode[][]) {
        const start = Mutator.randomStart(solution.length);
        const candidate = solution.slice();

        candidate[start] = [...candidate[start]!];
        // console.log(candidate, start);

        if (candidate[start][0] === Key.Left) {
            candidate[start][0] = Key.Right;
        } else {
            candidate[start][0] = Key.Left;
        }

        // console.log(candidate);

        return {
            start,
            candidate
        };
    }

    // move or not move
    static flipMovement(solution: KeyCode[][]) {
        const start = Mutator.randomStart(solution.length);
        const candidate = solution.slice();
        candidate[start] = [...candidate[start]!];

        if (candidate[start][0] === Key.Left || candidate[start][0] === Key.Right) {
            if (candidate[start].length === 1) {
                candidate[start][0] = Key.Nothing;
            } else {
                candidate[start].shift();
            }
        } else {
            if (candidate[start][0] === Key.Nothing) {
                candidate[start][0] = pick([Key.Left, Key.Right]);
            } else {
                candidate[start].unshift(pick([Key.Left, Key.Right]));
            }
        }

        return {
            start,
            candidate
        };
    }

    // jump or not jump
    static flipJump(solution: KeyCode[][]) {
        const start = Mutator.randomStart(solution.length);
        const candidate = solution.slice();
        candidate[start] = [...candidate[start]!];

        if (candidate[start][0] === Key.Jump) {
            candidate[start][0] = Key.Nothing;
        } else {
            if (candidate[start][1] === Key.Jump) {
                candidate[start].pop();
            }
        }

        return {
            start,
            candidate
        };
    }

    // remove Key.Nothing
    static removeWait(solution: KeyCode[][]) {
        // const start = Mutator.randomStart(solution.length);
        const start = Mutator.pickByMovement(solution, ["-"]);
        if (start === undefined) return { start: solution.length, candidate: solution };
        // const candidate = solution.slice();
        // candidate[start] = [...candidate[start]!];

        // if (candidate[start][0] === Key.Nothing) {
        //     candidate[start].splice(start - 1, 1);
        // }

        return {
            start,
            candidate: solution.toSpliced(start, 1)
        };
    }

    // LJ LU -> LUJ L
    // TODO: does nothing lol...
    static combineAction(solution: KeyCode[][]) {
        const start = Mutator.randomStart(solution.length);
        // const start = Mutator.pickByMovement(solution, ["-"]);
        // if (start === undefined) return { start: 0, candidate: solution };
        const candidate = solution.slice();
        const next = start + 1;
        if (candidate[next] === undefined) return { start: solution.length, candidate: solution };

        candidate[start] = [...candidate[start]!];
        candidate[next] = [...candidate[next]!];

        if (candidate[start].includes(Key.Jump) && !candidate[start].includes(Key.Up)) {
            if (candidate[next].includes(Key.Up)) {
                candidate[start].push(Key.Up);

                if (candidate[next].length === 1) {
                    candidate[next] = [Key.Nothing];
                } else {
                    candidate[next]?.pop();
                }
            }
        }

        if (candidate[start].includes(Key.Jump) && !candidate[start].includes(Key.Down)) {
            if (candidate[next].includes(Key.Down)) {
                candidate[start].push(Key.Down);

                if (candidate[next].length === 1) {
                    candidate[next] = [Key.Nothing];
                } else {
                    candidate[next]?.pop();
                }
            }
        }

        return {
            start,
            candidate
        };
    }

    // static toggleKey(solution: KeyCode[][]) {
    //     const start = Mutator.randomStart(solution.length);
    //     const candidate = solution.slice();
    //     candidate[start] = [...candidate[start]!];
    //     // console.log(candidate, start);

    //     if (candidate[start][0] === Key.Left) {
    //         candidate[start][0] = Key.Right;
    //     } else {
    //         candidate[start][0] = Key.Left;
    //     }

    //     // console.log(candidate);

    //     return {
    //         start,
    //         candidate
    //     };
    // }

    static shiftInteract(solution: KeyCode[][]) {
        const unchanged = { start: solution.length, candidate: solution };

        // every frame in the window that presses U, whatever else is held
        const presses: number[] = [];
        for (let i = Mutator.window[0]; i <= Mutator.window[1]; i++) {
            if (solution[i]?.includes(Key.Up)) presses.push(i);
        }
        if (presses.length === 0) return unchanged;

        const from = pick(presses);
        const to = from + randomInteger(-5, 5);
        const target = solution[to];
        if (target === undefined || target.includes(Key.Up)) return unchanged;

        const candidate = solution.slice();
        const rest = solution[from]!.filter((key) => key !== Key.Up);
        candidate[from] = rest.length ? rest : [Key.Nothing];
        candidate[to] = [...target.filter((key) => key !== Key.Nothing), Key.Up];

        return { start: Math.min(from, to), candidate };
    }

    static shiftActionGroup(solution: KeyCode[][]) {
        const min = Math.max(0, Mutator.window[0]);
        const max = Math.min(solution.length - 1, Mutator.window[1]);

        // Consecutive events can have movement-only frames between them.
        const events: number[] = [];
        for (let i = min; i <= max; i++) {
            if (solution[i]!.some(isGroupKey)) events.push(i);
        }
        if (events.length < 2) return { start: solution.length, candidate: solution };

        const count = randomInteger(2, Math.min(5, events.length));
        const index = randomInteger(0, events.length - count);
        const group = events.slice(index, index + count);
        const first = group[0]!;
        const last = group[count - 1]!;

        // Keep the group inside the window and between its neighbouring events.
        const previous = events[index - 1] ?? min - 1;
        const next = events[index + count] ?? max + 1;
        const earlier = Math.min(5, first - previous - 1);
        const later = Math.min(5, next - last - 1);
        if (!earlier && !later) return { start: first, candidate: solution };

        const offset = randomInteger(-earlier, later - 1);
        const shift = offset < 0 ? offset : offset + 1;
        const candidate = solution.slice();

        // Clear all sources first so overlapping moves cannot erase a shifted event.
        for (const from of group) {
            const rest = solution[from]!.filter((key) => !isGroupKey(key));
            candidate[from] = rest.length ? rest : [Key.Nothing];
        }
        for (const from of group) {
            const to = from + shift;
            const target: KeyCode[] = candidate[to]!.filter((key) => key !== Key.Nothing);
            const moving = target[0] === Key.Left || target[0] === Key.Right;
            target.splice(moving ? 1 : 0, 0, ...solution[from]!.filter(isGroupKey));
            candidate[to] = target;
        }

        return { start: Math.min(first, first + shift), candidate };
    }

    // replace a sequence with random actions
    // static randomActions(solution: KeyCode[][]) {
    //     const start = Mutator.randomStart(solution.length);
    //     const count = 1 + Math.floor(Math.random() * 3);
    //     const end = Math.min(start + count, solution.length);
    //     const candidate = solution.slice();
    //     for (let i = start; i < end; i++) {
    //         candidate[i] = randomAction();
    //         // TODO: dont remove other actions
    //         // candidate[i][0] = randomMovementAction()[0];
    //     }

    //     return {
    //         start,
    //         candidate
    //     };
    // }

    // for example, 4:R -> 5:R
    static modifyRepeatMovements(solution: KeyCode[][]) {
        const start = Mutator.randomStart(solution.length);
        const by = 1 + Math.floor(Math.random() * 5);
        const sign = Math.random() > 0.5;
        const candidate = solution.slice();

        // start index, length
        let groups: [number, number][] = [];
        let groupD: [number, number] | undefined = undefined;

        for (let i = 1; i < candidate.length; i++) {
            const action = candidate[i]!;
            const prevAction = candidate[i - 1]!;
            // TODO: Ignore non-movements actions
            if (arrayEquals(action, prevAction)) {
                if (groupD === undefined) {
                    groupD = [i - 1, 1];
                } else {
                    groupD[1]++;
                }
            } else {
                if (groupD === undefined) {
                    continue;
                } else if (groupD[1] >= 1) {
                    groups.push(groupD);
                    groupD = undefined;
                }
            }
        }

        const group = pick(groups);
        if (group === undefined) {
            return {
                start,
                candidate
            };
        }

        if (sign) {
            // extend
            // console.log("g", group[0], "b", by, groups, candidate);

            candidate.splice(group[0], 0, ...new Array(by).fill(candidate[group[0]]));
        } else {
            // reduce
            candidate.splice(group[0], by);
        }

        return {
            start: group[0],
            candidate
        };
    }
}
