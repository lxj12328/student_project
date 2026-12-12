/**
 * 功能介绍：数独工具箱本地配置存储模块，负责将 App 内「设置」持久化保存到浏览器 localStorage。
 * 支持默认宫格规格、默认难度、实时冲突高亮、题单标题、姓名栏以及「下载答案页」默认开关等选项。
 * 使用方法：调用 `loadSettings()` 读取当前配置，修改后调用 `saveSettings(next)` 保存。
 */

const STORAGE_KEY = 'student_project_sudoku_settings_v1';

export const DEFAULT_SETTINGS = {
  defaultSize: 4,
  defaultDifficulty: 'medium',
  showConflictHighlight: true,
  sheetTitle: '数独练习题单',
  showNameLine: true,
  includeAnswerSheet: false,
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      defaultSize: [4, 6, 8, 9].includes(Number(parsed.defaultSize))
        ? Number(parsed.defaultSize)
        : DEFAULT_SETTINGS.defaultSize,
      defaultDifficulty: ['easy', 'medium', 'hard', 'extreme', 'expert'].includes(
        String(parsed.defaultDifficulty)
      )
        ? parsed.defaultDifficulty
        : DEFAULT_SETTINGS.defaultDifficulty,
      showConflictHighlight:
        typeof parsed.showConflictHighlight === 'boolean'
          ? parsed.showConflictHighlight
          : DEFAULT_SETTINGS.showConflictHighlight,
      sheetTitle:
        typeof parsed.sheetTitle === 'string' && parsed.sheetTitle.trim()
          ? parsed.sheetTitle
          : DEFAULT_SETTINGS.sheetTitle,
      showNameLine:
        typeof parsed.showNameLine === 'boolean'
          ? parsed.showNameLine
          : DEFAULT_SETTINGS.showNameLine,
      includeAnswerSheet:
        typeof parsed.includeAnswerSheet === 'boolean'
          ? parsed.includeAnswerSheet
          : DEFAULT_SETTINGS.includeAnswerSheet,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function resetSettings() {
  localStorage.removeItem(STORAGE_KEY);
  return { ...DEFAULT_SETTINGS };
}
