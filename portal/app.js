/**
 * 功能介绍：主门户页面的子项目加载、分类筛选与关键词搜索脚本，负责读取 portal/projects.json 并渲染 Claymorphism 风格子项目卡片。
 * 支持按分类标签胶囊与搜索框联合过滤，点击卡片即可跳转到对应子项目路径（如 ./sudoku/）。
 * 使用方法：由根目录 index.html 自动加载执行，无需额外参数。
 * 每次新增子项目时，只需向 portal/projects.json 追加一条记录即可自动展示在门户页面中。
 */

const FALLBACK_PROJECTS = [
  {
    id: 'sudoku',
    name: '数独工具箱',
    path: './sudoku/',
    version: 'v1.4.0',
    description:
      '集数独题下载（A4 紧凑排版、支持「下载答案页」开关）、数独在线玩（计时/暂停/分享链接）与数独求解器（含数字键盘与 V1 浏览器端图片 OCR 识题）于一体的纯前端学习工具。',
    highlights: [
      '支持 4×4 / 6×6 / 8×8 / 9×9 四种规格与 5 级难度（含逻辑强化极难/专家）',
      'A4 高清紧凑打印题单 + 可选参考答案页',
      '求解器支持数字键盘、批量导入与 V1 图片 OCR 识题',
    ],
    tags: ['数学思维', '打印练习', '在线挑战', '识题求解'],
  },
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createProjectCard(project) {
  const link = document.createElement('a');
  link.className = 'project-card';
  link.href = project.path;
  link.setAttribute('data-project-id', project.id);

  const highlightsHtml = (project.highlights || [])
    .map(
      (item) => `
      <li>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <span>${escapeHtml(item)}</span>
      </li>`
    )
    .join('');

  const tagsHtml = (project.tags || [])
    .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
    .join('');

  link.innerHTML = `
    <div>
      <div class="card-top">
        <span class="card-icon" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="3" width="18" height="18" rx="3" />
            <line x1="9" y1="3" x2="9" y2="21" />
            <line x1="15" y1="3" x2="15" y2="21" />
            <line x1="3" y1="9" x2="21" y2="9" />
            <line x1="3" y1="15" x2="21" y2="15" />
          </svg>
        </span>
        <span class="card-version">${escapeHtml(project.version || 'v1.0.0')}</span>
      </div>
      <h2 class="card-title">${escapeHtml(project.name)}</h2>
      <p class="card-desc">${escapeHtml(project.description)}</p>
      ${highlightsHtml ? `<ul class="card-highlights">${highlightsHtml}</ul>` : ''}
      <div class="card-tags">${tagsHtml}</div>
    </div>
    <div class="card-footer">
      <span class="card-path">入口：${escapeHtml(project.path)}</span>
      <span class="card-cta">
        立即使用
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </svg>
      </span>
    </div>
  `;
  return link;
}

function createUpcomingCard() {
  const card = document.createElement('div');
  card.className = 'upcoming-card';
  card.innerHTML = `
    <div class="upcoming-icon" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    </div>
    <h3>更多学习工具扩充中</h3>
    <p>每个新子项目独立开发并自动接入本门户，敬请期待下一款实用工具。</p>
  `;
  return card;
}

async function loadProjects() {
  try {
    const res = await fetch('./portal/projects.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load projects.json');
    const data = await res.json();
    return Array.isArray(data) ? data : FALLBACK_PROJECTS;
  } catch {
    return FALLBACK_PROJECTS;
  }
}

function renderProjects(projects, keyword, category) {
  const grid = document.getElementById('projectGrid');
  const countEl = document.getElementById('projectCount');
  const emptyEl = document.getElementById('emptyState');
  if (!grid || !countEl || !emptyEl) return;

  const q = keyword.trim().toLowerCase();
  const filtered = projects.filter((p) => {
    const matchCategory =
      category === 'all' || (Array.isArray(p.tags) && p.tags.includes(category));
    if (!matchCategory) return false;
    if (!q) return true;
    const haystack = [
      p.name,
      p.description,
      p.id,
      ...(p.tags || []),
      ...(p.highlights || []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  grid.innerHTML = '';
  filtered.forEach((p) => grid.appendChild(createProjectCard(p)));
  if (filtered.length > 0 && category === 'all' && !q) {
    grid.appendChild(createUpcomingCard());
  }

  countEl.textContent = String(filtered.length);
  emptyEl.hidden = filtered.length > 0;
}

async function initPortal() {
  const projects = await loadProjects();
  const searchInput = document.getElementById('projectSearch');
  const catButtons = Array.from(document.querySelectorAll('#categoryFilters .cat-pill'));
  let activeCategory = 'all';
  let keyword = '';

  renderProjects(projects, keyword, activeCategory);

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      keyword = e.target.value || '';
      renderProjects(projects, keyword, activeCategory);
    });
  }

  catButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.category || 'all';
      catButtons.forEach((b) => b.classList.toggle('active', b === btn));
      renderProjects(projects, keyword, activeCategory);
    });
  });
}

initPortal();
