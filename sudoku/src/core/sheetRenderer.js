/**
 * 功能介绍：数独打印题单与答案页 Canvas 渲染器，严格按标准 A4 纵向比例（1240×1754）进行紧凑排版，支持每页 4 题（2x2）或 9 题（3x3）。
 * 通过缩小外边距与题间空白间隙，最大化单题盘面清晰度，并同步用于 A4 纸张打印与高清 PNG 下载。
 * 使用方法：调用 `renderSheetCanvas` 生成题目页或答案页 Canvas，再调用 `downloadCanvasPng` 下载 PNG 图片或通过打印区域输出单页 A4。
 */

import { DIFFICULTY_META, GRID_SPECS } from './sudokuEngine.js';

export function renderSheetCanvas(puzzles, options) {
  const canvas = document.createElement('canvas');
  const width = 1240;
  const height = 1754;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const marginX = 48;
  const topY = 36;

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  const titleSuffix = options.isAnswerSheet ? '（参考答案）' : '';
  ctx.fillText(`${options.title || '数独练习题单'}${titleSuffix}`, marginX, topY + 26);

  if (options.showNameLine && !options.isAnswerSheet) {
    ctx.font = '20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillStyle = '#374151';
    ctx.textAlign = 'right';
    ctx.fillText('姓名：________________   日期：__________', width - marginX, topY + 26);
    ctx.textAlign = 'left';
  }

  ctx.strokeStyle = '#d1d5db';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, topY + 44);
  ctx.lineTo(width - marginX, topY + 44);
  ctx.stroke();

  const cols = options.countPerPage === 4 ? 2 : 3;
  const rows = cols;
  const gridTop = topY + 66;
  const footerReserve = 48;
  const availableW = width - marginX * 2;
  const availableH = height - gridTop - footerReserve;

  // 横向拉开适度空隙，纵向将剩余空间均匀分配为行间距，消除上下大片空白
  const gapX = cols === 2 ? 52 : 34;
  const headerH = cols === 2 ? 34 : 30;
  const minGapY = cols === 2 ? 64 : 46;

  const cellBlockW = (availableW - gapX * (cols - 1)) / cols;
  const cellBlockH = (availableH - minGapY * (rows - 1)) / rows;
  const boardSize = Math.floor(Math.min(cellBlockW, cellBlockH - headerH));

  const freeH = Math.max(0, availableH - rows * (boardSize + headerH));
  const topPad = Math.min(24, Math.max(10, Math.round(freeH * 0.12)));
  const gapY = rows > 1 ? Math.max(minGapY, Math.round((freeH - topPad * 2) / (rows - 1))) : 0;

  const totalGridW = cols * boardSize + (cols - 1) * gapX;
  const startX = Math.round((width - totalGridW) / 2);
  const startY = gridTop + topPad;
  const startQuestionIndex = options.startQuestionIndex ?? 1;

  puzzles.slice(0, options.countPerPage).forEach((item, index) => {
    const r = Math.floor(index / cols);
    const c = index % cols;
    const blockX = startX + c * (boardSize + gapX);
    const blockY = startY + r * (boardSize + headerH + gapY);

    drawSingleBoard(
      ctx,
      item,
      startQuestionIndex + index,
      blockX,
      blockY,
      boardSize,
      headerH,
      Boolean(options.isAnswerSheet)
    );
  });

  ctx.fillStyle = '#9ca3af';
  ctx.font = '15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  const modeLabel = options.isAnswerSheet ? '答案页' : '练习页';
  const pageIndex = options.pageIndex ?? 1;
  const totalPages = options.totalPages ?? 1;
  ctx.fillText(
    `第 ${pageIndex} / ${totalPages} 页 · ${modeLabel} · 本页 ${Math.min(puzzles.length, options.countPerPage)} 题`,
    width / 2,
    height - 18
  );
  ctx.textAlign = 'left';

  return canvas;
}

function drawSingleBoard(ctx, item, indexNum, x, y, boardSize, headerH, isAnswerSheet) {
  const { size, boxRows, boxCols } = GRID_SPECS[item.size];
  const diff = DIFFICULTY_META[item.difficulty];

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 19px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(`第 ${indexNum} 题 (${size}×${size})`, x, y + 20);

  const meterText = `${diff.label} `;
  ctx.font = '15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillStyle = '#4b5563';
  const boxSize = 10;
  const boxGap = 3;
  const meterW = 5 * boxSize + 4 * boxGap;
  const textW = ctx.measureText(meterText).width;
  const startMeterX = x + boardSize - meterW - textW;
  ctx.fillText(meterText, startMeterX, y + 19);

  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < diff.level ? '#4f46e5' : '#e5e7eb';
    ctx.fillRect(startMeterX + textW + i * (boxSize + boxGap), y + 9, boxSize, boxSize);
  }

  const boardY = y + headerH;
  const cell = boardSize / size;

  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 1.2;
  for (let i = 0; i <= size; i++) {
    const posX = x + i * cell;
    const posY = boardY + i * cell;
    ctx.beginPath();
    ctx.moveTo(posX, boardY);
    ctx.lineTo(posX, boardY + boardSize);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, posY);
    ctx.lineTo(x + boardSize, posY);
    ctx.stroke();
  }

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 3;
  for (let r = 0; r <= size; r += boxRows) {
    const posY = boardY + r * cell;
    ctx.beginPath();
    ctx.moveTo(x, posY);
    ctx.lineTo(x + boardSize, posY);
    ctx.stroke();
  }
  for (let c = 0; c <= size; c += boxCols) {
    const posX = x + c * cell;
    ctx.beginPath();
    ctx.moveTo(posX, boardY);
    ctx.lineTo(posX, boardY + boardSize);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = Math.round(cell * 0.56);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const clueVal = item.puzzle[idx];
      const solVal = item.solution[idx];
      const cx = x + c * cell + cell / 2;
      const cy = boardY + r * cell + cell / 2 + 1;

      if (clueVal > 0) {
        ctx.fillStyle = '#111827';
        ctx.font = `bold ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.fillText(String(clueVal), cx, cy);
      } else if (isAnswerSheet && solVal > 0) {
        ctx.fillStyle = '#4f46e5';
        ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
        ctx.fillText(String(solVal), cx, cy);
      }
    }
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

export function downloadCanvasPng(canvas, filename) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
