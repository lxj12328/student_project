/**
 * 功能介绍：「数独求解器」视图模块，支持 4x4/6x6/8x8/9x9 规格，提供数字键盘点选填数、键盘直填、字符串批量导入与 V1 浏览器端图片 OCR 识题。
 * 点击「解题」后，原题已知数字保持深色，求解填出的数字以蓝色显示，并对冲突、无解或多解情况给出清晰提示。
 * 使用方法：由 main.js 挂载到 #view-solver，点击任意格后使用数字键盘或物理键盘输入，再点击「解题」即可求解。
 */

import { GRID_SPECS, parseGridString, solveSudoku } from '../core/sudokuEngine.js';
import { recognizeSudokuFromImage } from '../core/ocrReader.js';

export function mountSolverView(container, getSettings) {
  let size = getSettings().defaultSize;
  let clueGrid = new Array(size * size).fill(0);
  let displayGrid = new Array(size * size).fill(0);
  let solvedMask = new Array(size * size).fill(false);
  let errorCells = new Set();
  let selectedIdx = 0;

  container.innerHTML = `
    <div class="card toolbar-card">
      <div class="controls-row">
        <label class="field">
          <span>类型</span>
          <select id="solverSize">
            ${[4, 6, 8, 9]
              .map((s) => `<option value="${s}">${GRID_SPECS[s].label}</option>`)
              .join('')}
          </select>
        </label>
        <button id="solverOcrOpenBtn" class="btn btn-accent" type="button">图片读题 (V1 OCR)</button>
      </div>

      <div class="actions-row">
        <button id="solverClearBtn" class="btn btn-secondary" type="button">清空</button>
        <button id="solverSolveBtn" class="btn btn-primary" type="button">解题</button>
      </div>
    </div>

    <div class="play-layout">
      <div class="card board-card">
        <div class="board-stage">
          <div id="solverBoard" class="sudoku-board solver-board" role="grid"></div>
        </div>
        <div id="solverFeedback" class="feedback-bar" aria-live="polite"></div>
      </div>

      <div class="side-panel">
        <div class="card">
          <h3 class="panel-title">数字键盘</h3>
          <div id="solverNumPad" class="num-pad"></div>
          <p class="hint-text">提示：点击任意空格后使用上方数字键或物理键盘填入，方向键可移动选中格，Backspace 清除。</p>
        </div>

        <div class="card">
          <h3 class="panel-title">批量导入数据</h3>
          <textarea
            id="solverImportText"
            rows="4"
            placeholder="输入连续数字（0 或 . 代表空格），例如 4×4 输入 16 位，9×9 输入 81 位"
          ></textarea>
          <div class="import-actions">
            <button id="solverApplyImport" class="btn btn-outline" type="button">应用到盘面</button>
          </div>
          <p class="hint-text">提示：解题后原题数字为<strong>深黑色</strong>，求解填充的数字为<strong class="blue-text">蓝色</strong>。</p>
        </div>
      </div>
    </div>

    <div id="ocrModalBackdrop" class="modal-backdrop" hidden>
      <div class="modal-dialog ocr-dialog" role="dialog" aria-modal="true" aria-labelledby="ocrTitle">
        <div class="modal-header">
          <h3 id="ocrTitle">图片读题（浏览器本地 V1 OCR）</h3>
          <button id="ocrCloseBtn" class="btn btn-outline btn-sm" type="button">关闭</button>
        </div>
        <div class="modal-body">
          <div class="ocr-upload-row">
            <label class="btn btn-secondary file-btn">
              本地上传图片
              <input id="ocrFileInput" type="file" accept="image/*" hidden />
            </label>
            <label class="btn btn-outline file-btn">
              拍照上传
              <input id="ocrCameraInput" type="file" accept="image/*" capture="environment" hidden />
            </label>
            <span class="hint-text">纯本地处理，不上传图片；拖动滑块对齐网格后点击识别</span>
          </div>

          <div id="ocrWorkspace" class="ocr-workspace" hidden>
            <div class="ocr-canvas-box">
              <canvas id="ocrPreviewCanvas"></canvas>
            </div>
            <div class="ocr-sliders">
              <label>左边界 <input id="cropLeft" type="range" min="0" max="45" value="5" /></label>
              <label>上边界 <input id="cropTop" type="range" min="0" max="45" value="5" /></label>
              <label>宽度(%) <input id="cropWidth" type="range" min="20" max="100" value="90" /></label>
              <label>高度(%) <input id="cropHeight" type="range" min="20" max="100" value="90" /></label>
            </div>
          </div>

          <div id="ocrProgressWrap" class="ocr-progress" hidden>
            <div class="progress-track"><div id="ocrProgressBar" class="progress-fill"></div></div>
            <span id="ocrProgressText">准备识别…</span>
          </div>
        </div>
        <div class="modal-footer">
          <button id="ocrRunBtn" class="btn btn-primary" type="button" disabled>开始识别并填入盘面</button>
        </div>
      </div>
    </div>
  `;

  const sizeEl = container.querySelector('#solverSize');
  const boardEl = container.querySelector('#solverBoard');
  const numPadEl = container.querySelector('#solverNumPad');
  const feedbackEl = container.querySelector('#solverFeedback');
  const clearBtn = container.querySelector('#solverClearBtn');
  const solveBtn = container.querySelector('#solverSolveBtn');
  const importTextEl = container.querySelector('#solverImportText');
  const applyImportBtn = container.querySelector('#solverApplyImport');

  const ocrOpenBtn = container.querySelector('#solverOcrOpenBtn');
  const ocrModal = container.querySelector('#ocrModalBackdrop');
  const ocrCloseBtn = container.querySelector('#ocrCloseBtn');
  const ocrFileInput = container.querySelector('#ocrFileInput');
  const ocrCameraInput = container.querySelector('#ocrCameraInput');
  const ocrWorkspace = container.querySelector('#ocrWorkspace');
  const ocrPreviewCanvas = container.querySelector('#ocrPreviewCanvas');
  const cropLeftEl = container.querySelector('#cropLeft');
  const cropTopEl = container.querySelector('#cropTop');
  const cropWidthEl = container.querySelector('#cropWidth');
  const cropHeightEl = container.querySelector('#cropHeight');
  const ocrProgressWrap = container.querySelector('#ocrProgressWrap');
  const ocrProgressBar = container.querySelector('#ocrProgressBar');
  const ocrProgressText = container.querySelector('#ocrProgressText');
  const ocrRunBtn = container.querySelector('#ocrRunBtn');

  let loadedOcrImg = null;

  sizeEl.value = String(size);

  function setFeedback(msg, tone = 'info') {
    feedbackEl.textContent = msg;
    feedbackEl.className = `feedback-bar ${msg ? `tone-${tone}` : ''}`;
  }

  function enterDigit(val) {
    if (selectedIdx < 0 || selectedIdx >= size * size) return;
    clueGrid[selectedIdx] = val;
    displayGrid[selectedIdx] = val;
    solvedMask[selectedIdx] = false;
    errorCells.clear();
    setFeedback('');
    renderBoard();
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

  function resetGrids(newSize) {
    size = newSize;
    clueGrid = new Array(size * size).fill(0);
    displayGrid = new Array(size * size).fill(0);
    solvedMask = new Array(size * size).fill(false);
    errorCells.clear();
    selectedIdx = 0;
    setFeedback('');
    renderNumPad();
    renderBoard();
  }

  function renderBoard() {
    const { boxRows, boxCols } = GRID_SPECS[size];
    boardEl.style.setProperty('--grid-size', String(size));
    boardEl.innerHTML = '';

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'sudoku-cell';

        if (solvedMask[idx]) {
          cell.classList.add('is-solved');
        } else if (clueGrid[idx] > 0) {
          cell.classList.add('solver-clue');
        }
        if (idx === selectedIdx) cell.classList.add('is-selected');
        if (errorCells.has(idx)) cell.classList.add('is-error');
        if ((c + 1) % boxCols === 0 && c < size - 1) cell.classList.add('box-right');
        if ((r + 1) % boxRows === 0 && r < size - 1) cell.classList.add('box-bottom');

        cell.textContent = displayGrid[idx] > 0 ? String(displayGrid[idx]) : '';
        cell.setAttribute('aria-label', `求解器第${r + 1}行第${c + 1}列`);
        cell.addEventListener('click', () => {
          selectedIdx = idx;
          renderBoard();
        });

        boardEl.appendChild(cell);
      }
    }
  }

  sizeEl.addEventListener('change', () => {
    resetGrids(Number(sizeEl.value));
  });

  clearBtn.addEventListener('click', () => {
    resetGrids(size);
  });

  applyImportBtn.addEventListener('click', () => {
    const parsed = parseGridString(importTextEl.value, size);
    if (!parsed.ok) {
      setFeedback(parsed.error, 'error');
      return;
    }
    clueGrid = [...parsed.grid];
    displayGrid = [...parsed.grid];
    solvedMask.fill(false);
    errorCells.clear();
    setFeedback('已成功导入盘面数据，点击「解题」即可求解。', 'success');
    renderBoard();
  });

  solveBtn.addEventListener('click', () => {
    errorCells.clear();
    const res = solveSudoku(clueGrid, size, 2, false);
    if (res.status === 'conflict' || res.status === 'invalid') {
      res.conflictCells.forEach((i) => errorCells.add(i));
      setFeedback(res.message, 'error');
      renderBoard();
      return;
    }
    if (res.status === 'unsolvable') {
      setFeedback(res.message, 'error');
      return;
    }

    const solved = res.solutions[0];
    for (let i = 0; i < solved.length; i++) {
      displayGrid[i] = solved[i];
      solvedMask[i] = clueGrid[i] === 0 && solved[i] > 0;
    }
    setFeedback(res.message, 'success');
    renderBoard();
  });

  document.addEventListener('keydown', (e) => {
    if (container.hidden || !ocrModal.hidden) return;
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

  function getCropRect(img) {
    const leftPct = Number(cropLeftEl.value) / 100;
    const topPct = Number(cropTopEl.value) / 100;
    const wPct = Math.min(Number(cropWidthEl.value) / 100, 1 - leftPct);
    const hPct = Math.min(Number(cropHeightEl.value) / 100, 1 - topPct);
    return {
      x: img.naturalWidth * leftPct,
      y: img.naturalHeight * topPct,
      width: Math.max(20, img.naturalWidth * wPct),
      height: Math.max(20, img.naturalHeight * hPct),
    };
  }

  function drawOcrPreview() {
    if (!loadedOcrImg) return;
    const maxW = 460;
    const scale = Math.min(1, maxW / loadedOcrImg.naturalWidth);
    const cw = Math.round(loadedOcrImg.naturalWidth * scale);
    const ch = Math.round(loadedOcrImg.naturalHeight * scale);
    ocrPreviewCanvas.width = cw;
    ocrPreviewCanvas.height = ch;

    const ctx = ocrPreviewCanvas.getContext('2d');
    ctx.drawImage(loadedOcrImg, 0, 0, cw, ch);

    const crop = getCropRect(loadedOcrImg);
    const rx = crop.x * scale;
    const ry = crop.y * scale;
    const rw = crop.width * scale;
    const rh = crop.height * scale;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 0, cw, ry);
    ctx.fillRect(0, ry + rh, cw, ch - (ry + rh));
    ctx.fillRect(0, ry, rx, rh);
    ctx.fillRect(rx + rw, ry, cw - (rx + rw), rh);

    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, rw, rh);

    ctx.strokeStyle = 'rgba(79, 70, 229, 0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < size; i++) {
      const gx = rx + (rw / size) * i;
      const gy = ry + (rh / size) * i;
      ctx.beginPath();
      ctx.moveTo(gx, ry);
      ctx.lineTo(gx, ry + rh);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rx, gy);
      ctx.lineTo(rx + rw, gy);
      ctx.stroke();
    }
  }

  function handleOcrFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        loadedOcrImg = img;
        ocrWorkspace.hidden = false;
        ocrRunBtn.disabled = false;
        drawOcrPreview();
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  ocrOpenBtn.addEventListener('click', () => {
    ocrModal.hidden = false;
  });
  ocrCloseBtn.addEventListener('click', () => {
    ocrModal.hidden = true;
  });
  ocrFileInput.addEventListener('change', () => handleOcrFile(ocrFileInput.files?.[0]));
  ocrCameraInput.addEventListener('change', () => handleOcrFile(ocrCameraInput.files?.[0]));

  [cropLeftEl, cropTopEl, cropWidthEl, cropHeightEl].forEach((el) => {
    el.addEventListener('input', drawOcrPreview);
  });

  ocrRunBtn.addEventListener('click', async () => {
    if (!loadedOcrImg) return;
    ocrRunBtn.disabled = true;
    ocrProgressWrap.hidden = false;
    ocrProgressBar.style.width = '0%';
    ocrProgressText.textContent = '正在识别单元格…';

    try {
      const crop = getCropRect(loadedOcrImg);
      const res = await recognizeSudokuFromImage(loadedOcrImg, crop, size, (done, total) => {
        const pct = Math.round((done / total) * 100);
        ocrProgressBar.style.width = `${pct}%`;
        ocrProgressText.textContent = `正在识别单元格 ${done}/${total} (${pct}%)`;
      });

      clueGrid = [...res.grid];
      displayGrid = [...res.grid];
      solvedMask.fill(false);
      errorCells.clear();
      renderBoard();
      ocrModal.hidden = true;
      setFeedback(
        `图片 OCR 识别完成：共识别出 ${res.recognizedCount} 个数字，请核对后点击「解题」。`,
        'success'
      );
    } catch (err) {
      setFeedback(
        `图片识别失败：${err instanceof Error ? err.message : '请检查图片清晰度'}`,
        'error'
      );
    } finally {
      ocrRunBtn.disabled = false;
      ocrProgressWrap.hidden = true;
    }
  });

  renderNumPad();
  renderBoard();
}
