// Binary min-heap of { priority, value }: O(log n) push and pop. The old priority
// queue re-sorted its whole array on every insert.
class MinHeap {
    constructor() {
        this.items = [];
    }

    get size() {
        return this.items.length;
    }

    push(priority, value) {
        const a = this.items;
        a.push({ priority, value });
        let i = a.length - 1;
        while (i > 0) {
            const parent = (i - 1) >> 1;
            if (a[parent].priority <= a[i].priority) break;
            [a[parent], a[i]] = [a[i], a[parent]];
            i = parent;
        }
    }

    pop() {
        const a = this.items;
        const top = a[0];
        const last = a.pop();
        if (a.length > 0) {
            a[0] = last;
            let i = 0;
            for (;;) {
                const l = 2 * i + 1, r = l + 1;
                let m = i;
                if (l < a.length && a[l].priority < a[m].priority) m = l;
                if (r < a.length && a[r].priority < a[m].priority) m = r;
                if (m === i) break;
                [a[m], a[i]] = [a[i], a[m]];
                i = m;
            }
        }
        return top;
    }
}

module.exports = MinHeap;
