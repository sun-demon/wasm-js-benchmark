use wasm_bindgen::prelude::*;

#[derive(Clone, Copy)]
struct State {
    dist: f64,
    node: usize,
}

struct MinHeap {
    data: Vec<State>,
}

impl MinHeap {
    fn new() -> Self {
        Self { data: Vec::new() }
    }

    fn push(&mut self, value: State) {
        self.data.push(value);
        self.bubble_up(self.data.len() - 1);
    }

    fn pop(&mut self) -> Option<State> {
        if self.data.is_empty() {
            return None;
        }
        let top = self.data[0];
        let last = self.data.pop().unwrap();
        if !self.data.is_empty() {
            self.data[0] = last;
            self.bubble_down(0);
        }
        Some(top)
    }

    fn bubble_up(&mut self, mut index: usize) {
        while index > 0 {
            let parent = (index - 1) / 2;
            if self.data[parent].dist <= self.data[index].dist {
                break;
            }
            self.data.swap(parent, index);
            index = parent;
        }
    }

    fn bubble_down(&mut self, mut index: usize) {
        let n = self.data.len();
        loop {
            let left = index * 2 + 1;
            let right = index * 2 + 2;
            let mut smallest = index;

            if left < n && self.data[left].dist < self.data[smallest].dist {
                smallest = left;
            }
            if right < n && self.data[right].dist < self.data[smallest].dist {
                smallest = right;
            }

            if smallest == index {
                break;
            }
            self.data.swap(index, smallest);
            index = smallest;
        }
    }
}

#[wasm_bindgen]
pub fn shortest_path_dijkstra(
    node_count: usize,
    offsets: &[u32],
    to: &[u32],
    weights: &[f64],
    start: usize,
    goal: usize,
) -> f64 {
    let mut dist = vec![f64::INFINITY; node_count];
    dist[start] = 0.0;

    let mut heap = MinHeap::new();
    heap.push(State {
        dist: 0.0,
        node: start,
    });

    while let Some(State {
        dist: current_dist,
        node,
    }) = heap.pop()
    {
        if current_dist > dist[node] {
            continue;
        }
        if node == goal {
            return current_dist;
        }

        let begin = offsets[node] as usize;
        let end = offsets[node + 1] as usize;
        for idx in begin..end {
            let next = to[idx] as usize;
            let candidate = current_dist + weights[idx];
            if candidate < dist[next] {
                dist[next] = candidate;
                heap.push(State {
                    dist: candidate,
                    node: next,
                });
            }
        }
    }

    dist[goal]
}
