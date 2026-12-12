/**
 * 功能介绍：数独工具箱前端应用主入口，负责初始化「数独题下载」「数独在线玩」「数独求解器」三大视图与 App 内「设置」。
 * 支持顶部标签页切换及极简短码分享链接直达（如 `?s=92k7m3`，同时兼容旧版 `?p=` 链接）。
 * 使用方法：由 sudoku/index.html 自动加载运行，无需手动调用。
 */

import { loadSettings } from './core/storage.js';
import { mountDownloadView } from './ui/downloadView.js';
import { mountPlayView } from './ui/playView.js';
import { mountSolverView } from './ui/solverView.js';
import { mountSettingsModal } from './ui/settingsModal.js';

let currentSettings = loadSettings();
const getSettings = () => currentSettings;

const params = new URLSearchParams(window.location.search);
const paramMode = params.get('mode');
const shortCode = params.get('s');
const legacyPuzzle = params.get('p');

const initialShare = shortCode
  ? { type: 'short', value: shortCode }
  : legacyPuzzle
  ? { type: 'legacy', value: legacyPuzzle }
  : undefined;

const initialMode =
  paramMode === 'play' || paramMode === 'solver' || paramMode === 'download'
    ? paramMode
    : initialShare
    ? 'play'
    : 'download';

const viewDownload = document.getElementById('view-download');
const viewPlay = document.getElementById('view-play');
const viewSolver = document.getElementById('view-solver');
const tabButtons = Array.from(document.querySelectorAll('.tab-btn'));

const downloadCtrl = mountDownloadView(viewDownload, getSettings);
const playCtrl = mountPlayView(viewPlay, getSettings, initialShare);
mountSolverView(viewSolver, getSettings);

const settingsModal = mountSettingsModal(
  document.getElementById('settingsModalRoot'),
  (next) => {
    currentSettings = next;
    downloadCtrl.refreshFromSettings();
    playCtrl.refreshFromSettings();
  }
);

function switchMode(mode) {
  viewDownload.hidden = mode !== 'download';
  viewPlay.hidden = mode !== 'play';
  viewSolver.hidden = mode !== 'solver';
  tabButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
}

tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    switchMode(btn.dataset.mode);
  });
});

document.getElementById('openSettingsBtn')?.addEventListener('click', () => {
  settingsModal.open();
});

switchMode(initialMode);
