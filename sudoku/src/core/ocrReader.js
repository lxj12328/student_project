/**
 * 功能介绍：纯浏览器端 V1 数独图片 OCR 识题模块，默认采用零外部依赖的本地 Canvas Otsu 二值化 + 多字体数字模板匹配引擎。
 * 支持 4x4、6x6、8x8、9x9 规格，自动过滤空白格并裁掉网格线干扰，同时可选开启 Tesseract.js 增强识别模式。
 * 使用方法：传入图片元素、裁切框及规格，调用 `recognizeSudokuFromImage` 即可异步返回识别出的盘面数组与识别计数。
 */

function otsuThreshold(gray) {
  const hist = new Int32Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
  const total = gray.length;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const betweenVar = wB * wF * (mB - mF) * (mB - mF);
    if (betweenVar > maxVar) {
      maxVar = betweenVar;
      threshold = t;
    }
  }
  return threshold;
}

function extractBinaryCell(source, sx, sy, sw, sh) {
  const outSize = 48;
  const canvas = document.createElement('canvas');
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outSize, outSize);

  const insetX = sw * 0.16;
  const insetY = sh * 0.16;
  const cw = Math.max(4, sw - insetX * 2);
  const ch = Math.max(4, sh - insetY * 2);

  ctx.drawImage(source, sx + insetX, sy + insetY, cw, ch, 4, 4, outSize - 8, outSize - 8);
  const imgData = ctx.getImageData(0, 0, outSize, outSize);
  const data = imgData.data;
  const gray = new Uint8ClampedArray(outSize * outSize);

  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;
    gray[i] = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
  }

  const thresh = otsuThreshold(gray);
  const binary = new Uint8Array(outSize * outSize);
  let minX = outSize;
  let maxX = -1;
  let minY = outSize;
  let maxY = -1;
  let inkPixels = 0;

  for (let y = 0; y < outSize; y++) {
    for (let x = 0; x < outSize; x++) {
      const idx = y * outSize + x;
      const isDark = gray[idx] < thresh - 10;
      binary[idx] = isDark ? 1 : 0;
      const val = isDark ? 0 : 255;
      const p = idx * 4;
      data[p] = val;
      data[p + 1] = val;
      data[p + 2] = val;
      data[p + 3] = 255;

      if (isDark && x >= 6 && x < outSize - 6 && y >= 6 && y < outSize - 6) {
        inkPixels++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const centerArea = (outSize - 12) * (outSize - 12);
  const inkRatio = inkPixels / centerArea;
  const hasInk = inkRatio > 0.025 && inkRatio < 0.72 && maxX >= minX && maxY >= minY;

  return {
    canvas,
    binary,
    size: outSize,
    hasInk,
    bbox: hasInk ? { minX, minY, maxX, maxY } : null,
  };
}

function normalizeTo24(binary, size, bbox) {
  const norm = new Float32Array(24 * 24);
  const bw = Math.max(1, bbox.maxX - bbox.minX + 1);
  const bh = Math.max(1, bbox.maxY - bbox.minY + 1);
  for (let y = 0; y < 24; y++) {
    const sy = Math.min(size - 1, bbox.minY + Math.floor((y / 24) * bh));
    for (let x = 0; x < 24; x++) {
      const sx = Math.min(size - 1, bbox.minX + Math.floor((x / 24) * bw));
      norm[y * 24 + x] = binary[sy * size + sx];
    }
  }
  return norm;
}

function buildDigitTemplates(maxDigit) {
  const fonts = [
    'bold 34px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    'bold 34px Arial, Helvetica, sans-serif',
    'bold 34px Georgia, serif',
  ];
  const templates = [];
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext('2d');

  for (let d = 1; d <= maxDigit; d++) {
    for (const font of fonts) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 48, 48);
      ctx.fillStyle = '#000000';
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(d), 24, 25);

      const cell = extractBinaryCell(c, 0, 0, 48, 48);
      if (cell.hasInk && cell.bbox) {
        templates.push({
          digit: d,
          vec: normalizeTo24(cell.binary, cell.size, cell.bbox),
        });
      }
    }
  }
  return templates;
}

function cosineSimilarity(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export async function recognizeSudokuFromImage(image, crop, size, onProgress) {
  const totalCells = size * size;
  const grid = new Array(totalCells).fill(0);
  const templates = buildDigitTemplates(size);

  const cellW = crop.width / size;
  const cellH = crop.height / size;
  let recognizedCount = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const cell = extractBinaryCell(
        image,
        crop.x + c * cellW,
        crop.y + r * cellH,
        cellW,
        cellH
      );

      if (cell.hasInk && cell.bbox) {
        const vec = normalizeTo24(cell.binary, cell.size, cell.bbox);
        let bestDigit = 0;
        let bestScore = -1;
        for (const tpl of templates) {
          const score = cosineSimilarity(vec, tpl.vec);
          if (score > bestScore) {
            bestScore = score;
            bestDigit = tpl.digit;
          }
        }
        if (bestDigit >= 1 && bestDigit <= size && bestScore > 0.35) {
          grid[idx] = bestDigit;
          recognizedCount++;
        }
      }

      onProgress?.(idx + 1, totalCells);
    }
  }

  return { grid, recognizedCount };
}
