/**
 * 功能介绍：「数独题下载」视图模块，支持 4x4/6x6/8x8/9x9 规格、5 级难度、每页 4 题或 9 题，以及一次生成多张 A4 纸（1–10 页）。
 * 内置「下载答案页」开关，支持翻页预览、一键打印全套多页 A4 题单与答案页，以及单页或批量下载 PNG 图片。
 * 使用方法：由 main.js 挂载到 #view-download，调整规格/难度/页数后点击「换题」「打印」或「下载 PNG」。
 */

import { DIFFICULTY_META, GRID_SPECS, generatePuzzle } from '../core/sudokuEngine.js';
import { downloadCanvasPng, renderSheetCanvas } from '../core/sheetRenderer.js';

export function mountDownloadView(container, getSettings) {
  const initial = getSettings();
  let size = initial.defaultSize;
  let difficulty = initial.defaultDifficulty;
  let countPerPage = 4;
  let pageCount = 1;
  let currentPage = 0;
  let includeAnswerSheet = initial.includeAnswerSheet;
  let pagesPuzzles = [];
  let puzzleCanvases = [];
  let answerCanvases = [];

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

        <label class="field">
          <span>页数</span>
          <select id="dlPages">
            <option value="1">1 页</option>
            <option value="2">2 页</option>
            <option value="3">3 页</option>
            <option value="5">5 页</option>
            <option value="10">10 页</option>
          </select>
        </label>

        <label class="toggle-field" title="开启后同步生成对应的参考答案页，方便练习后核对答案">
          <input id="dlIncludeAnswer" type="checkbox" />
          <span>下载答案页</span>
        </label>
      </div>

      <div class="actions-row">
        <button id="dlRegenerate" class="btn btn-secondary" type="button">换题</button>
        <button id="dlPrint" class="btn btn-secondary" type="button">打印全部</button>
        <button id="dlDownloadPuzzle" class="btn btn-primary" type="button">下载题目 PNG</button>
        <button id="dlDownloadAllPuzzles" class="btn btn-primary" type="button" hidden>下载全部题目</button>
        <button id="dlDownloadAnswer" class="btn btn-accent" type="button" hidden>下载答案 PNG</button>
        <button id="dlDownloadAllAnswers" class="btn btn-accent" type="button" hidden>下载全部答案</button>
      </div>
    </div>

    <div id="dlPagerBar" class="card pager-bar no-print" hidden>
      <button id="dlPrevPage" class="btn btn-outline btn-sm" type="button">← 上一页</button>
      <span id="dlPageIndicator" class="page-indicator">第 1 / 1 页</span>
      <button id="dlNextPage" class="btn btn-outline btn-sm" type="button">下一页 →</button>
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
  const pagesEl = container.querySelector('#dlPages');
  const answerToggleEl = container.querySelector('#dlIncludeAnswer');
  const regenBtn = container.querySelector('#dlRegenerate');
  const printBtn = container.querySelector('#dlPrint');
  const dlPuzzleBtn = container.querySelector('#dlDownloadPuzzle');
  const dlAllPuzzlesBtn = container.querySelector('#dlDownloadAllPuzzles');
  const dlAnswerBtn = container.querySelector('#dlDownloadAnswer');
  const dlAllAnswersBtn = container.querySelector('#dlDownloadAllAnswers');
  const pagerBar = container.querySelector('#dlPagerBar');
  const prevPageBtn = container.querySelector('#dlPrevPage');
  const nextPageBtn = container.querySelector('#dlNextPage');
  const pageIndicator = container.querySelector('#dlPageIndicator');
  const puzzlePreview = container.querySelector('#dlPuzzlePreview');
  const answerPreview = container.querySelector('#dlAnswerPreview');
  const answerCard = container.querySelector('#dlAnswerCard');
  const statusBadge = container.querySelector('#dlStatusBadge');

  sizeEl.value = String(size);
  diffEl.value = difficulty;
  countEl.value = String(countPerPage);
  pagesEl.value = String(pageCount);
  answerToggleEl.checked = includeAnswerSheet;

  function renderAllCanvases() {
    const settings = getSettings();
    puzzleCanvases = pagesPuzzles.map((pageItems, idx) =>
      renderSheetCanvas(pageItems, {
        title: settings.sheetTitle,
        showNameLine: settings.showNameLine,
        headerFields: settings.headerFields,
        countPerPage,
        isAnswerSheet: false,
        pageIndex: idx + 1,
        totalPages: pageCount,
        startQuestionIndex: idx * countPerPage + 1,
      })
    );

    if (includeAnswerSheet) {
      answerCanvases = pagesPuzzles.map((pageItems, idx) =>
        renderSheetCanvas(pageItems, {
          title: settings.sheetTitle,
          showNameLine: false,
          countPerPage,
          isAnswerSheet: true,
          pageIndex: idx + 1,
          totalPages: pageCount,
          startQuestionIndex: idx * countPerPage + 1,
        })
      );
    } else {
      answerCanvases = [];
    }
  }

  function renderVisiblePage() {
    if (currentPage >= pageCount) currentPage = pageCount - 1;
    if (currentPage < 0) currentPage = 0;

    const pCanvas = puzzleCanvases[currentPage];
    puzzlePreview.innerHTML = '';
    if (pCanvas) {
      const pImg = document.createElement('img');
      pImg.alt = '数独题目页预览';
      pImg.src = pCanvas.toDataURL('image/png');
      puzzlePreview.appendChild(pImg);
    }

    answerCard.hidden = !includeAnswerSheet;
    answerPreview.innerHTML = '';
    if (includeAnswerSheet && answerCanvases[currentPage]) {
      const aImg = document.createElement('img');
      aImg.alt = '数独答案页预览';
      aImg.src = answerCanvases[currentPage].toDataURL('image/png');
      answerPreview.appendChild(aImg);
    }

    const isMulti = pageCount > 1;
    pagerBar.hidden = !isMulti;
    pageIndicator.textContent = `第 ${currentPage + 1} / ${pageCount} 页`;
    prevPageBtn.disabled = currentPage === 0;
    nextPageBtn.disabled = currentPage === pageCount - 1;

    dlPuzzleBtn.textContent = isMulti ? '下载本页题目' : '下载题目 PNG';
    dlAllPuzzlesBtn.hidden = !isMulti;
    dlAllPuzzlesBtn.textContent = `下载全部 ${pageCount} 页题目`;

    dlAnswerBtn.hidden = !includeAnswerSheet;
    dlAnswerBtn.textContent = isMulti ? '下载本页答案' : '下载答案 PNG';
    dlAllAnswersBtn.hidden = !(includeAnswerSheet && isMulti);
    dlAllAnswersBtn.textContent = `下载全部 ${pageCount} 页答案`;
  }

  function regenerate() {
    statusBadge.textContent = '生成中…';
    const nextPages = [];
    for (let p = 0; p < pageCount; p++) {
      const items = [];
      for (let i = 0; i < countPerPage; i++) {
        items.push(generatePuzzle(size, difficulty));
      }
      nextPages.push(items);
    }
    pagesPuzzles = nextPages;
    currentPage = 0;
    renderAllCanvases();
    renderVisiblePage();
    statusBadge.textContent = `${size}×${size} · ${DIFFICULTY_META[difficulty].label} · ${countPerPage} 题 × ${pageCount} 页`;
  }

  function batchDownload(canvases, suffix) {
    canvases.forEach((canvas, idx) => {
      window.setTimeout(() => {
        downloadCanvasPng(
          canvas,
          `sudoku-${size}x${size}-${difficulty}-p${idx + 1}${suffix}.png`
        );
      }, idx * 180);
    });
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

  pagesEl.addEventListener('change', () => {
    pageCount = Math.max(1, Number(pagesEl.value) || 1);
    regenerate();
  });

  answerToggleEl.addEventListener('change', () => {
    includeAnswerSheet = answerToggleEl.checked;
    renderAllCanvases();
    renderVisiblePage();
  });

  prevPageBtn.addEventListener('click', () => {
    if (currentPage > 0) {
      currentPage--;
      renderVisiblePage();
    }
  });

  nextPageBtn.addEventListener('click', () => {
    if (currentPage < pageCount - 1) {
      currentPage++;
      renderVisiblePage();
    }
  });

  regenBtn.addEventListener('click', regenerate);

  dlPuzzleBtn.addEventListener('click', () => {
    const canvas = puzzleCanvases[currentPage];
    if (!canvas) return;
    downloadCanvasPng(
      canvas,
      `sudoku-${size}x${size}-${difficulty}-p${currentPage + 1}.png`
    );
  });

  dlAllPuzzlesBtn.addEventListener('click', () => {
    batchDownload(puzzleCanvases, '');
  });

  dlAnswerBtn.addEventListener('click', () => {
    const canvas = answerCanvases[currentPage];
    if (!canvas) return;
    downloadCanvasPng(
      canvas,
      `sudoku-${size}x${size}-${difficulty}-p${currentPage + 1}-answer.png`
    );
  });

  dlAllAnswersBtn.addEventListener('click', () => {
    batchDownload(answerCanvases, '-answer');
  });

  printBtn.addEventListener('click', async () => {
    const printArea = document.getElementById('printArea');
    if (!printArea || puzzleCanvases.length === 0) return;

    const prevText = printBtn.textContent;
    printBtn.disabled = true;
    printBtn.textContent = '准备打印…';

    try {
      printArea.innerHTML = '';
      const imgs = [];

      const appendCanvasImg = (canvas) => {
        const img = document.createElement('img');
        img.src = canvas.toDataURL('image/png');
        img.className = 'print-sheet-img';
        printArea.appendChild(img);
        imgs.push(img);
      };

      puzzleCanvases.forEach(appendCanvasImg);
      if (includeAnswerSheet && answerCanvases.length > 0) {
        answerCanvases.forEach(appendCanvasImg);
      }

      // 等待所有页面图片完成加载与异步解码，防止多页打印出现除第 1 页外空白
      await Promise.all(
        imgs.map(async (img) => {
          if (!img.complete) {
            await new Promise((resolve) => {
              img.addEventListener('load', resolve, { once: true });
              img.addEventListener('error', resolve, { once: true });
            });
          }
          if (typeof img.decode === 'function') {
            try {
              await img.decode();
            } catch {
              // ignore decode rejection if already loaded
            }
          }
        })
      );

      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );

      window.print();
    } finally {
      printBtn.disabled = false;
      printBtn.textContent = prevText;
    }
  });

  regenerate();

  return {
    refreshFromSettings: () => {
      renderAllCanvases();
      renderVisiblePage();
    },
  };
}
