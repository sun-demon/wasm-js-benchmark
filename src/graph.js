export function generateRoadGraph(nodeCount, edgesPerNode = 4) {
  const adjacency = Array.from({ length: nodeCount }, () => []);

  for (let from = 0; from < nodeCount; from++) {
    for (let i = 0; i < edgesPerNode; i++) {
      const to = (from + 1 + Math.floor(Math.random() * (nodeCount - 1))) % nodeCount;
      if (to === from) continue;
      const weight = 1 + Math.random() * 49;
      adjacency[from].push([to, weight]);
      adjacency[to].push([from, weight]);
    }
  }

  const offsets = new Uint32Array(nodeCount + 1);
  let edgeCount = 0;
  for (let i = 0; i < nodeCount; i++) {
    offsets[i] = edgeCount;
    edgeCount += adjacency[i].length;
  }
  offsets[nodeCount] = edgeCount;

  const to = new Uint32Array(edgeCount);
  const weights = new Float64Array(edgeCount);

  let idx = 0;
  for (let i = 0; i < nodeCount; i++) {
    for (const [next, w] of adjacency[i]) {
      to[idx] = next;
      weights[idx] = w;
      idx++;
    }
  }

  return {
    nodeCount,
    edgeCount,
    offsets,
    to,
    weights,
  };
}

class MinHeap {
  constructor() {
    this.data = [];
  }

  push(item) {
    this.data.push(item);
    this.bubbleUp(this.data.length - 1);
  }

  pop() {
    if (this.data.length === 0) return null;
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      this.bubbleDown(0);
    }
    return top;
  }

  bubbleUp(index) {
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.data[parent][0] <= this.data[index][0]) break;
      [this.data[parent], this.data[index]] = [this.data[index], this.data[parent]];
      index = parent;
    }
  }

  bubbleDown(index) {
    const n = this.data.length;
    while (true) {
      let smallest = index;
      const left = index * 2 + 1;
      const right = index * 2 + 2;
      if (left < n && this.data[left][0] < this.data[smallest][0]) smallest = left;
      if (right < n && this.data[right][0] < this.data[smallest][0]) smallest = right;
      if (smallest === index) break;
      [this.data[smallest], this.data[index]] = [this.data[index], this.data[smallest]];
      index = smallest;
    }
  }

  get size() {
    return this.data.length;
  }
}

export function dijkstraJs(nodeCount, offsets, to, weights, start, goal) {
  const dist = new Float64Array(nodeCount);
  dist.fill(Number.POSITIVE_INFINITY);
  dist[start] = 0;

  const heap = new MinHeap();
  heap.push([0, start]);

  while (heap.size > 0) {
    const [currentDist, node] = heap.pop();
    if (currentDist > dist[node]) continue;
    if (node === goal) return currentDist;

    const begin = offsets[node];
    const end = offsets[node + 1];
    for (let i = begin; i < end; i++) {
      const next = to[i];
      const candidate = currentDist + weights[i];
      if (candidate < dist[next]) {
        dist[next] = candidate;
        heap.push([candidate, next]);
      }
    }
  }

  return dist[goal];
}
