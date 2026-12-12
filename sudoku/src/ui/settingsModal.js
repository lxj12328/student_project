/**
 * 功能介绍：App 内「设置」弹窗组件，允许用户配置默认宫格规格、默认难度、实时冲突高亮、题单标题、自定义顶部填写项（最多 4 项、每项最多 6 字）及是否默认开启「下载答案页」。
 * 使用方法：由 main.js 调用 `mountSettingsModal`，点击顶部「设置」按钮打开，保存后持久化到本地 localStorage 并通知视图刷新。
 */

import { DIFFICULTY_META, GRID_SPECS } from '../core/sudokuEngine.js';
import {
  MAX_HEADER_FIELDS,
  MAX_HEADER_FIELD_LEN,
  loadSettings,
  normalizeHeaderFields,
  resetSettings,
  saveSettings,
} from '../core/storage.js';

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
            <span>题单顶部显示自定义填写栏</span>
          </label>

          <div class="header-fields-box">
            <label class="form-row">
              <span>自定义顶部填写项</span>
              <input
                id="setHeaderFields"
                type="text"
                maxlength="40"
                placeholder="例如：班级, 姓名, 学号, 日期"
              />
            </label>
            <p id="headerFieldsPreview" class="hint-text"></p>
            <p class="hint-text">用逗号或空格分隔，最多 ${MAX_HEADER_FIELDS} 项、每项不超过 ${MAX_HEADER_FIELD_LEN} 个字（超出自动截断）。</p>
          </div>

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
  const headerFieldsEl = root.querySelector('#setHeaderFields');
  const headerFieldsPreview = root.querySelector('#headerFieldsPreview');
  const includeAnsEl = root.querySelector('#setIncludeAnswer');
  const conflictEl = root.querySelector('#setConflictHighlight');

  function updateHeaderFieldsPreview() {
    headerFieldsEl.disabled = !nameLineEl.checked;
    if (!nameLineEl.checked) {
      headerFieldsPreview.textContent = '已关闭顶部填写栏显示。';
      return;
    }
    const normalized = normalizeHeaderFields(headerFieldsEl.value);
    const previewText = normalized.map((f) => `${f}：____`).join('  ');
    headerFieldsPreview.textContent = `当前生效（${normalized.length}/${MAX_HEADER_FIELDS} 项）：${previewText}`;
  }

  function fillForm(s) {
    sizeEl.value = String(s.defaultSize);
    diffEl.value = s.defaultDifficulty;
    titleEl.value = s.sheetTitle;
    nameLineEl.checked = s.showNameLine;
    headerFieldsEl.value = (s.headerFields || ['姓名', '日期']).join(', ');
    includeAnsEl.checked = s.includeAnswerSheet;
    conflictEl.checked = s.showConflictHighlight;
    updateHeaderFieldsPreview();
  }

  nameLineEl.addEventListener('change', updateHeaderFieldsPreview);
  headerFieldsEl.addEventListener('input', updateHeaderFieldsPreview);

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
      headerFields: normalizeHeaderFields(headerFieldsEl.value),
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
