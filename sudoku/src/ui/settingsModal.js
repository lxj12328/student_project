/**
 * 功能介绍：App 内「设置」弹窗组件，允许用户配置默认宫格规格、默认难度、实时冲突高亮、题单标题及是否默认开启「下载答案页」。
 * 使用方法：由 main.js 调用 `mountSettingsModal`，点击顶部「设置」按钮打开，保存后持久化到本地 localStorage 并通知视图刷新。
 */

import { DIFFICULTY_META, GRID_SPECS } from '../core/sudokuEngine.js';
import { loadSettings, resetSettings, saveSettings } from '../core/storage.js';

export function mountSettingsModal(root, onSave) {
  root.innerHTML = `
    <div id="settingsBackdrop" class="modal-backdrop" hidden>
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="settingsModalTitle">
        <div class="modal-header">
          <h3 id="settingsModalTitle">App 设置</h3>
          <button id="settingsCloseBtn" class="btn btn-outline btn-sm" type="button">关闭</button>
        </div>
        <div class="modal-body settings-form">
          <label class="form-row">
            <span>默认宫格规格</span>
            <select id="setDefaultSize">
              ${[4, 6, 8, 9]
                .map((s) => `<option value="${s}">${GRID_SPECS[s].label}</option>`)
                .join('')}
            </select>
          </label>

          <label class="form-row">
            <span>默认难度</span>
            <select id="setDefaultDiff">
              ${Object.keys(DIFFICULTY_META)
                .map((d) => `<option value="${d}">${DIFFICULTY_META[d].label}</option>`)
                .join('')}
            </select>
          </label>

          <label class="form-row">
            <span>题单默认标题</span>
            <input id="setSheetTitle" type="text" maxlength="30" />
          </label>

          <label class="form-check">
            <input id="setShowNameLine" type="checkbox" />
            <span>题单顶部显示「姓名 / 日期」填写栏</span>
          </label>

          <label class="form-check">
            <input id="setIncludeAnswer" type="checkbox" />
            <span>数独题下载默认开启「下载答案页」</span>
          </label>

          <label class="form-check">
            <input id="setConflictHighlight" type="checkbox" />
            <span>数独在线玩开启实时冲突标红提示</span>
          </label>
        </div>
        <div class="modal-footer">
          <button id="settingsResetBtn" class="btn btn-secondary" type="button">恢复默认</button>
          <button id="settingsSaveBtn" class="btn btn-primary" type="button">保存设置</button>
        </div>
      </div>
    </div>
  `;

  const backdrop = root.querySelector('#settingsBackdrop');
  const closeBtn = root.querySelector('#settingsCloseBtn');
  const resetBtn = root.querySelector('#settingsResetBtn');
  const saveBtn = root.querySelector('#settingsSaveBtn');

  const sizeEl = root.querySelector('#setDefaultSize');
  const diffEl = root.querySelector('#setDefaultDiff');
  const titleEl = root.querySelector('#setSheetTitle');
  const nameLineEl = root.querySelector('#setShowNameLine');
  const includeAnsEl = root.querySelector('#setIncludeAnswer');
  const conflictEl = root.querySelector('#setConflictHighlight');

  function fillForm(s) {
    sizeEl.value = String(s.defaultSize);
    diffEl.value = s.defaultDifficulty;
    titleEl.value = s.sheetTitle;
    nameLineEl.checked = s.showNameLine;
    includeAnsEl.checked = s.includeAnswerSheet;
    conflictEl.checked = s.showConflictHighlight;
  }

  closeBtn.addEventListener('click', () => {
    backdrop.hidden = true;
  });

  resetBtn.addEventListener('click', () => {
    const defaults = resetSettings();
    fillForm(defaults);
    onSave(defaults);
  });

  saveBtn.addEventListener('click', () => {
    const next = {
      defaultSize: Number(sizeEl.value),
      defaultDifficulty: diffEl.value,
      sheetTitle: titleEl.value.trim() || '数独练习题单',
      showNameLine: nameLineEl.checked,
      includeAnswerSheet: includeAnsEl.checked,
      showConflictHighlight: conflictEl.checked,
    };
    saveSettings(next);
    onSave(next);
    backdrop.hidden = true;
  });

  return {
    open: () => {
      fillForm(loadSettings());
      backdrop.hidden = false;
    },
  };
}
