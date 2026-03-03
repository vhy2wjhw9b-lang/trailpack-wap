/* storage.js — localStorage 数据层唯一入口 */
const Storage = (() => {
  const KEYS = {
    TRIPS: 'trailpack_trips',
    groups: id => `trailpack_groups_${id}`,
    gear:   id => `trailpack_gear_${id}`,
  };

  function generateId() {
    return (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  function readJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function writeJSON(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('Storage write error:', e);
      return false;
    }
  }

  /* ===== 行程 CRUD ===== */
  function getTrips() {
    return readJSON(KEYS.TRIPS) || [];
  }

  function getTrip(id) {
    return getTrips().find(t => t.id === id) || null;
  }

  function saveTrip(trip) {
    const trips = getTrips();
    const idx = trips.findIndex(t => t.id === trip.id);
    if (idx >= 0) {
      trips[idx] = { ...trips[idx], ...trip };
    } else {
      trip.id = trip.id || generateId();
      trip.createdAt = trip.createdAt || new Date().toISOString();
      trips.unshift(trip);
    }
    writeJSON(KEYS.TRIPS, trips);
    return trip;
  }

  function deleteTrip(id) {
    const trips = getTrips().filter(t => t.id !== id);
    writeJSON(KEYS.TRIPS, trips);
    // 级联删除分组和装备
    localStorage.removeItem(KEYS.groups(id));
    localStorage.removeItem(KEYS.gear(id));
  }

  /* ===== 分组 CRUD ===== */
  function getGroups(tripId) {
    return (readJSON(KEYS.groups(tripId)) || [])
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  function saveGroup(group) {
    const groups = getGroups(group.tripId);
    const idx = groups.findIndex(g => g.id === group.id);
    if (idx >= 0) {
      groups[idx] = { ...groups[idx], ...group };
    } else {
      group.id = group.id || generateId();
      group.order = group.order ?? groups.length;
      groups.push(group);
    }
    writeJSON(KEYS.groups(group.tripId), groups);
    return group;
  }

  function deleteGroup(id, tripId) {
    const groups = getGroups(tripId).filter(g => g.id !== id);
    writeJSON(KEYS.groups(tripId), groups);
    // 将该分组下装备移到未分组（groupId 置 null）
    const gear = getGear(tripId).map(g => g.groupId === id ? { ...g, groupId: null } : g);
    writeJSON(KEYS.gear(tripId), gear);
  }

  function reorderGroups(tripId, orderedIds) {
    const groups = getGroups(tripId);
    const map = Object.fromEntries(groups.map(g => [g.id, g]));
    const reordered = orderedIds.map((id, i) => ({ ...map[id], order: i }))
      .filter(Boolean);
    writeJSON(KEYS.groups(tripId), reordered);
  }

  /* ===== 装备 CRUD ===== */
  function getGear(tripId) {
    return readJSON(KEYS.gear(tripId)) || [];
  }

  function saveGear(gear) {
    const list = getGear(gear.tripId);
    const idx = list.findIndex(g => g.id === gear.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...gear };
    } else {
      gear.id = gear.id || generateId();
      gear.createdAt = gear.createdAt || new Date().toISOString();
      list.push(gear);
    }
    writeJSON(KEYS.gear(gear.tripId), list);
    return gear;
  }

  function deleteGear(id, tripId) {
    const list = getGear(tripId).filter(g => g.id !== id);
    writeJSON(KEYS.gear(tripId), list);
  }

  return {
    generateId,
    getTrips, getTrip, saveTrip, deleteTrip,
    getGroups, saveGroup, deleteGroup, reorderGroups,
    getGear, saveGear, deleteGear,
  };
})();
