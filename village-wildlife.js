/* =========================================================
   آبادینو | ماژول حیات‌وحش فوق‌سبک با InstancedMesh (village-wildlife.js)
   - تمام پرندگان: ۱ Draw Call (با vertexColors، بدون هیچ باگ نامرئی شدن)
   - تمام ماهی‌های رودخانه: ۱ Draw Call
   - مجموع کل حیات‌وحش: فقط ۲ Draw Call ثابت
   ========================================================= */

window.ABADINO_WILDLIFE = (() => {
  let rootGroup = null;
  let birds = [], fishes = [];
  let birdIM = null, fishIM = null;
  let dummy = null;

  let getHeightFn = () => 0;
  let riverCenterZFn = () => 48000;
  let riverHalfWidthFn = () => 1200;

  function mergeColoredGeos(THREE, list) {
    let total = 0;
    const prepped = [];
    for (let i = 0; i < list.length; i++) {
      const { geo, mat4, color } = list[i];
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (mat4) g.applyMatrix4(mat4);
      if (!g.attributes.normal) g.computeVertexNormals();
      prepped.push({ g, c: new THREE.Color(color) });
      total += g.attributes.position.count;
    }
    const pos = new Float32Array(total * 3);
    const norm = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    let off = 0;
    for (let i = 0; i < prepped.length; i++) {
      const { g, c } = prepped[i];
      const cnt = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      norm.set(g.attributes.normal.array, off * 3);
      for (let k = 0; k < cnt; k++) {
        const idx = (off + k) * 3;
        col[idx] = c.r; col[idx + 1] = c.g; col[idx + 2] = c.b;
      }
      off += cnt;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
    out.setAttribute("color", new THREE.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }

  function m4(THREE, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    const obj = new THREE.Object3D();
    obj.position.set(x, y, z);
    obj.scale.set(sx, sy, sz);
    obj.rotation.set(rx, ry, rz);
    obj.updateMatrix();
    return obj.matrix.clone();
  }

  function buildAll(THREE, opts = {}) {
    if (rootGroup && opts.scene) {
      opts.scene.remove(rootGroup);
      rootGroup.traverse(ch => {
        if (ch.isInstancedMesh) { ch.geometry?.dispose?.(); ch.material?.dispose?.(); ch.dispose?.(); }
      });
    }
    birds = []; fishes = [];
    if (typeof opts.getTerrainHeight === "function") getHeightFn = opts.getTerrainHeight;
    if (typeof opts.riverCenterZ === "function") riverCenterZFn = opts.riverCenterZ;
    if (typeof opts.riverHalfWidth === "function") riverHalfWidthFn = opts.riverHalfWidth;

    dummy = new THREE.Object3D();
    rootGroup = new THREE.Group();
    if (opts.scene) opts.scene.add(rootGroup);

    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
    const birdCount = isMobile ? 35 : 85;
    const fishCount = isMobile ? 20 : 55;

    const sph = new THREE.SphereGeometry(1, 6, 4);
    const ico = new THREE.IcosahedronGeometry(1, 0);
    const box = new THREE.BoxGeometry(1, 1, 1);

    const birdGeo = mergeColoredGeos(THREE, [
      { geo: sph, mat4: m4(THREE, 0, 0, 0, 0.76, 0.58, 2.45), color: 0x1c1714 },
      { geo: ico, mat4: m4(THREE, 0, 0.24, 2.95, 0.28, 0.22, 0.65), color: 0xf97316 },
      { geo: box, mat4: m4(THREE, -2.1, 0.15, 0.1, 3.4, 0.12, 1.10, 0, 0, 0.18), color: 0x14110f },
      { geo: box, mat4: m4(THREE,  2.1, 0.15, 0.1, 3.4, 0.12, 1.10, 0, 0, -0.18), color: 0x14110f }
    ]);
    const fishGeo = mergeColoredGeos(THREE, [
      { geo: sph, mat4: m4(THREE, 0, 0, 0, 0.82, 1.2, 3.3), color: 0xd97706 },
      { geo: ico, mat4: m4(THREE, 0, 0, -3.4, 0.20, 1.3, 1.2), color: 0xfbbf24 }
    ]);

    const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1, flatShading: true });
    birdIM = new THREE.InstancedMesh(birdGeo, vcMat, birdCount);
    fishIM = new THREE.InstancedMesh(fishGeo, vcMat, fishCount);
    birdIM.frustumCulled = fishIM.frustumCulled = false;

    for (let i = 0; i < birdCount; i++) {
      const isEagle = i % 6 === 0, isNearCenter = i < Math.ceil(birdCount * 0.52);
      birds.push({
        scale: 3.1 + (i % 3) * 0.45,
        centerX: isNearCenter ? (Math.random() - 0.5) * 12000 : (Math.random() - 0.5) * 42000,
        centerZ: isNearCenter ? (Math.random() - 0.5) * 12000 : (Math.random() - 0.5) * 42000,
        radius: isNearCenter ? (450 + Math.random() * 1400) : (1000 + Math.random() * 3000),
        altitude: (isEagle ? 460 : 180) + Math.random() * 340,
        angle: Math.random() * Math.PI * 2,
        speed: (isEagle ? 0.16 : 0.26) + Math.random() * 0.1,
        flapSpeed: isEagle ? 4.4 : 8.5,
        phase: Math.random() * Math.PI * 2
      });
    }
    for (let i = 0; i < fishCount; i++) {
      fishes.push({
        scale: 3.6 + Math.random() * 2.2,
        x: (Math.random() - 0.5) * 68000,
        laneRatio: (Math.random() - 0.5) * 1.1,
        dir: Math.random() > 0.5 ? 1 : -1,
        speed: 16 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2
      });
    }
    rootGroup.add(birdIM, fishIM);
    sph.dispose(); ico.dispose(); box.dispose();
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup || !birdIM) return;
    const camDist = opts && typeof opts.camDist === "number" ? opts.camDist : 10000;
    const isMobW = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
    rootGroup.visible = camDist < (isMobW ? 9500 : 18000);
    if (!rootGroup.visible) return;

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      b.angle += b.speed * dt;
      const bx = b.centerX + Math.cos(b.angle) * b.radius;
      const bz = b.centerZ + Math.sin(b.angle) * b.radius;
      const by = Math.max(getHeightFn(bx, bz) + 95, b.altitude + Math.sin(nowSec * 0.9 + b.phase) * 35);
      const bank = Math.sin(nowSec * b.flapSpeed + b.phase) * 0.24;
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, -b.angle, bank, "YXZ");
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      birdIM.setMatrixAt(i, dummy.matrix);
    }
    birdIM.instanceMatrix.needsUpdate = true;

    const showDetails = camDist < (isMobW ? 6500 : 14000);
    fishIM.visible = showDetails;
    if (showDetails) {
      for (let i = 0; i < fishes.length; i++) {
        const f = fishes[i];
        f.x += f.dir * f.speed * dt;
        if (f.x > 44000) f.x = -44000;
        if (f.x < -44000) f.x = 44000;
        const rz = riverCenterZFn(f.x), rw = riverHalfWidthFn(f.x);
        const fz = rz + f.laneRatio * rw * 0.75 + Math.sin(nowSec * 1.4 + f.phase) * 18;
        const yaw = (f.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) + Math.sin(nowSec * 6.5 + f.phase) * 0.14;
        dummy.position.set(f.x, -4.5, fz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(f.scale);
        dummy.updateMatrix();
        fishIM.setMatrixAt(i, dummy.matrix);
      }
      fishIM.instanceMatrix.needsUpdate = true;
    }
  }

  return { buildAll, update };
})();
