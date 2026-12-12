/**
 * 功能介绍：数独核心算法引擎，支持 4x4、6x6、8x8、9x9 四种宫格规格与 5 级难度（简单、中等、困难、极难、专家）。
 * 提供终盘生成、唯一解题目生成、MRV 启发式快速求解、多解/无解/冲突检测，以及分享编码和批量字符串解析能力。
 * 使用方法：导入 `generatePuzzle` 生成带唯一解的题目与答案，或调用 `solveSudoku` 对任意输入盘面进行求解与合法性校验。
 * 所有运算均在本地同步执行，无任何网络请求。
 */

export const GRID_SPECS = {
  4: { size: 4, boxRows: 2, boxCols: 2, label: '4×4（四宫格）' },
  6: { size: 6, boxRows: 2, boxCols: 3, label: '6×6（六宫格）' },
  8: { size: 8, boxRows: 2, boxCols: 4, label: '8×8（八宫格）' },
  9: { size: 9, boxRows: 3, boxCols: 3, label: '9×9（标准九宫格）' },
};

export const DIFFICULTY_META = {
  easy: { label: '简单', level: 1 },
  medium: { label: '中等', level: 2 },
  hard: { label: '困难', level: 3 },
  extreme: { label: '极难', level: 4 },
  expert: { label: '专家', level: 5 },
};

const TARGET_CLUES = {
  4: { easy: 10, medium: 8, hard: 7, extreme: 5, expert: 4 },
  6: { easy: 22, medium: 18, hard: 15, extreme: 11, expert: 9 },
  8: { easy: 38, medium: 32, hard: 27, extreme: 20, expert: 17 },
  9: { easy: 42, medium: 34, hard: 28, extreme: 22, expert: 18 },
};

