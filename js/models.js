/* models.js — 纯计算层，无副作用 */
const Models = (() => {

  // 分组颜色池（图表/分享图共用）
  const GROUP_COLORS = [
    '#2D6A4F', '#52B788', '#D4A017', '#E63946',
    '#457B9D', '#6D6875', '#B5838D', '#74C69D',
  ];

  function getGroupColor(index) {
    return GROUP_COLORS[index % GROUP_COLORS.length];
  }

  /* ===== 格式化工具 ===== */
  function formatWeight(grams) {
    if (grams == null || isNaN(grams)) return '—';
    if (grams === 0) return '0g';
    if (grams < 1000) return `${grams}g`;
    return `${parseFloat((grams / 1000).toFixed(2))}kg`;
  }

  function formatPrice(yuan) {
    if (!yuan && yuan !== 0) return '—';
    return `¥${Number(yuan).toFixed(2).replace(/\.?0+$/, '')}`;
  }

  function formatDuration(startDate, endDate) {
    if (!startDate || !endDate) return '—';
    const s = new Date(startDate + 'T00:00:00Z');
    const e = new Date(endDate   + 'T00:00:00Z');
    const diff = e - s;
    if (diff < 0) return '日期有误';
    const days   = Math.round(diff / 86400000) + 1;
    const nights = days - 1;
    if (days === 1) return '1天';
    return `${days}天${nights}夜`;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    return dateStr.replace(/-/g, '/');
  }

  /* ===== 单条装备衍生计算 ===== */
  function computeGear(gear) {
    const totalWeight = (gear.weightPerUnit || 0) * (gear.quantity || 1);
    const totalPrice  = (gear.pricePerUnit  || 0) * (gear.quantity || 1);
    return { ...gear, totalWeight, totalPrice };
  }

  /* ===== 行程整体统计 ===== */
  function computeTripStats(tripId) {
    const groups  = Storage.getGroups(tripId);
    const allGear = Storage.getGear(tripId).map(computeGear);

    const tripTotalWeight = allGear.reduce((s, g) => s + g.totalWeight, 0);
    const tripTotalPrice  = allGear.reduce((s, g) => s + g.totalPrice,  0);
    const gearCount       = allGear.length;

    // 分组统计（含颜色）
    const groupStats = groups.map((group, i) => {
      const gears = allGear.filter(g => g.groupId === group.id);
      const totalWeight = gears.reduce((s, g) => s + g.totalWeight, 0);
      const totalPrice  = gears.reduce((s, g) => s + g.totalPrice,  0);
      const ratio = tripTotalWeight > 0
        ? Math.round((totalWeight / tripTotalWeight) * 1000) / 10
        : 0;
      return {
        ...group,
        gears,
        totalWeight,
        totalPrice,
        gearCount: gears.length,
        ratio,
        color: getGroupColor(i),
      };
    });

    // 未分组装备
    const groupedIds = new Set(groups.map(g => g.id));
    const ungroupedGears = allGear.filter(g => !g.groupId || !groupedIds.has(g.groupId));
    if (ungroupedGears.length > 0) {
      const uWeight = ungroupedGears.reduce((s, g) => s + g.totalWeight, 0);
      const uPrice  = ungroupedGears.reduce((s, g) => s + g.totalPrice,  0);
      groupStats.push({
        id: '__ungrouped__',
        name: '未分组',
        icon: '📦',
        gears: ungroupedGears,
        totalWeight: uWeight,
        totalPrice:  uPrice,
        gearCount:   ungroupedGears.length,
        ratio: tripTotalWeight > 0 ? Math.round((uWeight / tripTotalWeight) * 1000) / 10 : 0,
        color: getGroupColor(groups.length),
      });
    }

    return { tripTotalWeight, tripTotalPrice, gearCount, groupStats, allGear };
  }

  /* ===== 行程列表统计（首页快速汇总）===== */
  function computeTripSummary(tripId) {
    const gear = Storage.getGear(tripId);
    const totalWeight = gear.reduce((s, g) => s + (g.weightPerUnit || 0) * (g.quantity || 1), 0);
    const gearCount   = gear.length;
    return { totalWeight, gearCount };
  }

  /* ===== 图表数据构建 ===== */

  // 饼图：分组占比
  function buildPieData(groupStats) {
    const filled = groupStats.filter(g => g.totalWeight > 0);
    return {
      labels: filled.map(g => `${g.icon ? g.icon + ' ' : ''}${g.name}`),
      datasets: [{
        data: filled.map(g => g.totalWeight),
        backgroundColor: filled.map(g => g.color),
        borderWidth: 2,
        borderColor: '#fff',
      }],
    };
  }

  // 柱状图：前10最重单品
  function buildBarData(allGear) {
    const sorted = [...allGear]
      .sort((a, b) => b.totalWeight - a.totalWeight)
      .slice(0, 10);
    return {
      labels: sorted.map(g => g.name.length > 8 ? g.name.slice(0, 8) + '…' : g.name),
      datasets: [{
        label: '重量 (g)',
        data: sorted.map(g => g.totalWeight),
        backgroundColor: '#52B788',
        borderRadius: 4,
      }],
      rawItems: sorted,
    };
  }

  // 折线图：多行程总重量对比
  function buildLineData(trips) {
    const validTrips = trips.slice(-5).map(t => {
      const summary = computeTripSummary(t.id);
      return { ...t, ...summary };
    });
    return {
      labels: validTrips.map(t => t.name.length > 6 ? t.name.slice(0, 6) + '…' : t.name),
      datasets: [{
        label: '总负重 (g)',
        data: validTrips.map(t => t.totalWeight),
        borderColor: '#2D6A4F',
        backgroundColor: 'rgba(45,106,79,.12)',
        fill: true,
        tension: .35,
        pointBackgroundColor: '#2D6A4F',
        pointRadius: 5,
      }],
      rawTrips: validTrips,
    };
  }

  return {
    GROUP_COLORS,
    getGroupColor,
    formatWeight,
    formatPrice,
    formatDuration,
    formatDate,
    computeGear,
    computeTripStats,
    computeTripSummary,
    buildPieData,
    buildBarData,
    buildLineData,
  };
})();
