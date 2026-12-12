/**
 * 功能介绍：数独工具箱前端应用主入口，负责初始化「数独题下载」「数独在线玩」「数独求解器」三大视图与 App 内「设置」。
 * 支持顶部标签页切换及 URL 查询参数直达（如 `?mode=play&p=4-...` 分享链接还原）。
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
const sharedPuzzle = params.get('p') ?? undefined;

const initialMode =
  paramMode === 'play' || paramMode === 'solver' || paramMode === 'download'
    ? paramMode
    : sharedPuzzle
    ? 'play'
    : 'download';

const viewDownload = document.getElementById('view-download');
const viewPlay = document.getElementById('view-play');
const viewSolver = document.getElementById('view-solver');
const tabButtons = Array.from(document.querySelectorAll('.tab-btn'));

const downloadCtrl = mountDownloadView(viewDownload, getSettings);
const playCtrl = mountPlayView(viewPlay, getSettings, sharedPuzzle);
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
