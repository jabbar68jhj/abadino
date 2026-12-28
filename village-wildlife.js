/* =========================================================
   آبادینو | ماژول حیات‌وحش بهینه‌شده با InstancedMesh (village-wildlife.js)
   - تمام پرندگان (عقاب و مرغ دریایی) با انیمیشن بال‌زدن: فقط ۳ Draw Call
   - تمام ماهی‌های رودخانه با انیمیشن دم: فقط ۲ Draw Call
   - مجموع کل حیات‌وحش کل نقشه: ۵ Draw Call ثابت
   ========================================================= */

window.ABADINO_WILDLIFE = (() => {
  let rootGroup = null;
  let birds = [];
  let fishes = [];

  let birdBodyIM = null, birdWingLIM = null, birdWingRIM = null;
  let fishBodyIM = null, fishTailIM = null;
  let dummy = null, dummy2 = null;

  let getHeightFn = () => 0;
  let riverCenterZFn = () => 48000;
  let riverHalfWidthFn = () => 1200;

  function mergeGeos(THREE, list) {
    let total = 0;
    const prepped = [];
    for (let i = 0; i < list.length; i++) {
      const { geo, mat4 } = list[i];
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (mat4) g.applyMatrix4(mat4);
      if (!g.attributes.normal) g.computeVertexNormals();
      prepped.push(g);
      total += g.attributes.position.count;
    }
    const pos = new Float32Array(total * 3);
    const norm = new Float32Array(total * 3);
    let off = 0;
    for (let i = 0; i < prepped.length; i++) {
      const g = prepped[i];
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      norm.set(g.attributes.normal.array, off * 3);
      off += c;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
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
        if (ch.isInstancedMesh) {
          ch.geometry?.dispose?.();
          ch.material?.dispose?.();
          ch.dispose?.();
        }
      });
    }
    birds = [];
    fishes = [];

    if (typeof opts.getTerrainHeight === "function") getHeightFn = opts.getTerrainHeight;
    if (typeof opts.riverCenterZ === "function") riverCenterZFn = opts.riverCenterZ;
    if (typeof opts.riverHalfWidth === "function") riverHalfWidthFn = opts.riverHalfWidth;

    dummy = new THREE.Object3D();
    dummy2 = new THREE.Object3D();
    rootGroup = new THREE.Group();
    if (opts.scene) opts.scene.add(rootGroup);

    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
    const birdCount = isMobile ? 35 : 85;
    const fishCount = isMobile ? 20 : 55;

    const sph = new THREE.SphereGeometry(1, 7, 5);
    const ico = new THREE.IcosahedronGeometry(1, 0);
    const wingInner = new THREE.BoxGeometry(1.8, 0.12, 1.15);
    const wingOuter = new THREE.BoxGeometry(1.6, 0.09, 0.85);

    const birdBodyGeo = mergeGeos(THREE, [
      { geo: sph, mat4: m4(THREE, 0, 0, 0, 0.72, 0.58, 2.45) },
      { geo: sph, mat4: m4(THREE, 0, 0.32, 2.25, 0.62, 0.58, 0.72) },
      { geo: ico, mat4: m4(THREE, 0, 0.24, 3.05, 0.24, 0.20, 0.55) },
      { geo: ico, mat4: m4(THREE, 0, 0.08, -2.55, 0.85, 0.08, 0.95) }
    ]);
    const birdWingLGeo = mergeGeos(THREE, [
      { geo: wingInner, mat4: m4(THREE, -0.9, 0, -0.1) },
      { geo: wingOuter, mat4: m4(THREE, -2.6, 0, -0.25) }
    ]);
    const birdWingRGeo = mergeGeos(THREE, [
      { geo: wingInner, mat4: m4(THREE, 0.9, 0, -0.1) },
      { geo: wingOuter, mat4: m4(THREE, 2.6, 0, -0.25) }
    ]);

    const birdBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.05, flatShading: true });
    const birdWingMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.05, flatShading: true, side: THREE.DoubleSide });

    birdBodyIM = new THREE.InstancedMesh(birdBodyGeo, birdBodyMat, birdCount);
    birdWingLIM = new THREE.InstancedMesh(birdWingLGeo, birdWingMat, birdCount);
    birdWingRIM = new THREE.InstancedMesh(birdWingRGeo, birdWingMat, birdCount);
    birdBodyIM.frustumCulled = birdWingLIM.frustumCulled = birdWingRIM.frustumCulled = false;

    const eagleCol = new THREE.Color(0x5c3e28), eagleWingCol = new THREE.Color(0x3b2617);
    const gullCol = new THREE.Color(0xf1f5f9), gullWingCol = new THREE.Color(0x94a3b8);

    for (let i = 0; i < birdCount; i++) {
      const isEagle = i % 6 === 0, isNearCenter = i < Math.ceil(birdCount * 0.52);
      birdBodyIM.setColorAt(i, isEagle ? eagleCol : gullCol);
      birdWingLIM.setColorAt(i, isEagle ? eagleWingCol : gullWingCol);
      birdWingRIM.setColorAt(i, isEagle ? eagleWingCol : gullWingCol);
      birds.push({
        scale: isEagle ? 3.8 : 2.5,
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
    birdBodyIM.instanceColor.needsUpdate = true;
    birdWingLIM.instanceColor.needsUpdate = true;
    birdWingRIM.instanceColor.needsUpdate = true;
    rootGroup.add(birdBodyIM, birdWingLIM, birdWingRIM);

    const fishBodyGeo = mergeGeos(THREE, [
      { geo: sph, mat4: m4(THREE, 0, 0, 0, 0.82, 1.2, 3.3) },
      { geo: ico, mat4: m4(THREE, 0, 1.22, -0.2, 0.16, 0.72, 0.92) }
    ]);
    const fishTailGeo = mergeGeos(THREE, [
      { geo: ico, mat4: m4(THREE, 0, 0, -1.05, 0.18, 1.3, 1.15) }
    ]);
    const fishMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.2, flatShading: true, side: THREE.DoubleSide });
    fishBodyIM = new THREE.InstancedMesh(fishBodyGeo, fishMat, fishCount);
    fishTailIM = new THREE.InstancedMesh(fishTailGeo, fishMat, fishCount);
    fishBodyIM.frustumCulled = fishTailIM.frustumCulled = false;

    const fishColors = [new THREE.Color(0x475569), new THREE.Color(0xd97706), new THREE.Color(0x0284c7), new THREE.Color(0xe2e8f0)];
    const finColors = [new THREE.Color(0x38bdf8), new THREE.Color(0xfbbf24), new THREE.Color(0xe0f2fe), new THREE.Color(0x64748b)];

    for (let i = 0; i < fishCount; i++) {
      const pi = i % fishColors.length;
      fishBodyIM.setColorAt(i, fishColors[pi]);
      fishTailIM.setColorAt(i, finColors[pi]);
      fishes.push({
        scale: 3.6 + Math.random() * 2.2,
        x: (Math.random() - 0.5) * 68000,
        laneRatio: (Math.random() - 0.5) * 1.1,
        dir: Math.random() > 0.5 ? 1 : -1,
        speed: 16 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2
      });
    }
    fishBodyIM.instanceColor.needsUpdate = true;
    fishTailIM.instanceColor.needsUpdate = true;
    rootGroup.add(fishBodyIM, fishTailIM);

    sph.dispose(); ico.dispose(); wingInner.dispose(); wingOuter.dispose();
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup || !birdBodyIM) return;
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
      const yaw = -b.angle;
      const sc = b.scale;
      const flap = Math.sin(nowSec * b.flapSpeed + b.phase) * 0.52;

      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      birdBodyIM.setMatrixAt(i, dummy.matrix);

      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const wxL = -0.55 * sc, wz = 0.3 * sc, wy = 0.15 * sc;
      dummy2.position.set(bx + wxL * cosY + wz * sinY, by + wy, bz - wxL * sinY + wz * cosY);
      dummy2.rotation.set(0, yaw, flap, "YXZ");
      dummy2.scale.setScalar(sc);
      dummy2.updateMatrix();
      birdWingLIM.setMatrixAt(i, dummy2.matrix);

      const wxR = 0.55 * sc;
      dummy2.position.set(bx + wxR * cosY + wz * sinY, by + wy, bz - wxR * sinY + wz * cosY);
      dummy2.rotation.set(0, yaw, -flap, "YXZ");
      dummy2.scale.setScalar(sc);
      dummy2.updateMatrix();
      birdWingRIM.setMatrixAt(i, dummy2.matrix);
    }
    birdBodyIM.instanceMatrix.needsUpdate = true;
    birdWingLIM.instanceMatrix.needsUpdate = true;
    birdWingRIM.instanceMatrix.needsUpdate = true;

    const showDetails = camDist < (isMobW ? 6500 : 14000);
    fishBodyIM.visible = showDetails;
    fishTailIM.visible = showDetails;
    if (showDetails) {
      for (let i = 0; i < fishes.length; i++) {
        const f = fishes[i];
        f.x += f.dir * f.speed * dt;
        if (f.x > 44000) f.x = -44000;
        if (f.x < -44000) f.x = 44000;
        const rz = riverCenterZFn(f.x), rw = riverHalfWidthFn(f.x);
        const fz = rz + f.laneRatio * rw * 0.75 + Math.sin(nowSec * 1.4 + f.phase) * 18;
        const yaw = f.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        const sc = f.scale;

        dummy.position.set(f.x, -4.5, fz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        fishBodyIM.setMatrixAt(i, dummy.matrix);

        const tailWag = Math.sin(nowSec * 8.5 + f.phase) * 0.45;
        dummy2.position.set(f.x - f.dir * 3.0 * sc, -4.5, fz);
        dummy2.rotation.set(0, yaw + tailWag, 0);
        dummy2.scale.setScalar(sc);
        dummy2.updateMatrix();
        fishTailIM.setMatrixAt(i, dummy2.matrix);
      }
      fishBodyIM.instanceMatrix.needsUpdate = true;
      fishTailIM.instanceMatrix.needsUpdate = true;
    }
  }

  return { buildAll, update };
})();
