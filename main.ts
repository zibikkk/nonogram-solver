import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FILLED = 1, EMPTY = 2;

function parse(text: string) {
  const [size, ...clues] = text.trim().split(/\r?\n/);
  const [w, h] = size.trim().split(/\s+/).map(Number);
  const lines = clues.map((s, id) => {
    const row = id < h, n = row ? w : h, at = row ? id : id - h;
    const runs = s.trim() === '0' ? [] : s.trim().split(/\s+/).map(Number);
    const base = [0];
    for (let j = 0; j < runs.length; j++) {
      base.push(base[j] + runs[j] + (j + 1 < runs.length ? 1 : 0));
    }
    return {
      n, runs, base, at, slack: n - base[runs.length],
      start: row ? at * w : at, stride: row ? 1 : w, cross: row ? h : 0,
      prob: new Float64Array(n), msg: new Float64Array(n).fill(1), pick: new Uint8Array(n),
    };
  });
  return { w, h, lines };
}

type Puzzle = ReturnType<typeof parse>;
type Line = Puzzle['lines'][number];

function matches(line: Line, grid: Uint8Array): boolean {
  let j = 0, run = 0;
  for (let p = 0, i = line.start; p < line.n; p++, i += line.stride) {
    if (grid[i] === FILLED) run++;
    else {
      if (grid[i] !== EMPTY || (run > 0 && line.runs[j++] !== run)) return false;
      run = 0;
    }
  }
  if (run > 0 && line.runs[j++] !== run) return false;
  return j === line.runs.length;
}

