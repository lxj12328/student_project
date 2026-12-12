/**
 * 功能介绍：「数独在线玩」视图模块，支持 4x4/6x6/8x8/9x9 规格与 5 级难度，内置计时器、暂停遮罩、清空、显示答案与提交判题。
 * 提供鼠标点击快捷数字键盘、键盘直接输入与方向键导航，并可生成可分享的「该题网址」用于还原同一盘面。
 * 使用方法：由 main.js 挂载到 #view-play，支持通过 URL 参数直接载入分享题目。
 */

import {
  DIFFICULTY_META,
  GRID_SPECS,
  decodePuzzle,
  decodeShortShare,
  encodeShortShare,
  findConflicts,
  generatePuzzle,
  isGridSolved,
  randomSeedCode,
  solveSudoku,
} from '../core/sudokuEngine.js';

function formatElapsed(seconds) {
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function mountPlayView(container, getSettings, initialShare) {
  const initSettings = getSettings();
  let size = initSettings.defaultSize;
  let difficulty = initSettings.defaultDifficulty;
  let currentSeed = randomSeedCode();
  let clues = [];
  let userGrid = [];
  let solution = [];
  let selectedIdx = -1;
  let elapsed = 0;
  let paused = false;
  let timerId = null;
  let wrongCells = new Set();

  container.innerHTML = `
    <div class="card toolbar-card">
      <div class="controls-row">
        <label class="field">
          <span>类型</span>
          <select id="playSize">
            ${[4, 6, 8, 9]
              .map((s) => `<option value="${s}">${GRID_SPECS[s].label}</option>`)
              .join('')}
          </select>
        </label>

        <label class="field">
          <span>难度</span>
          <select id="playDifficulty">
            ${Object.keys(DIFFICULTY_META)
              .map((d) => `<option value="${d}">${DIFFICULTY_META[d].label}</option>`)
              .join('')}
          </select>
        </label>

        <div class="timer-box" aria-label="计时器">
          <span>用时</span>
          <strong id="playTimer">00:00:00</strong>
        </div>
      </div>

      <div class="actions-row">
        <button id="playNewBtn" class="btn btn-secondary" type="button">换题</button>
        <button id="playPauseBtn" class="btn btn-secondary" type="button">暂停</button>
        <button id="playClearBtn" class="btn btn-secondary" type="button">清空</button>
        <button id="playAnswerBtn" class="btn btn-secondary" type="button">答案</button>
        <button id="playSubmitBtn" class="btn btn-primary" type="button">提交</button>
      </div>
    </div>

    <div class="play-layout">
      <div class="card board-card">
        <div class="board-stage">
          <div id="playBoard" class="sudoku-board" role="grid"></div>
          <div id="playPauseMask" class="pause-mask" hidden>
            <p>游戏已暂停</p>
            <button id="playResumeBtn" class="btn btn-primary" type="button">继续游戏</button>
          </div>
        </div>
        <div id="playFeedback" class="feedback-bar" aria-live="polite"></div>
      </div>

      <div class="side-panel">
        <div class="card">
          <h3 class="panel-title">数字键盘</h3>
          <div id="playNumPad" class="num-pad"></div>
          <p class="hint-text">提示：点击空格后可直接按键盘数字或使用下方按键输入，Backspace 清除。</p>
        </div>

        <div class="card">
          <h3 class="panel-title">该题网址（分享给好友）</h3>
          <div class="share-row">
            <input id="playShareUrl" type="text" readonly aria-label="该题网址" />
            <button id="playCopyUrl" class="btn btn-outline" type="button">复制</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const sizeEl = container.querySelector('#playSize');
  const diffEl = container.querySelector('#playDifficulty');
  const timerEl = container.querySelector('#playTimer');
  const newBtn = container.querySelector('#playNewBtn');
  const pauseBtn = container.querySelector('#playPauseBtn');
  const resumeBtn = container.querySelector('#playResumeBtn');
  const clearBtn = container.querySelector('#playClearBtn');
  const answerBtn = container.querySelector('#playAnswerBtn');
  const submitBtn = container.querySelector('#playSubmitBtn');
  const boardEl = container.querySelector('#playBoard');
  const pauseMaskEl = container.querySelector('#playPauseMask');
  const feedbackEl = container.querySelector('#playFeedback');
  const numPadEl = container.querySelector('#playNumPad');
  const shareUrlEl = container.querySelector('#playShareUrl');
  const copyUrlBtn = container.querySelector('#playCopyUrl');

  function startTimer() {
    if (timerId !== null) window.clearInterval(timerId);
    timerId = window.setInterval(() => {
      if (!paused) {
        elapsed++;
        timerEl.textContent = formatElapsed(elapsed);
      }
    }, 1000);
  }

  function updateShareUrl(shortCode) {
    const url = new URL(window.location.href);
    url.search = '';
    if (shortCode) {
      url.searchParams.set('s', shortCode);
    } else {
      url.searchParams.set('s', encodeShortShare(size, difficulty, currentSeed));
    }
    shareUrlEl.value = url.toString();
  }

  function setFeedback(msg, tone = 'info') {
    feedbackEl.textContent = msg;
    feedbackEl.className = `feedback-bar ${msg ? `tone-${tone}` : ''}`;
  }

  function renderNumPad() {
    numPadEl.innerHTML = '';
    for (let n = 1; n <= size; n++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pad-btn';
      btn.textContent = String(n);
      btn.addEventListener('click', () => enterDigit(n));
      numPadEl.appendChild(btn);
    }
    const eraseBtn = document.createElement('button');
    eraseBtn.type = 'button';
    eraseBtn.className = 'pad-btn pad-erase';
    eraseBtn.textContent = '清除';
    eraseBtn.addEventListener('click', () => enterDigit(0));
    numPadEl.appendChild(eraseBtn);
  }

  function renderBoard() {
    const { boxRows, boxCols } = GRID_SPECS[size];
    const conflicts = getSettings().showConflictHighlight
      ? new Set(findConflicts(userGrid, size))
      : new Set();

    boardEl.style.setProperty('--grid-size', String(size));
    boardEl.innerHTML = '';

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        const isClue = clues[idx] > 0;
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'sudoku-cell';
        if (isClue) cell.classList.add('is-clue');
        if (idx === selectedIdx) cell.classList.add('is-selected');
        if (conflicts.has(idx) || wrongCells.has(idx)) cell.classList.add('is-error');

        if ((c + 1) % boxCols === 0 && c < size - 1) cell.classList.add('box-right');
        if ((r + 1) % boxRows === 0 && r < size - 1) cell.classList.add('box-bottom');

        cell.textContent = userGrid[idx] > 0 ? String(userGrid[idx]) : '';
        cell.setAttribute('aria-label', `第${r + 1}行第${c + 1}列`);
        cell.addEventListener('click', () => {
          selectedIdx = idx;
          renderBoard();
        });
        boardEl.appendChild(cell);
      }
    }
  }

  function enterDigit(val) {
    if (paused || selectedIdx < 0) return;
    if (clues[selectedIdx] > 0) return;
    wrongCells.clear();
    userGrid[selectedIdx] = val;
    setFeedback('');
    renderBoard();
  }

  function loadNewGame() {
    currentSeed = randomSeedCode();
    const generated = generatePuzzle(size, difficulty, currentSeed);
    clues = [...generated.puzzle];
    userGrid = [...generated.puzzle];
    solution = [...generated.solution];
    selectedIdx = userGrid.findIndex((v) => v === 0);
    elapsed = 0;
    paused = false;
    wrongCells.clear();
    pauseMaskEl.hidden = true;
    pauseBtn.textContent = '暂停';
    timerEl.textContent = '00:00:00';
    setFeedback('');
    updateShareUrl();
    renderNumPad();
    renderBoard();
    startTimer();
  }

  function loadFromShare(share) {
    if (!share) return false;
    if (share.type === 'short') {
      const parsed = decodeShortShare(share.value);
      if (!parsed) return false;
      size = parsed.size;
      difficulty = parsed.difficulty;
      currentSeed = parsed.seedCode;
      sizeEl.value = String(size);
      diffEl.value = difficulty;
      const generated = generatePuzzle(size, difficulty, currentSeed);
      clues = [...generated.puzzle];
      userGrid = [...generated.puzzle];
      solution = [...generated.solution];
      selectedIdx = userGrid.findIndex((v) => v === 0);
      elapsed = 0;
      paused = false;
      wrongCells.clear();
      pauseMaskEl.hidden = true;
      pauseBtn.textContent = '暂停';
      timerEl.textContent = '00:00:00';
      setFeedback('已通过短链接载入题目。', 'info');
      updateShareUrl();
      renderNumPad();
      renderBoard();
      startTimer();
      return true;
    }

    const decoded = decodePuzzle(share.value);
    if (!decoded) return false;
    const solved = solveSudoku(decoded.puzzle, decoded.size, 1, false);
    if (solved.solutions.length === 0) return false;
    size = decoded.size;
    sizeEl.value = String(size);
    clues = [...decoded.puzzle];
    userGrid = [...decoded.puzzle];
    solution = [...solved.solutions[0]];
    selectedIdx = userGrid.findIndex((v) => v === 0);
    elapsed = 0;
    paused = false;
    wrongCells.clear();
    pauseMaskEl.hidden = true;
    pauseBtn.textContent = '暂停';
    timerEl.textContent = '00:00:00';
    setFeedback('已从分享链接载入题目。', 'info');
    shareUrlEl.value = window.location.href;
    renderNumPad();
    renderBoard();
    startTimer();
    return true;
  }

  sizeEl.value = String(size);
  diffEl.value = difficulty;

  sizeEl.addEventListener('change', () => {
    size = Number(sizeEl.value);
    loadNewGame();
  });

  diffEl.addEventListener('change', () => {
    difficulty = diffEl.value;
    loadNewGame();
  });

  newBtn.addEventListener('click', loadNewGame);

  function togglePause() {
    paused = !paused;
    pauseMaskEl.hidden = !paused;
    pauseBtn.textContent = paused ? '继续' : '暂停';
  }
  pauseBtn.addEventListener('click', togglePause);
  resumeBtn.addEventListener('click', togglePause);

  clearBtn.addEventListener('click', () => {
    userGrid = [...clues];
    wrongCells.clear();
    setFeedback('已清空您填写的数字。', 'info');
    renderBoard();
  });

  answerBtn.addEventListener('click', () => {
    userGrid = [...solution];
    wrongCells.clear();
    paused = true;
    pauseMaskEl.hidden = true;
    pauseBtn.textContent = '继续';
    setFeedback('已展示标准答案。', 'info');
    renderBoard();
  });

  submitBtn.addEventListener('click', () => {
    wrongCells.clear();
    const emptyCount = userGrid.filter((v) => v === 0).length;
    if (emptyCount > 0) {
      setFeedback(`还有 ${emptyCount} 个空格未填写，请完成后再提交。`, 'error');
      return;
    }
    if (isGridSolved(userGrid, size)) {
      paused = true;
      setFeedback(`恭喜通关！最终用时 ${formatElapsed(elapsed)}。`, 'success');
      renderBoard();
      return;
    }
    const conflicts = findConflicts(userGrid, size);
    conflicts.forEach((i) => wrongCells.add(i));
    setFeedback('盘面存在冲突，已标红错误格子，请检查修正。', 'error');
    renderBoard();
  });

  copyUrlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(shareUrlEl.value);
      setFeedback('题目分享链接已复制到剪贴板！', 'success');
    } catch {
      shareUrlEl.select();
      setFeedback('请手动复制输入框中的链接。', 'info');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (container.hidden || paused) return;
    const active = document.activeElement;
    if (
      active &&
      (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')
    ) {
      return;
    }
    if (selectedIdx < 0) return;

    if (e.key >= '1' && e.key <= String(size)) {
      enterDigit(Number(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      enterDigit(0);
    } else if (e.key === 'ArrowRight') {
      selectedIdx = (selectedIdx + 1) % (size * size);
      renderBoard();
    } else if (e.key === 'ArrowLeft') {
      selectedIdx = (selectedIdx - 1 + size * size) % (size * size);
      renderBoard();
    } else if (e.key === 'ArrowDown') {
      selectedIdx = (selectedIdx + size) % (size * size);
      renderBoard();
    } else if (e.key === 'ArrowUp') {
      selectedIdx = (selectedIdx - size + size * size) % (size * size);
      renderBoard();
    }
  });

  if (!initialShare || !loadFromShare(initialShare)) {
    loadNewGame();
  }

  return {
    refreshFromSettings: () => {
      renderBoard();
    },
  };
}
