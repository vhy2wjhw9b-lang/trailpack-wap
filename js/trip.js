/* trip.js — 行程详情页全量逻辑 */
(function () {
  const params = new URLSearchParams(location.search);
  const tripId = params.get('id');

  let trip = null;
  let pieChart = null;
  let barChart = null;
  let sortableInstance = null;
  let barAscending = false;
  let currentTab = 'gear';
  let selectedGroupIconKey = '';
  let gearModalGroupId = null; // 从"添加装备"按钮记录预选分组

  /* ===== 初始化 ===== */
  function init() {
    if (!tripId) { location.href = 'index.html'; return; }
    trip = Storage.getTrip(tripId);
    if (!trip) { location.href = 'index.html'; return; }

    document.getElementById('page-trip-name').textContent = trip.name;
    document.title = `TrailPack · ${trip.name}`;

    UI.initConfirmModal();

    // 修复两个取消按钮
    const cancelBtn2 = document.getElementById('btn-confirm-cancel-2');
    if (cancelBtn2) {
      cancelBtn2.addEventListener('click', () => {
        UI.closeModal('modal-confirm');
        document.getElementById('btn-confirm-cancel').click();
      });
    }

    // 关闭按钮统一处理
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => UI.closeModal(btn.dataset.close));
    });

    // Tab 切换
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // 浮动添加按钮
    document.getElementById('btn-add-gear').addEventListener('click', () => openGearModal(null, null));

    // 新增分组
    document.getElementById('btn-add-group').addEventListener('click', () => openGroupModal());

    // 表单提交
    document.getElementById('form-gear').addEventListener('submit', onSaveGear);
    document.getElementById('form-group').addEventListener('submit', onSaveGroup);

    // 图表：切换柱状图排序
    document.getElementById('btn-toggle-bar-sort').addEventListener('click', () => {
      barAscending = !barAscending;
      renderBarChart();
    });

    // 分享相关
    document.querySelectorAll('.ratio-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.ratio-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderShareCard();
      });
    });
    document.getElementById('share-nickname').addEventListener('input', renderShareCard);
    document.getElementById('btn-gen-share').addEventListener('click', generateShareImage);

    renderAll();
  }

  /* ===== 全量刷新 ===== */
  function renderAll() {
    renderStatsBar();
    renderGearTab();
    if (currentTab === 'charts') renderCharts();
    if (currentTab === 'share')  renderShareCard();
  }

  /* ===== 统计摘要条 ===== */
  function renderStatsBar() {
    const stats = Models.computeTripStats(tripId);
    document.getElementById('stat-weight').textContent = Models.formatWeight(stats.tripTotalWeight);
    document.getElementById('stat-count').textContent  = `${stats.gearCount} 件`;
    document.getElementById('stat-price').textContent  =
      stats.tripTotalPrice > 0 ? Models.formatPrice(stats.tripTotalPrice) : '—';
  }

  /* ===== Tab 切换 ===== */
  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    document.querySelectorAll('.tab-content').forEach(el => {
      el.classList.toggle('hidden', el.id !== `tab-${tab}`);
    });
    document.getElementById('btn-add-gear').classList.toggle('hidden', tab !== 'gear');

    if (tab === 'charts') renderCharts();
    if (tab === 'share')  renderShareCard();
  }

  /* ===== ===== 装备 Tab ===== ===== */
  function renderGearTab() {
    const container = document.getElementById('group-list');
    const stats     = Models.computeTripStats(tripId);
    container.innerHTML = '';

    stats.groupStats.forEach(group => {
      if (group.id === '__ungrouped__' && group.gears.length === 0) return;
      container.appendChild(buildGroupSection(group));
    });

    // 初始化 Sortable（分组间拖拽排序），避免重复实例
    if (typeof Sortable !== 'undefined') {
      if (sortableInstance) { sortableInstance.destroy(); sortableInstance = null; }
      sortableInstance = Sortable.create(container, {
        animation: 150,
        handle: '.group-drag-handle',
        ghostClass: 'sortable-ghost',
        dragClass: 'sortable-drag',
        onEnd: () => {
          const ids = [...container.querySelectorAll('.group-section[data-group-id]')]
            .map(el => el.dataset.groupId)
            .filter(id => id && id !== '__ungrouped__');
          Storage.reorderGroups(tripId, ids);
        },
      });
    }
  }

  function buildGroupSection(group) {
    const section = document.createElement('div');
    section.className = 'group-section';
    section.dataset.groupId = group.id;

    const iconEmoji = group.icon ? Icons.getEmoji(group.icon) : '📦';
    const isCollapsed = group.collapsed;

    section.innerHTML = `
      <div class="group-header ${isCollapsed ? 'collapsed' : ''}" data-gid="${group.id}">
        ${group.id !== '__ungrouped__' ? '<span class="group-drag-handle" title="拖拽排序">⠿</span>' : ''}
        <span class="group-icon">${iconEmoji}</span>
        <span class="group-name">${escHtml(group.name)}</span>
        <div class="group-stats">
          <span class="weight">${Models.formatWeight(group.totalWeight)}</span>
          <span>${group.ratio}%</span>
          <span>${group.gearCount}件</span>
        </div>
        ${group.id !== '__ungrouped__' ? `
          <button class="btn-icon btn-edit-group" data-gid="${group.id}" title="编辑分组">✏️</button>
          <button class="btn-icon danger btn-del-group" data-gid="${group.id}" title="删除分组">🗑️</button>
        ` : ''}
        <span class="group-toggle">${isCollapsed ? '›' : '⌄'}</span>
      </div>
      <div class="group-body" style="${isCollapsed ? 'display:none' : ''}">
        <div class="gear-table-wrap">
          <table class="gear-table">
            <thead>
              <tr>
                <th>名称</th>
                <th>单重(g)</th>
                <th>数量</th>
                <th>总重</th>
                <th>单价</th>
                <th>总价</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${group.gears.map(g => buildGearRow(g)).join('')}
              ${group.gears.length === 0
                ? `<tr><td colspan="7" class="text-muted text-sm" style="text-align:center;padding:16px">暂无装备</td></tr>`
                : ''}
            </tbody>
          </table>
        </div>
        ${group.id !== '__ungrouped__'
          ? `<div class="add-gear-row" data-gid="${group.id}">＋ 添加装备到此分组</div>`
          : ''}
      </div>
    `;

    // 展开/折叠
    const header = section.querySelector('.group-header');
    header.addEventListener('click', e => {
      if (e.target.closest('button')) return;
      toggleGroup(group.id, section, header);
    });

    // 编辑/删除分组
    const editBtn = section.querySelector('.btn-edit-group');
    const delBtn  = section.querySelector('.btn-del-group');
    if (editBtn) editBtn.addEventListener('click', e => { e.stopPropagation(); openGroupModal(group.id); });
    if (delBtn)  delBtn.addEventListener('click',  e => { e.stopPropagation(); deleteGroup(group.id, group.name); });

    // 分组内"添加装备"行
    const addRow = section.querySelector('.add-gear-row');
    if (addRow) addRow.addEventListener('click', () => openGearModal(null, group.id));

    // 装备操作（事件委托）
    const tbody = section.querySelector('tbody');
    tbody.addEventListener('click', e => {
      const btn    = e.target.closest('button[data-action]');
      if (!btn) return;
      const gearId = btn.dataset.gearId;
      const action = btn.dataset.action;
      if (action === 'edit')   openGearModal(gearId, null);
      if (action === 'copy')   duplicateGear(gearId);
      if (action === 'delete') deleteGear(gearId);
    });

    // 数量 ± 按钮（事件委托）
    tbody.addEventListener('click', e => {
      const btn = e.target.closest('.qty-btn');
      if (!btn) return;
      const delta  = btn.classList.contains('qty-minus') ? -1 : 1;
      adjustQty(btn.dataset.gearId, delta);
    });

    return section;
  }

  function buildGearRow(gear) {
    const c = Models.computeGear(gear);
    const priceStr      = gear.pricePerUnit ? `¥${gear.pricePerUnit}` : '—';
    const totalPriceStr = c.totalPrice ? `¥${c.totalPrice}` : '—';
    return `
      <tr>
        <td class="gear-name-cell">
          ${escHtml(gear.name)}
          ${gear.note ? `<span class="gear-note-icon" title="${escHtml(gear.note)}"> ⓘ</span>` : ''}
        </td>
        <td>${gear.weightPerUnit}</td>
        <td>
          <div class="qty-control">
            <button class="qty-btn qty-minus" data-gear-id="${gear.id}">−</button>
            <span class="qty-val">${gear.quantity}</span>
            <button class="qty-btn qty-plus"  data-gear-id="${gear.id}">+</button>
          </div>
        </td>
        <td>${Models.formatWeight(c.totalWeight)}</td>
        <td>${priceStr}</td>
        <td>${totalPriceStr}</td>
        <td class="gear-actions-cell">
          <button class="btn-icon" data-action="edit"   data-gear-id="${gear.id}" title="编辑">✏️</button>
          <button class="btn-icon" data-action="copy"   data-gear-id="${gear.id}" title="复制">⧉</button>
          <button class="btn-icon danger" data-action="delete" data-gear-id="${gear.id}" title="删除">🗑️</button>
        </td>
      </tr>
    `;
  }

  function toggleGroup(groupId, section, header) {
    if (groupId === '__ungrouped__') {
      // 未分组不持久化折叠状态
      const body = section.querySelector('.group-body');
      const isCollapsed = header.classList.toggle('collapsed');
      body.style.display = isCollapsed ? 'none' : '';
      return;
    }
    const groups = Storage.getGroups(tripId);
    const group  = groups.find(g => g.id === groupId);
    if (!group) return;
    group.collapsed = !group.collapsed;
    Storage.saveGroup(group);
    const body = section.querySelector('.group-body');
    header.classList.toggle('collapsed', group.collapsed);
    body.style.display = group.collapsed ? 'none' : '';
  }

  function adjustQty(gearId, delta) {
    const gear = Storage.getGear(tripId).find(g => g.id === gearId);
    if (!gear) return;
    gear.quantity = Math.max(1, (gear.quantity || 1) + delta);
    Storage.saveGear(gear);
    renderAll();
  }

  function duplicateGear(gearId) {
    const gear = Storage.getGear(tripId).find(g => g.id === gearId);
    if (!gear) return;
    const copy = { ...gear, id: undefined, name: gear.name + '（副本）', createdAt: undefined };
    Storage.saveGear(copy);
    UI.toast('装备已复制', 'success');
    renderAll();
  }

  async function deleteGear(gearId) {
    const gear = Storage.getGear(tripId).find(g => g.id === gearId);
    if (!gear) return;
    const ok = await UI.confirm(`确定删除「${gear.name}」？此操作不可撤销。`);
    if (!ok) return;
    Storage.deleteGear(gearId, tripId);
    UI.toast('装备已删除');
    renderAll();
  }

  async function deleteGroup(groupId, groupName) {
    const ok = await UI.confirm(`确定删除分组「${groupName}」？\n该分组下的装备将移到未分组，不会删除。`);
    if (!ok) return;
    Storage.deleteGroup(groupId, tripId);
    UI.toast('分组已删除');
    renderAll();
  }

  /* ===== 装备弹窗 ===== */
  function openGearModal(gearId, presetGroupId) {
    const form    = document.getElementById('form-gear');
    const titleEl = document.getElementById('gear-modal-title');
    const idEl    = document.getElementById('gear-id');

    UI.clearFormErrors(form);
    form.reset();
    document.getElementById('gear-qty').value = '1';

    // 填充分组选择下拉
    const groupSel = document.getElementById('gear-group-select');
    const groups = Storage.getGroups(tripId);
    groupSel.innerHTML = '<option value="">请选择分组</option>';
    groups.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = `${g.icon ? Icons.getEmoji(g.icon) + ' ' : ''}${g.name}`;
      groupSel.appendChild(opt);
    });

    if (gearId) {
      const gear = Storage.getGear(tripId).find(g => g.id === gearId);
      if (!gear) return;
      titleEl.textContent = '编辑装备';
      idEl.value                                       = gear.id;
      document.getElementById('gear-name').value       = gear.name || '';
      document.getElementById('gear-weight').value     = gear.weightPerUnit ?? '';
      document.getElementById('gear-qty').value        = gear.quantity ?? 1;
      document.getElementById('gear-price').value      = gear.pricePerUnit || '';
      document.getElementById('gear-note').value       = gear.note || '';
      groupSel.value                                   = gear.groupId || '';
    } else {
      titleEl.textContent = '添加装备';
      idEl.value = '';
      if (presetGroupId) groupSel.value = presetGroupId;
    }

    UI.openModal('modal-gear');
    document.getElementById('gear-name').focus();
  }

  function onSaveGear(e) {
    e.preventDefault();
    const form = document.getElementById('form-gear');
    if (!UI.validateRequired(form)) return;

    const id       = document.getElementById('gear-id').value;
    const groupId  = document.getElementById('gear-group-select').value;
    const weight   = parseFloat(document.getElementById('gear-weight').value);
    const qty      = parseInt(document.getElementById('gear-qty').value, 10);
    const price    = parseFloat(document.getElementById('gear-price').value) || 0;

    if (isNaN(weight) || weight < 0) {
      document.getElementById('gear-weight').style.borderColor = 'var(--color-danger)';
      return;
    }

    const gear = {
      id:           id || undefined,
      tripId,
      groupId:      groupId || null,
      name:         document.getElementById('gear-name').value.trim(),
      weightPerUnit: weight,
      quantity:     isNaN(qty) || qty < 1 ? 1 : qty,
      pricePerUnit: price,
      note:         document.getElementById('gear-note').value.trim(),
    };

    Storage.saveGear(gear);
    UI.closeModal('modal-gear');
    UI.toast(id ? '装备已更新' : '装备已添加', 'success');
    renderAll();
  }

  /* ===== 分组弹窗 ===== */
  function openGroupModal(groupId = null) {
    const form    = document.getElementById('form-group');
    const titleEl = document.getElementById('group-modal-title');
    const idEl    = document.getElementById('group-id');
    const iconEl  = document.getElementById('group-icon');

    UI.clearFormErrors(form);
    form.reset();
    selectedGroupIconKey = '';
    iconEl.value = '';

    // 渲染图标选择器
    Icons.renderPicker(
      document.getElementById('icon-picker'),
      selectedGroupIconKey,
      key => {
        selectedGroupIconKey = key;
        iconEl.value = key;
      }
    );

    if (groupId) {
      const group = Storage.getGroups(tripId).find(g => g.id === groupId);
      if (!group) return;
      titleEl.textContent = '编辑分组';
      idEl.value   = group.id;
      document.getElementById('group-name').value = group.name || '';
      selectedGroupIconKey = group.icon || '';
      iconEl.value = selectedGroupIconKey;
      // 重新渲染 picker 以高亮选中项
      Icons.renderPicker(
        document.getElementById('icon-picker'),
        selectedGroupIconKey,
        key => {
          selectedGroupIconKey = key;
          iconEl.value = key;
        }
      );
    } else {
      titleEl.textContent = '新增分组';
      idEl.value = '';
    }

    UI.openModal('modal-group');
    document.getElementById('group-name').focus();
  }

  function onSaveGroup(e) {
    e.preventDefault();
    const form = document.getElementById('form-group');
    if (!UI.validateRequired(form)) return;

    const id = document.getElementById('group-id').value;
    const group = {
      id:     id || undefined,
      tripId,
      name:   document.getElementById('group-name').value.trim(),
      icon:   document.getElementById('group-icon').value || '',
      collapsed: false,
    };

    Storage.saveGroup(group);
    UI.closeModal('modal-group');
    UI.toast(id ? '分组已更新' : '分组已创建', 'success');
    renderAll();
  }

  /* ===== ===== 图表 Tab ===== ===== */
  function renderCharts() {
    renderPieChart();
    renderBarChart();
  }

  function renderPieChart() {
    const stats = Models.computeTripStats(tripId);
    const canvas  = document.getElementById('chart-pie');
    const emptyEl = document.getElementById('pie-empty');

    const filled = stats.groupStats.filter(g => g.totalWeight > 0);
    if (filled.length === 0) {
      emptyEl.style.display = '';
      canvas.style.display  = 'none';
      if (pieChart) { pieChart.destroy(); pieChart = null; }
      return;
    }
    emptyEl.style.display = 'none';
    canvas.style.display  = '';

    const data = Models.buildPieData(stats.groupStats);

    if (pieChart) pieChart.destroy();
    pieChart = new Chart(canvas, {
      type: 'doughnut',
      data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 12 } } },
          tooltip: {
            callbacks: {
              label: ctx => {
                const val    = ctx.parsed;
                const total  = ctx.dataset.data.reduce((a, b) => a + b, 0);
                const pct    = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                return `${Models.formatWeight(val)} (${pct}%)`;
              },
            },
          },
        },
      },
    });
  }

  function renderBarChart() {
    const stats   = Models.computeTripStats(tripId);
    const canvas  = document.getElementById('chart-bar');
    const emptyEl = document.getElementById('bar-empty');

    if (stats.allGear.length === 0) {
      emptyEl.style.display = '';
      canvas.style.display  = 'none';
      if (barChart) { barChart.destroy(); barChart = null; }
      return;
    }
    emptyEl.style.display = 'none';
    canvas.style.display  = '';

    const rawData = Models.buildBarData(stats.allGear);
    // 按方向排序
    const pairs = rawData.rawItems.map((item, i) => ({
      label: rawData.labels[i],
      value: rawData.datasets[0].data[i],
    }));
    const sorted = barAscending ? [...pairs].reverse() : pairs;

    if (barChart) barChart.destroy();
    barChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: sorted.map(p => p.label),
        datasets: [{
          label: '重量 (g)',
          data: sorted.map(p => p.value),
          backgroundColor: '#52B788',
          borderRadius: 4,
        }],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => Models.formatWeight(ctx.parsed.x) } },
        },
        scales: {
          x: { ticks: { callback: v => Models.formatWeight(v) }, beginAtZero: true },
          y: { grid: { display: false } },
        },
      },
    });
  }

  /* ===== ===== 分享 Tab ===== ===== */
  function renderShareCard() {
    const card    = document.getElementById('share-card');
    const stats   = Models.computeTripStats(tripId);
    const nickname = document.getElementById('share-nickname').value.trim();
    const duration = Models.formatDuration(trip.startDate, trip.endDate);

    const groupRows = stats.groupStats
      .filter(g => g.totalWeight > 0)
      .map(g => `
        <div class="sc-group-row">
          <span class="sc-dot" style="background:${g.color}"></span>
          <span class="sc-group-name">${g.icon ? Icons.getEmoji(g.icon) + ' ' : ''}${escHtml(g.name)}</span>
          <span class="sc-group-weight">${Models.formatWeight(g.totalWeight)}</span>
          <span class="text-xs" style="opacity:.6">${g.ratio}%</span>
        </div>
      `).join('');

    card.innerHTML = `
      <div class="sc-trip-name">${escHtml(trip.name)}</div>
      <div class="sc-date">
        ${Models.formatDate(trip.startDate)} ~ ${Models.formatDate(trip.endDate)}
        · ${duration}
      </div>
      <div class="sc-stats-row">
        <div class="sc-stat-item">
          <div class="v">${Models.formatWeight(stats.tripTotalWeight)}</div>
          <div class="l">总负重</div>
        </div>
        <div class="sc-stat-item">
          <div class="v">${stats.gearCount}</div>
          <div class="l">装备件数</div>
        </div>
        <div class="sc-stat-item">
          <div class="v">${stats.tripTotalPrice > 0 ? Models.formatPrice(stats.tripTotalPrice) : '—'}</div>
          <div class="l">总价值</div>
        </div>
      </div>
      <div class="sc-group-list">${groupRows}</div>
      <div class="sc-footer">
        ${nickname ? escHtml(nickname) + ' · ' : ''}由 TrailPack 生成
      </div>
    `;
  }

  async function generateShareImage() {
    const btn = document.getElementById('btn-gen-share');
    btn.disabled = true;
    btn.textContent = '⏳ 生成中…';

    try {
      const ratioBtn    = document.querySelector('.ratio-btn.active');
      const ratio       = ratioBtn ? ratioBtn.dataset.ratio : '916';
      const nickname    = document.getElementById('share-nickname').value.trim();
      const stats       = Models.computeTripStats(tripId);
      const duration    = Models.formatDuration(trip.startDate, trip.endDate);

      // 生成饼图 base64（用隐藏 canvas）
      let pieBase64 = '';
      if (stats.groupStats.some(g => g.totalWeight > 0)) {
        const offCanvas = document.createElement('canvas');
        offCanvas.width  = 400;
        offCanvas.height = 400;
        const tmpChart = new Chart(offCanvas, {
          type: 'doughnut',
          data: Models.buildPieData(stats.groupStats),
          options: {
            responsive: false,
            animation: false,
            plugins: {
              legend: { display: false },
            },
          },
        });
        pieBase64 = offCanvas.toDataURL('image/png');
        tmpChart.destroy();
      }

      // 构建渲染目标
      const isSquare   = ratio === '11';
      const width      = 540;
      const height     = isSquare ? 540 : 960;

      const groupRows  = stats.groupStats
        .filter(g => g.totalWeight > 0)
        .map(g => `
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:13px;color:#fff">
            <span style="width:10px;height:10px;border-radius:50%;background:${g.color};flex-shrink:0;display:inline-block"></span>
            <span style="flex:1;opacity:.9">${g.icon ? Icons.getEmoji(g.icon) + ' ' : ''}${escHtml(g.name)}</span>
            <span style="font-weight:700">${Models.formatWeight(g.totalWeight)}</span>
            <span style="opacity:.6;font-size:11px">${g.ratio}%</span>
          </div>
        `).join('');

      const renderEl = document.getElementById('share-render-target');
      renderEl.style.width  = width + 'px';
      renderEl.style.height = height + 'px';
      renderEl.style.overflow = 'hidden';

      renderEl.innerHTML = `
        <div style="
          width:${width}px;height:${height}px;
          background:linear-gradient(145deg,#1B4332 0%,#2D6A4F 50%,#40916C 100%);
          padding:${isSquare ? '32px' : '40px'} 32px;
          box-sizing:border-box;
          font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;
          color:#fff;
          display:flex;flex-direction:column;
        ">
          <div style="font-size:${isSquare ? '22px' : '26px'};font-weight:800;line-height:1.3;margin-bottom:6px">
            ${escHtml(trip.name)}
          </div>
          <div style="font-size:13px;opacity:.75;margin-bottom:${isSquare ? '20px' : '28px'}">
            ${Models.formatDate(trip.startDate)} ~ ${Models.formatDate(trip.endDate)} · ${duration}
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin-bottom:${isSquare ? '20px' : '28px'}">
            <div style="text-align:center">
              <div style="font-size:${isSquare ? '20px' : '22px'};font-weight:800">${Models.formatWeight(stats.tripTotalWeight)}</div>
              <div style="font-size:11px;opacity:.7;margin-top:2px">总负重</div>
            </div>
            <div style="text-align:center">
              <div style="font-size:${isSquare ? '20px' : '22px'};font-weight:800">${stats.gearCount}</div>
              <div style="font-size:11px;opacity:.7;margin-top:2px">装备件数</div>
            </div>
            <div style="text-align:center">
              <div style="font-size:${isSquare ? '20px' : '22px'};font-weight:800">${stats.tripTotalPrice > 0 ? Models.formatPrice(stats.tripTotalPrice) : '—'}</div>
              <div style="font-size:11px;opacity:.7;margin-top:2px">总价值</div>
            </div>
          </div>
          ${pieBase64 ? `<div style="text-align:center;margin-bottom:${isSquare ? '16px' : '24px'}">
            <img src="${pieBase64}" style="width:${isSquare ? '160px' : '200px'};height:${isSquare ? '160px' : '200px'}">
          </div>` : ''}
          <div style="flex:1">${groupRows}</div>
          <div style="margin-top:20px;padding-top:14px;border-top:1px solid rgba(255,255,255,.2);font-size:12px;opacity:.55;text-align:center">
            ${nickname ? escHtml(nickname) + ' · ' : ''}由 TrailPack 生成
          </div>
        </div>
      `;

      const canvas = await html2canvas(renderEl, {
        scale: 2,
        useCORS: true,
        backgroundColor: null,
        logging: false,
      });

      // 下载
      const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `TrailPack_${trip.name}_${new Date().toLocaleDateString('zh')}.png`;
      a.click();
      URL.revokeObjectURL(url);

      UI.toast('图片已生成，请检查下载文件夹', 'success');

    } catch (err) {
      console.error(err);
      UI.toast('生成失败，请重试', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '⬇️ 生成并下载图片';
      document.getElementById('share-render-target').innerHTML = '';
    }
  }

  /* ===== 工具函数 ===== */
  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
