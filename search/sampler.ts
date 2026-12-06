/**
 * Picks an index at random in proportion to its weight. Adding an item, changing a weight and
 * sampling are all O(log n) (a Fenwick tree over the weights), so this stays fast as it grows.
 */
export class WeightedSampler {
    private cap = 1024; // always a power of two, so tree[cap] is the total weight
    private n = 0;
    private weights = new Float64Array(this.cap);
    private tree = new Float64Array(this.cap + 1); // 1-indexed

    get size() {
        return this.n;
    }

    get total() {
        return this.tree[this.cap]!;
    }

    /** Add an item with this weight; returns its index. */
    push(weight: number) {
        if (this.n === this.cap) this.grow();
        const i = this.n++;
        this.set(i, weight);
        return i;
    }

    set(i: number, weight: number) {
        const delta = weight - this.weights[i]!;
        this.weights[i] = weight;
        for (let j = i + 1; j <= this.cap; j += j & -j) this.tree[j]! += delta;
    }

    sample(rand = Math.random) {
        let r = rand() * this.total;
        let pos = 0;
        for (let step = this.cap; step > 0; step >>= 1) {
            const next = pos + step;
            if (next <= this.cap && this.tree[next]! <= r) {
                pos = next;
                r -= this.tree[next]!;
            }
        }
        return Math.min(pos, this.n - 1); // guard against float rounding
    }

    /** Double the capacity, rebuilding the tree from the weights (which also clears any drift). */
    private grow() {
        this.cap *= 2;
        const weights = new Float64Array(this.cap);
        weights.set(this.weights);
        this.weights = weights;
        this.tree = new Float64Array(this.cap + 1);
        for (let i = 1; i <= this.cap; i++) {
            this.tree[i]! += weights[i - 1]!;
            const parent = i + (i & -i);
            if (parent <= this.cap) this.tree[parent]! += this.tree[i]!;
        }
    }
}
