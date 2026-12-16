/* =========================================================
   آبادینو | فایل دوم مکمل موتور آبادی (village-engine.js)
   - نگهداری و هماهنگ‌سازی وضعیت ساخت‌وساز، راه‌ها و اتصال به جاده اصلی
   ========================================================= */

window.ABADINO_VILLAGE_ENGINE = (() => {
  const GRID_SIZE = 36;

  function getSavedBuildings() {
    try {
      const raw = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  }

  function isRoad(type) {
    return type === "road_small" || type === "road_big";
  }

  function boxesTouch(a, b, tol = 20) {
    const aw = ((a.tilesW || 1) * GRID_SIZE) * 0.5;
    const ad = ((a.tilesD || 1) * GRID_SIZE) * 0.5;
    const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5;
    const bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
    return Math.abs(a.x - b.x) <= (aw + bw + tol) && Math.abs(a.z - b.z) <= (ad + bd + tol);
  }

  function isConnectedToMainRoad(buildingId) {
    const list = getSavedBuildings();
    const target = list.find(b => b.id === buildingId);
    if (!target) return false;

    const roads = list.filter(b => isRoad(b.type));
    const visited = new Set();
    const queue = [];

    roads.forEach(r => {
      const rHalfD = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
      if (Math.abs(r.z) - rHalfD <= 215) {
        visited.add(r.id);
        queue.push(r);
      }
    });

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const other of roads) {
        if (!visited.has(other.id) && boxesTouch(cur, other, 18)) {
          visited.add(other.id);
          queue.push(other);
        }
      }
    }

    if (isRoad(target.type)) return visited.has(target.id);
    return roads.some(r => visited.has(r.id) && boxesTouch(target, r, 24));
  }

  function getActiveWorks(nowMs = Date.now()) {
    return getSavedBuildings().filter(b => !isRoad(b.type) && b.buildEndAt && b.buildEndAt > nowMs);
  }

  return {
    GRID_SIZE,
    getSavedBuildings,
    isRoad,
    isConnectedToMainRoad,
    getActiveWorks
  };
})();