const DIFF_BY_LEVEL = {
  1: 'easy',
  2: 'medium',
  3: 'hard',
  4: 'extreme',
  5: 'expert',
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeedCode() {
  return Math.floor(Math.random() * 1679616)
    .toString(36)
    .padStart(4, '0');
}

function seedCodeToInt(code) {
  const normalized = String(code).toLowerCase().trim();
  const parsed = parseInt(normalized, 36);
  if (Number.isFinite(parsed) && parsed >= 0) return parsed + 1337;
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffle(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function findConflicts(grid, size) {
  const { boxRows, boxCols } = GRID_SPECS[size];
  const conflicts = new Set();

  // 行冲突
  for (let r = 0; r < size; r++) {
    const seen = new Map();
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const val = grid[idx];
      if (val === 0) continue;
      const list = seen.get(val) ?? [];
      list.push(idx);
      seen.set(val, list);
    }
    for (const indices of seen.values()) {
      if (indices.length > 1) indices.forEach((i) => conflicts.add(i));
    }
  }

  // 列冲突
  for (let c = 0; c < size; c++) {
    const seen = new Map();
    for (let r = 0; r < size; r++) {
      const idx = r * size + c;
      const val = grid[idx];
      if (val === 0) continue;
      const list = seen.get(val) ?? [];
      list.push(idx);
      seen.set(val, list);
    }
    for (const indices of seen.values()) {
      if (indices.length > 1) indices.forEach((i) => conflicts.add(i));
    }
  }

  // 宫冲突
  for (let br = 0; br < size; br += boxRows) {
    for (let bc = 0; bc < size; bc += boxCols) {
      const seen = new Map();
      for (let dr = 0; dr < boxRows; dr++) {
        for (let dc = 0; dc < boxCols; dc++) {
          const idx = (br + dr) * size + (bc + dc);
          const val = grid[idx];
          if (val === 0) continue;
          const list = seen.get(val) ?? [];
          list.push(idx);
          seen.set(val, list);
        }
      }
      for (const indices of seen.values()) {
        if (indices.length > 1) indices.forEach((i) => conflicts.add(i));
      }
    }
  }

  return Array.from(conflicts).sort((a, b) => a - b);
}

function getCandidates(grid, idx, size) {
  const { boxRows, boxCols } = GRID_SPECS[size];
  const r = Math.floor(idx / size);
  const c = idx % size;
  const br = Math.floor(r / boxRows) * boxRows;
  const bc = Math.floor(c / boxCols) * boxCols;

  const used = new Uint8Array(size + 1);
  for (let k = 0; k < size; k++) {
    const rowVal = grid[r * size + k];
    const colVal = grid[k * size + c];
    if (rowVal > 0) used[rowVal] = 1;
    if (colVal > 0) used[colVal] = 1;
  }
  for (let dr = 0; dr < boxRows; dr++) {
    for (let dc = 0; dc < boxCols; dc++) {
      const boxVal = grid[(br + dr) * size + (bc + dc)];
      if (boxVal > 0) used[boxVal] = 1;
    }
  }

  const candidates = [];
  for (let num = 1; num <= size; num++) {
    if (!used[num]) candidates.push(num);
  }
  return candidates;
}

export function solveSudoku(
  inputGrid,
  size,
  maxSolutions = 2,
  randomize = false,
  rng = Math.random
) {
  const total = size * size;
  if (inputGrid.length !== total) {
    return {
      status: 'invalid',
      solutions: [],
      conflictCells: [],
      message: `盘面长度应为 ${total}，当前为 ${inputGrid.length}。`,
    };
  }

  for (let i = 0; i < total; i++) {
    const v = inputGrid[i];
    if (!Number.isInteger(v) || v < 0 || v > size) {
      return {
        status: 'invalid',
        solutions: [],
        conflictCells: [i],
        message: `第 ${i + 1} 格包含无效数字 "${v}"（允许范围 0-${size}）。`,
      };
    }
  }

  const conflictCells = findConflicts(inputGrid, size);
  if (conflictCells.length > 0) {
    return {
      status: 'conflict',
      solutions: [],
      conflictCells,
      message: `盘面存在 ${conflictCells.length} 处行/列/宫重复冲突，请先修正标红单元格。`,
    };
  }

  const grid = [...inputGrid];
  const solutions = [];

  function backtrack() {
    if (solutions.length >= maxSolutions) return;

    let bestIdx = -1;
    let bestCandidates = [];

    for (let i = 0; i < total; i++) {
      if (grid[i] !== 0) continue;
      const cands = getCandidates(grid, i, size);
      if (cands.length === 0) return;
      if (bestIdx === -1 || cands.length < bestCandidates.length) {
        bestIdx = i;
        bestCandidates = cands;
        if (bestCandidates.length === 1) break;
      }
    }

    if (bestIdx === -1) {
      solutions.push([...grid]);
      return;
    }

    const ordered = randomize ? shuffle(bestCandidates, rng) : bestCandidates;
    for (const num of ordered) {
      grid[bestIdx] = num;
      backtrack();
      grid[bestIdx] = 0;
      if (solutions.length >= maxSolutions) return;
    }
  }

  backtrack();

  if (solutions.length === 0) {
    return {
      status: 'unsolvable',
      solutions: [],
      conflictCells: [],
      message: '当前题目无解，请检查已知数字是否填写有误。',
    };
  }
  if (solutions.length === 1) {
    return {
      status: 'unique',
      solutions,
      conflictCells: [],
      message: '已求得唯一标准解。',
    };
  }
  return {
    status: 'multiple',
    solutions,
    conflictCells: [],
    message: '该盘面存在多个有效解（已展示其中一组可行解）。',
  };
}

export function generateSolution(size, rng = Math.random) {
  const empty = new Array(size * size).fill(0);
  const res = solveSudoku(empty, size, 1, true, rng);
  return res.solutions[0];
}

function findHiddenSingle(grid, size) {
  const { boxRows, boxCols } = GRID_SPECS[size];
  const candMap = new Map();
  for (let i = 0; i < size * size; i++) {
    if (grid[i] === 0) candMap.set(i, getCandidates(grid, i, size));
  }

  const checkUnit = (indices) => {
    for (let num = 1; num <= size; num++) {
      let matchIdx = -1;
      let count = 0;
      for (const idx of indices) {
        const cands = candMap.get(idx);
        if (cands && cands.includes(num)) {
          matchIdx = idx;
          count++;
          if (count > 1) break;
        }
      }
      if (count === 1) return { idx: matchIdx, val: num };
    }
    return null;
  };

  for (let r = 0; r < size; r++) {
    const row = Array.from({ length: size }, (_, c) => r * size + c);
    const hit = checkUnit(row);
    if (hit) return hit;
  }
  for (let c = 0; c < size; c++) {
    const col = Array.from({ length: size }, (_, r) => r * size + c);
    const hit = checkUnit(col);
    if (hit) return hit;
  }
  for (let br = 0; br < size; br += boxRows) {
    for (let bc = 0; bc < size; bc += boxCols) {
      const box = [];
      for (let dr = 0; dr < boxRows; dr++) {
        for (let dc = 0; dc < boxCols; dc++) {
          box.push((br + dr) * size + (bc + dc));
        }
      }
      const hit = checkUnit(box);
      if (hit) return hit;
    }
  }
  return null;
}

export function evaluatePuzzleDifficulty(inputGrid, size) {
  const grid = [...inputGrid];
  const total = size * size;
  const clues = grid.filter((v) => v > 0).length;
  let nakedSingles = 0;
  let hiddenSingles = 0;
  let guesses = 0;
  let backtracks = 0;

  function propagate() {
    while (true) {
      let progressed = false;
      for (let i = 0; i < total; i++) {
        if (grid[i] !== 0) continue;
        const cands = getCandidates(grid, i, size);
        if (cands.length === 0) return false;
        if (cands.length === 1) {
          grid[i] = cands[0];
          nakedSingles++;
          progressed = true;
        }
      }
      if (progressed) continue;

      const hidden = findHiddenSingle(grid, size);
      if (hidden) {
        grid[hidden.idx] = hidden.val;
        hiddenSingles++;
        continue;
      }
      break;
    }
    return true;
  }

  function search() {
    const snapshot = [...grid];
    if (!propagate()) {
      for (let i = 0; i < total; i++) grid[i] = snapshot[i];
      return false;
    }

    let bestIdx = -1;
    let bestCands = [];
    for (let i = 0; i < total; i++) {
      if (grid[i] !== 0) continue;
      const cands = getCandidates(grid, i, size);
      if (bestIdx === -1 || cands.length < bestCands.length) {
        bestIdx = i;
        bestCands = cands;
      }
    }

    if (bestIdx === -1) return true;

    guesses++;
    for (const num of bestCands) {
      grid[bestIdx] = num;
      if (search()) return true;
      backtracks++;
    }

    for (let i = 0; i < total; i++) grid[i] = snapshot[i];
    return false;
  }

  search();
  const score =
    guesses * 40 +
    backtracks * 25 +
    hiddenSingles * 4 +
    nakedSingles +
    (total - clues) * 2;

  return { clues, nakedSingles, hiddenSingles, guesses, backtracks, score };
}

function createSingleCandidate(size, difficulty, rng = Math.random) {
  const solution = generateSolution(size, rng);
  const puzzle = [...solution];
  const targetClues = TARGET_CLUES[size][difficulty];

  const indices = shuffle(
    Array.from({ length: size * size }, (_, idx) => idx),
    rng
  );
  let remaining = size * size;

  for (const idx of indices) {
    if (remaining <= targetClues) break;
    const backup = puzzle[idx];
    puzzle[idx] = 0;
    const check = solveSudoku(puzzle, size, 2, false);
    if (check.status === 'unique') {
      remaining--;
    } else {
      puzzle[idx] = backup;
    }
  }

  return { size, difficulty, puzzle, solution };
}

export function generatePuzzle(size, difficulty, seedCode) {
  const rng = seedCode ? mulberry32(seedCodeToInt(seedCode)) : Math.random;

  if (difficulty !== 'extreme' && difficulty !== 'expert') {
    return createSingleCandidate(size, difficulty, rng);
  }

  const maxCandidates =
    size === 9
      ? difficulty === 'expert'
        ? 4
        : 3
      : difficulty === 'expert'
      ? 6
      : 4;

  let best = createSingleCandidate(size, difficulty, rng);
  let bestEval = evaluatePuzzleDifficulty(best.puzzle, size);

  for (let i = 1; i < maxCandidates; i++) {
    const cand = createSingleCandidate(size, difficulty, rng);
    const candEval = evaluatePuzzleDifficulty(cand.puzzle, size);
    if (
      candEval.score > bestEval.score ||
      (candEval.score === bestEval.score && candEval.clues < bestEval.clues)
    ) {
      best = cand;
      bestEval = candEval;
    }
  }

  return best;
}

export function encodeShortShare(size, difficulty, seedCode) {
  const level = DIFFICULTY_META[difficulty]?.level ?? 2;
  return `${size}${level}${String(seedCode).toLowerCase()}`;
}

export function decodeShortShare(code) {
  const match = /^([4689])([1-5])([0-9a-z]{2,8})$/i.exec(String(code).trim());
  if (!match) return null;
  const size = Number(match[1]);
  const level = Number(match[2]);
  const difficulty = DIFF_BY_LEVEL[level];
  if (!difficulty) return null;
  return {
    size,
    difficulty,
    seedCode: match[3].toLowerCase(),
  };
}

export function encodePuzzle(size, puzzle) {
  return `${size}-${puzzle.join('')}`;
}

export function decodePuzzle(encoded) {
  const match = /^([4689])-([0-9]+)$/.exec(String(encoded).trim());
  if (!match) return null;
  const size = Number(match[1]);
  const digits = match[2];
  if (digits.length !== size * size) return null;
  const puzzle = digits.split('').map(Number);
  if (puzzle.some((n) => n < 0 || n > size)) return null;
  return { size, puzzle };
}

export function parseGridString(raw, size) {
  const cleaned = String(raw).replace(/[\s,|]+/g, '').replace(/\./g, '0');
  const expected = size * size;
  if (cleaned.length !== expected) {
    return {
      ok: false,
      error: `需要 ${expected} 个数字（0 或 . 代表空格），当前解析到 ${cleaned.length} 个字符。`,
    };
  }
  const grid = [];
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (!/^[0-9]$/.test(ch)) {
      return { ok: false, error: `包含非法字符 "${ch}"，仅支持数字 0-${size} 或 "."。` };
    }
    const num = Number(ch);
    if (num > size) {
      return { ok: false, error: `数字 ${num} 超出 ${size}×${size} 数独范围（最大为 ${size}）。` };
    }
    grid.push(num);
  }
  return { ok: true, grid };
}

export function isGridSolved(grid, size) {
  if (grid.length !== size * size) return false;
  if (grid.some((v) => v < 1 || v > size)) return false;
  return findConflicts(grid, size).length === 0;
}
