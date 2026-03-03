/* index.js — 行程列表页逻辑 */
(function () {
  let lineChart = null;
  let currentSort = 'time-desc';

  /* ===== 初始化 ===== */
  function init() {
    UI.initConfirmModal();

    // 修复确认弹窗两个取消按钮都能关闭
    const cancelBtn2 = document.getElementById('btn-confirm-cancel-2');
    if (cancelBtn2) {
      cancelBtn2.addEventListener('click', () => {
        UI.closeModal('modal-confirm');
        // 触发 resolve(false)
        document.getElementById('btn-confirm-cancel').click();
      });
    }

    // 关闭按钮
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => UI.closeModal(btn.dataset.close));
    });

    // 新建按钮
    document.getElementById('btn-new-trip').addEventListener('click', () => openTripModal());

    // 排序
    document.getElementById('sort-select').addEventListener('change', e => {
      currentSort = e.target.value;
      renderTripList();
      renderLineChart();
    });

    // 表单提交
    document.getElementById('form-trip').addEventListener('submit', onSaveTrip);

    renderTripList();
    renderLineChart();
  }

  /* ===== 渲染行程列表 ===== */
  function renderTripList() {
    const listEl   = document.getElementById('trip-list');
    const emptyEl  = document.getElementById('trip-empty');
    const labelEl  = document.getElementById('trip-count-label');
    let trips = Storage.getTrips();

    // 排序
    trips = sortTrips(trips, currentSort);

    labelEl.textContent = `我的行程（${trips.length}）`;

    if (trips.length === 0) {
      listEl.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');

    listEl.innerHTML = '';
    trips.forEach(trip => {
      const summary  = Models.computeTripSummary(trip.id);
      const duration = Models.formatDuration(trip.startDate, trip.endDate);
      const card     = buildTripCard(trip, summary, duration);
      listEl.appendChild(card);
    });
  }

  function sortTrips(trips, mode) {
    const arr = [...trips];
    if (mode === 'time-desc') return arr.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    if (mode === 'time-asc')  return arr.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    if (mode === 'weight-desc' || mode === 'weight-asc') {
      return arr.sort((a, b) => {
        const wa = Models.computeTripSummary(a.id).totalWeight;
        const wb = Models.computeTripSummary(b.id).totalWeight;
        return mode === 'weight-desc' ? wb - wa : wa - wb;
      });
    }
    return arr;
  }

  function buildTripCard(trip, summary, duration) {
    const el = document.createElement('div');
    el.className = 'trip-card';
    el.innerHTML = `
      <div class="trip-card__header">
        <div class="trip-card__name">${escHtml(trip.name)}</div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
          <span class="trip-card__duration">${escHtml(duration)}</span>
          <div class="trip-card__actions">
            <button class="btn-icon btn-edit" title="编辑行程" data-id="${trip.id}">✏️</button>
            <button class="btn-icon danger btn-delete" title="删除行程" data-id="${trip.id}">🗑️</button>
          </div>
        </div>
      </div>
      <div class="trip-card__meta">
        <span>📅 ${Models.formatDate(trip.startDate)} ~ ${Models.formatDate(trip.endDate)}</span>
        ${trip.note ? `<span title="${escHtml(trip.note)}">📝 ${escHtml(trip.note.slice(0, 20))}${trip.note.length > 20 ? '…' : ''}</span>` : ''}
      </div>
      <div class="trip-card__stats">
        <div class="trip-stat-item">
          <span class="label">总负重</span>
          <span class="value">${Models.formatWeight(summary.totalWeight)}</span>
        </div>
        <div class="trip-stat-item">
          <span class="label">装备件数</span>
          <span class="value">${summary.gearCount} 件</span>
        </div>
      </div>
    `;

    // 点击卡片进入详情（排除按钮区域）
    el.addEventListener('click', e => {
      if (e.target.closest('.trip-card__actions')) return;
      window.location.href = `trip.html?id=${trip.id}`;
    });

    el.querySelector('.btn-edit').addEventListener('click', e => {
      e.stopPropagation();
      openTripModal(trip);
    });

    el.querySelector('.btn-delete').addEventListener('click', async e => {
      e.stopPropagation();
      const ok = await UI.confirm(`确定删除行程「${trip.name}」？\n该行程下所有装备数据将同时删除，不可恢复。`);
      if (!ok) return;
      Storage.deleteTrip(trip.id);
      UI.toast('行程已删除');
      renderTripList();
      renderLineChart();
    });

    return el;
  }

  /* ===== 行程弹窗 ===== */
  function openTripModal(trip = null) {
    const form    = document.getElementById('form-trip');
    const titleEl = document.getElementById('trip-modal-title');
    const idEl    = document.getElementById('trip-id');

    UI.clearFormErrors(form);
    form.reset();

    if (trip) {
      titleEl.textContent             = '编辑行程';
      idEl.value                      = trip.id;
      document.getElementById('trip-name').value  = trip.name || '';
      document.getElementById('trip-start').value = trip.startDate || '';
      document.getElementById('trip-end').value   = trip.endDate   || '';
      document.getElementById('trip-note').value  = trip.note      || '';
    } else {
      titleEl.textContent = '新建行程';
      idEl.value          = '';
    }
    UI.openModal('modal-trip');
    document.getElementById('trip-name').focus();
  }

  function onSaveTrip(e) {
    e.preventDefault();
    const form = document.getElementById('form-trip');
    if (!UI.validateRequired(form)) return;

    const startDate = document.getElementById('trip-start').value;
    const endDate   = document.getElementById('trip-end').value;

    if (endDate < startDate) {
      const errEl = form.querySelector('[data-err-for="endDate"]');
      if (errEl) errEl.textContent = '返回日期不能早于出发日期';
      document.getElementById('trip-end').style.borderColor = 'var(--color-danger)';
      return;
    }

    const id = document.getElementById('trip-id').value;
    const trip = {
      id: id || undefined,
      name:      document.getElementById('trip-name').value.trim(),
      startDate,
      endDate,
      note:      document.getElementById('trip-note').value.trim(),
    };

    Storage.saveTrip(trip);
    UI.closeModal('modal-trip');
    UI.toast(id ? '行程已更新' : '行程已创建', 'success');
    renderTripList();
    renderLineChart();
  }

  /* ===== 折线图：行程对比 ===== */
  function renderLineChart() {
    const trips = Storage.getTrips();
    const section  = document.getElementById('compare-section');
    const emptyEl  = document.getElementById('compare-empty');
    const canvas   = document.getElementById('chart-line');

    if (trips.length < 2) {
      canvas.style.display = 'none';
      emptyEl.classList.remove('hidden');
      if (lineChart) { lineChart.destroy(); lineChart = null; }
      return;
    }

    emptyEl.classList.add('hidden');
    canvas.style.display = '';

    const sorted = [...trips].sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
    const data   = Models.buildLineData(sorted);

    if (lineChart) lineChart.destroy();
    lineChart = new Chart(canvas, {
      type: 'line',
      data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => Models.formatWeight(ctx.parsed.y),
            },
          },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            ticks: { callback: v => Models.formatWeight(v) },
            beginAtZero: true,
          },
        },
      },
    });
  }

  /* ===== 工具 ===== */
  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
