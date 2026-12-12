/**
 * 功能介绍：「数独题下载」视图模块，支持 4x4/6x6/8x8/9x9 规格、5 级难度、每页 4 题或 9 题排版。
 * 内置「下载答案页」开关，开启后同步渲染参考答案页并支持单独下载答案 PNG 或一并打印。
 * 使用方法：由 main.js 挂载到 #view-download，用户可调整参数后点击「换题」「打印」或「下载 PNG」。
 */

import { DIFFICULTY_META, GRID_SPECS, generatePuzzle } from '../core/sudokuEngine.js';
import { downloadCanvasPng, renderSheetCanvas } from '../core/sheetRenderer.js';

export function mountDownloadView(container, getSettings) {
  const initial = getSettings();
  let size = initial.defaultSize;
  let difficulty = initial.defaultDifficulty;
  let countPerPage = 4;
  let includeAnswerSheet = initial.includeAnswerSheet;
  let puzzles = [];
  let puzzleCanvas = null;
  let answerCanvas = null;

  container.innerHTML = `
    <div class="card toolbar-card no-print">
      <div class="controls-row">
        <label class="field">
          <span>类型</span>
          <select id="dlSize">
            ${[4, 6, 8, 9]
              .map((s) => `<option value="${s}">${GRID_SPECS[s].label}</option>`)
              .join('')}
          </select>
        </label>

        <label class="field">
          <span>难度</span>
          <select id="dlDifficulty">
            ${Object.keys(DIFFICULTY_META)
              .map((d) => `<option value="${d}">${DIFFICULTY_META[d].label}</option>`)
              .join('')}
          </select>
        </label>

        <label class="field">
          <span>每页题数</span>
          <select id="dlCount">
            <option value="4">4 题（2×2）</option>
            <option value="9">9 题（3×3）</option>
          </select>
        </label>

        <label class="toggle-field" title="开启后同步生成对应的参考答案页，方便练习后核对答案">
          <input id="dlIncludeAnswer" type="checkbox" />
          <span>下载答案页</span>
        </label>
      </div>

      <div class="actions-row">
        <button id="dlRegenerate" class="btn btn-secondary" type="button">换题</button>
        <button id="dlPrint" class="btn btn-secondary" type="button">打印</button>
        <button id="dlDownloadPuzzle" class="btn btn-primary" type="button">下载题目 PNG</button>
        <button id="dlDownloadAnswer" class="btn btn-accent" type="button" hidden>下载答案 PNG</button>
      </div>
    </div>

    <div class="sheets-preview no-print">
      <div class="sheet-card">
        <div class="sheet-card-header">
          <h3>题目页预览（A4 排版）</h3>
          <span id="dlStatusBadge" class="pill">就绪</span>
        </div>
        <div id="dlPuzzlePreview" class="canvas-wrap"></div>
      </div>

      <div id="dlAnswerCard" class="sheet-card" hidden>
        <div class="sheet-card-header">
          <h3>答案页预览</h3>
          <span class="pill pill-blue">参考答案</span>
        </div>
        <div id="dlAnswerPreview" class="canvas-wrap"></div>
      </div>
    </div>
  `;

  const sizeEl = container.querySelector('#dlSize');
  const diffEl = container.querySelector('#dlDifficulty');
  const countEl = container.querySelector('#dlCount');
  const answerToggleEl = container.querySelector('#dlIncludeAnswer');
  const regenBtn = container.querySelector('#dlRegenerate');
  const printBtn = container.querySelector('#dlPrint');
  const dlPuzzleBtn = container.querySelector('#dlDownloadPuzzle');
  const dlAnswerBtn = container.querySelector('#dlDownloadAnswer');
  const puzzlePreview = container.querySelector('#dlPuzzlePreview');
  const answerPreview = container.querySelector('#dlAnswerPreview');
  const answerCard = container.querySelector('#dlAnswerCard');
  const statusBadge = container.querySelector('#dlStatusBadge');

  sizeEl.value = String(size);
  diffEl.value = difficulty;
  countEl.value = String(countPerPage);
  answerToggleEl.checked = includeAnswerSheet;

  function renderSheetsOnly() {
    const settings = getSettings();
    puzzleCanvas = renderSheetCanvas(puzzles, {
      title: settings.sheetTitle,
      showNameLine: settings.showNameLine,
      countPerPage,
      isAnswerSheet: false,
    });
    puzzlePreview.innerHTML = '';
    const pImg = document.createElement('img');
    pImg.alt = '数独题目页预览';
    pImg.src = puzzleCanvas.toDataURL('image/png');
    puzzlePreview.appendChild(pImg);

    dlAnswerBtn.hidden = !includeAnswerSheet;
    answerCard.hidden = !includeAnswerSheet;

    if (includeAnswerSheet) {
      answerCanvas = renderSheetCanvas(puzzles, {
        title: settings.sheetTitle,
        showNameLine: false,
        countPerPage,
        isAnswerSheet: true,
      });
      answerPreview.innerHTML = '';
      const aImg = document.createElement('img');
      aImg.alt = '数独答案页预览';
      aImg.src = answerCanvas.toDataURL('image/png');
      answerPreview.appendChild(aImg);
    } else {
      answerCanvas = null;
      answerPreview.innerHTML = '';
    }
  }

  function regenerate() {
    statusBadge.textContent = '生成中…';
    const next = [];
    for (let i = 0; i < countPerPage; i++) {
      next.push(generatePuzzle(size, difficulty));
    }
    puzzles = next;
    renderSheetsOnly();
    statusBadge.textContent = `${size}×${size} · ${DIFFICULTY_META[difficulty].label} · ${countPerPage} 题`;
  }

  sizeEl.addEventListener('change', () => {
    size = Number(sizeEl.value);
    regenerate();
  });

  diffEl.addEventListener('change', () => {
    difficulty = diffEl.value;
    regenerate();
  });

  countEl.addEventListener('change', () => {
    countPerPage = Number(countEl.value) === 9 ? 9 : 4;
    regenerate();
  });

  answerToggleEl.addEventListener('change', () => {
    includeAnswerSheet = answerToggleEl.checked;
    renderSheetsOnly();
  });

  regenBtn.addEventListener('click', regenerate);

  dlPuzzleBtn.addEventListener('click', () => {
    if (!puzzleCanvas) return;
    downloadCanvasPng(puzzleCanvas, `sudoku-${size}x${size}-${difficulty}-${countPerPage}p.png`);
  });

  dlAnswerBtn.addEventListener('click', () => {
    if (!answerCanvas) return;
    downloadCanvasPng(answerCanvas, `sudoku-${size}x${size}-${difficulty}-${countPerPage}p-answer.png`);
  });

  printBtn.addEventListener('click', () => {
    const printArea = document.getElementById('printArea');
    if (!printArea || !puzzleCanvas) return;
    printArea.innerHTML = '';

    const pPage = document.createElement('img');
    pPage.src = puzzleCanvas.toDataURL('image/png');
    pPage.className = 'print-sheet-img';
    printArea.appendChild(pPage);

    if (includeAnswerSheet && answerCanvas) {
      const aPage = document.createElement('img');
      aPage.src = answerCanvas.toDataURL('image/png');
      aPage.className = 'print-sheet-img';
      printArea.appendChild(aPage);
    }

    window.print();
  });

  regenerate();

  return {
    refreshFromSettings: () => {
      renderSheetsOnly();
    },
  };
}