function solve({ w, h, lines }: Puzzle): Uint8Array {
  const area = w * h, side = Math.max(w, h);
  const limit = side <= 30 ? 4_000_000 : side <= 50 ? 20_000_000 : 60_000_000;
  const nodeLimit = 60_000;
  let work = 0, nodes = 0, top = 0;
  const grid = new Uint8Array(area), trail = new Int32Array(area);
  const verified = (g: Uint8Array) => lines.every(l => matches(l, g));
  const queue = new Int32Array(lines.length + 1), dirty = new Uint8Array(lines.length);
  let head = 0, tail = 0;

  function enqueue(id: number) {
    if (dirty[id]) return;
    dirty[id] = 1;
    queue[tail] = id;
    if (++tail === queue.length) tail = 0;
  }
  function touch(i: number) {
    enqueue((i / w) | 0);
    enqueue(h + i % w);
  }
  function put(i: number, v: number) {
    grid[i] = v;
    trail[top++] = i;
  }
  function undo(mark: number) {
    while (top > mark) {
      const i = trail[--top];
      grid[i] = 0;
      touch(i);
    }
  }

  const cells = new Uint8Array(side), blanks = new Int32Array(side + 1);
  const ways = new Float64Array(side + 1), diff = new Float64Array(side + 1);
  const edges = new Float64Array((side + 1) ** 2), weight = new Float64Array(edges.length);
  const incoming = new Float64Array(side), product = new Float64Array(side + 1);
  product[0] = 1;

  function readLine(l: Line): number {
    let unknown = 0;
    for (let p = 0, i = l.start; p < l.n; p++, i += l.stride) {
      const v = grid[i];
      cells[p] = v;
      if (!v) unknown++;
      blanks[p + 1] = blanks[p] + (v === EMPTY ? 1 : 0);
    }
    work += l.n;
    return unknown;
  }

  function count(l: Line, weighted: boolean): boolean {
    const { n, runs, base, slack, start, stride, cross } = l;
    if (slack < 0) return false;
    if (!readLine(l)) return weighted || matches(l, grid);
    if (weighted) {
      for (let p = 0; p < n; p++) {
        incoming[p] = cells[p] ? 1 : lines[cross + p].msg[l.at];
        product[p + 1] = product[p] * incoming[p];
      }
    }

    // State (j,t) has placed j runs and used t optional blanks. A step
    // consumes one blank, or one whole run plus its required separator.
    const span = slack + 1, k = runs.length;
    work += span * k * (weighted ? 2 : 1);
    ways.fill(0, 0, span);
    ways[0] = 1;
    for (let j = 0; j < k; j++) {
      const len = runs[j], sep = j + 1 < k, off = j * span;
      let left = 0;
      for (let t = 0, p = base[j]; t <= slack; t++, p++) {
        left = ways[t] + (t && cells[p - 1] !== FILLED ? left : 0);
        const end = p + len;
        const ok = blanks[p] === blanks[end] && (!sep || cells[end] !== FILLED);
        let edge = ok ? 1 : 0;
        if (weighted) weight[off + t] = edge = ok ? product[end] / product[p] : 0;
        ways[t] = edges[off + t] = left * edge;
      }
    }
    let total = 0, suffix = 1;
    for (let t = slack, p = n; t >= 0; t--, p--) {
      if (t < slack && cells[p] === FILLED) suffix = 0;
      total += ways[t] * suffix;
      ways[t] = suffix;
    }
    if (!total) return false;

    // Prefix paths through a run times suffix paths from its end count
    // complete placements. Range-add that count over the run's cells.
    diff.fill(0, 0, n + 1);
    for (let j = k - 1; j >= 0; j--) {
      const len = runs[j], off = j * span;
      let right = 0;
      for (let t = slack, p = base[j] + t; t >= 0; t--, p--) {
        const prefix = edges[off + t], after = prefix ? ways[t] : 0;
        if (after) {
          const mass = prefix * after;
          diff[p] += mass;
          diff[p + len] -= mass;
        }
        ways[t] = right = (weighted ? after * weight[off + t] : after) +
          (cells[p] !== FILLED ? right : 0);
      }
    }
    let filled = 0;
    for (let p = 0, i = start; p < n; p++, i += stride) {
      filled += diff[p];
      if (grid[i]) continue;
      if (weighted) {
        // Send extrinsic odds: remove the receiving line's own evidence.
        const q = Math.max(1e-12, Math.min(1 - 1e-12, filled / total));
        const odds = Math.max(1e-3, Math.min(1e3, q / ((1 - q) * incoming[p])));
        l.msg[p] = Math.sqrt(l.msg[p] * odds);
      } else {
        l.prob[p] = filled / total;
        if (filled === 0 || filled === total) {
          put(i, filled ? FILLED : EMPTY);
          enqueue(cross + p);
        }
      }
    }
    return true;
  }

  function propagate(end: number): boolean {
    while (head !== tail && work < end) {
      const id = queue[head];
      if (++head === queue.length) head = 0;
      dirty[id] = 0;
      if (!count(lines[id], false)) return false;
    }
    return true;
  }
  function beliefs(sweeps: number, end: number) {
    for (let s = 0; s < sweeps && work < end; s++) {
      for (const l of lines) count(l, true);
    }
  }

  const field = new Float64Array(area), score = new Float64Array(side + 1);
  const trace = new Uint8Array(edges.length);

  // Nearest valid line in squared distance: all placements have the same
  // amount of ink, so maximize the sum of field values under the runs.
  function nearest(l: Line, row: boolean): boolean {
    const { n, runs, base, slack, pick } = l;
    if (!readLine(l)) {
      pick.set(cells.subarray(0, n));
      return true;
    }
    for (let p = 0, i = l.start; p < n; p++, i += l.stride) {
      const v = row ? field[i] : (lines[p].pick[l.at] === FILLED ? 2 : -2) - field[i];
      score[p + 1] = score[p] + v;
    }
    const k = runs.length, span = slack + 1;
    work += span * (k + 1);
    ways.fill(-Infinity, 0, span);
    ways[0] = 0;
    for (let j = 0; j <= k; j++) {
      const len = runs[j] ?? 0, off = j * span;
      let left = -Infinity;
      for (let t = 0, p = base[j]; t <= slack; t++, p++) {
        const skip = t > 0 && cells[p - 1] !== FILLED && left > ways[t];
        trace[off + t] = +skip;
        if (!skip) left = ways[t];
        ways[t] = blanks[p + len] === blanks[p] && (j + 1 >= k || cells[p + len] !== FILLED)
          ? left + (score[p + len] - score[p]) : -Infinity;
      }
    }
    if (ways[slack] === -Infinity) return false;
    pick.fill(EMPTY);
    for (let j = k, t = slack; j || t;) {
      if (trace[j * span + t]) t--;
      else {
        const p = base[--j] + t;
        pick.fill(FILLED, p, p + runs[j]);
      }
    }
    return true;
  }

  function repair(end: number): Uint8Array | null {
    const mark = top, rd = new Uint8Array(h).fill(1), cd = new Uint8Array(w).fill(1);
    const old = new Uint8Array(w), bestImage = new Uint8Array(area), free = new Uint8Array(area);
    let defects: number[] = [], best = area + 1;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const o = lines[y].msg[x] * lines[h + x].msg[y];
      field[i] = (o - 1) / (o + 1);
    }
    for (let it = 0; it <= 100 && work < end; it++) {
      for (let y = 0; y < h; y++) if (rd[y]) {
        rd[y] = 0;
        old.set(lines[y].pick);
        if (!nearest(lines[y], true)) return null;
        for (let x = 0; x < w; x++) if (old[x] !== lines[y].pick[x]) cd[x] = 1;
      }
      for (let x = 0; x < w; x++) if (cd[x]) {
        cd[x] = 0;
        if (!nearest(lines[h + x], false)) return null;
      }
      // Relaxed reflections: project onto rows, reflect, project onto columns.
      // Disagreements move the field; an agreement is a solution candidate.
      const different: number[] = [];
      work += area;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const c = lines[h + x].pick[y];
        if (lines[y].pick[x] !== c) {
          different.push(i);
          field[i] += c === FILLED ? 0.6 : -0.6;
          rd[y] = cd[x] = 1;
        }
      }
      if (different.length <= best) {
        defects = different;
        best = defects.length;
        for (let y = 0; y < h; y++) bestImage.set(lines[y].pick, y * w);
        if (!best) return verified(bestImage) ? bestImage : null;
      }
      if (it !== 24 && it !== 100) continue;

      // Freeze the rest of the proposed image, not as a deduction but as a
      // reversible search restriction. Widen the holes if that search fails.
      for (const r of [4, 9, 15]) {
        if (work >= end || nodes >= nodeLimit) return null;
        free.fill(0);
        for (const i of defects) {
          const x = i % w, y = (i / w) | 0;
          const a = Math.max(0, x - r), b = Math.min(w, x + r + 1);
          for (let j = Math.max(0, y - r); j <= Math.min(h - 1, y + r); j++) {
            free.fill(1, j * w + a, j * w + b);
          }
        }
        work += area + defects.length * (2 * r + 1);
        for (let i = 0; i < area; i++) if (!grid[i] && !free[i]) put(i, bestImage[i]);
        if (top === mark) continue;
        const ans = search(Math.min(end, work + 1_500_000), false);
        if (ans) return ans;
        undo(mark);
      }
    }
    return null;
  }

  function search(end: number, guided: boolean): Uint8Array | null {
    const stack: { mark: number; cell: number; other: number }[] = [];
    let polishAt = guided ? top + Math.ceil((area - top) / 3) : Infinity;
    for (let id = 0; id < lines.length; id++) enqueue(id);
    for (let step = 0; work < end && nodes < nodeLimit; step++) {
      nodes++;
      if (propagate(end)) {
        if (top === area) {
          if (verified(grid)) return grid;
        } else if (work < end) {
          if (guided && step % 8 === 0) beliefs(2, end);
          if (work >= end) break;
          if (top >= polishAt) {
            polishAt = Infinity;
            const ans = repair(Math.min(end, work + Math.floor(limit / 10)));
            if (ans) return ans;
            for (let id = 0; id < lines.length; id++) enqueue(id);
            continue;
          }
          let cell = -1, value = FILLED, best = -1;
          work += area;
          for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
            if (grid[i]) continue;
            const row = lines[y], col = lines[h + x], a = row.prob[x], b = col.prob[y];
            const f = a * b * row.msg[x] * col.msg[y], e = (1 - a) * (1 - b);
            const odds = f > e ? f / e : e / f;
            if (odds > best) {
              best = odds;
              cell = i;
              value = f > e ? FILLED : EMPTY;
            }
          }
          stack.push({ mark: top, cell, other: 3 - value });
          put(cell, value);
          touch(cell);
          continue;
        } else break;
      }
      const prev = stack.pop();
      if (!prev) break;
      undo(prev.mark);
      put(prev.cell, prev.other);
      touch(prev.cell);
    }
    return null;
  }

  for (let id = 0; id < lines.length; id++) enqueue(id);
  const consistent = propagate(limit);
  if (top === area) {
    if (!verified(grid)) undo(0);
    return grid;
  }
  if (!consistent) return grid;
  const root = top;
  if (area - top <= 100) {
    const ans = search(Math.min(limit, work + 200_000), false);
    if (ans) return ans;
    undo(root);
  }
  beliefs(60, limit);
  const candidate = repair(Math.min(limit, work + Math.floor(limit / 7)));
  if (candidate) return candidate;
  const ans = search(limit, true);
  if (ans) return ans;
  if (top === area && !verified(grid)) undo(root);
  return grid;
}

const input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const puzzles = readdirSync(input, { withFileTypes: true })
  .filter(e => e.isDirectory()).map(e => e.name).sort()
  .map(id => ({ id, ...parse(readFileSync(join(input, id, 'puzzle.txt'), 'utf8')) }))
  .sort((a, b) => a.w * a.h - b.w * b.h);
for (const p of puzzles) {
  const grid = solve(p);
  let text = '';
  for (let y = 0, i = 0; y < p.h; y++, text += '\n') {
    for (let x = 0; x < p.w; x++, i++) text += grid[i] === FILLED ? '#' : '.';
  }
  mkdirSync(join(output, p.id), { recursive: true });
  writeFileSync(join(output, p.id, 'solution.txt'), text);
}
