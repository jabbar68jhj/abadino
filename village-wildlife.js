/* =========================================================
   آبادینو | کاروان‌های جاده‌ای (کم‌جمعیت و پرجمعیت، بدون حیوان تکی در جاده)
   ========================================================= */

window.ABADINO_WILDLIFE = (() => {
  let group = null;
  let getHeightFn = null;
  const caravans = [];

  function createCamelMesh(THREE, scale = 1) {
    const camel = new THREE.Group();
    const furMat = new THREE.MeshStandardMaterial({ color: 0x9c6b36, roughness: 0.9 });
    const packMat = new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.85 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(22 * scale, 10 * scale, 9 * scale), furMat);
    body.position.y = 14 * scale;
    body.castShadow = true;
    camel.add(body);

    const hump = new THREE.Mesh(new THREE.SphereGeometry(5.5 * scale, 8, 6), furMat);
    hump.position.set(0, 20 * scale, 0);
    hump.scale.set(1.1, 0.85, 0.9);
    camel.add(hump);

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(11 * scale, 7 * scale, 10 * scale), packMat);
    cargo.position.set(0, 23 * scale, 0);
    cargo.castShadow = true;
    camel.add(cargo);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(5 * scale, 11 * scale, 5 * scale), furMat);
    neck.position.set(11 * scale, 20 * scale, 0);
    neck.rotation.z = -0.35;
    camel.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(7 * scale, 5 * scale, 5 * scale), furMat);
    head.position.set(15 * scale, 25 * scale, 0);
    camel.add(head);

    const legGeo = new THREE.BoxGeometry(2.6 * scale, 11 * scale, 2.6 * scale);
    const legOffsets = [
      [-8 * scale, -3 * scale],
      [-8 * scale, 3 * scale],
      [8 * scale, -3 * scale],
      [8 * scale, 3 * scale]
    ];
    for (const [lx, lz] of legOffsets) {
      const leg = new THREE.Mesh(legGeo, furMat);
      leg.position.set(lx, 5.5 * scale, lz);
      camel.add(leg);
    }

    return camel;
  }

  function spawnCaravan(THREE, dir, sizeType) {
    const isLarge = sizeType === "large";
    const count = isLarge ? (6 + Math.floor(Math.random() * 4)) : (2 + Math.floor(Math.random() * 2));
    const speed = isLarge ? (150 + Math.random() * 30) : (185 + Math.random() * 35);
    const spacing = 42;
    const startX = dir > 0 ? -46000 : 46000;
    const laneZ = dir > 0 ? -42 : 42;

    const caravanGroup = new THREE.Group();
    const members = [];

    for (let i = 0; i < count; i++) {
      const unit = createCamelMesh(THREE, 1.0);
      const offsetX = -dir * i * spacing;
      const zJitter = (Math.random() - 0.5) * 14;
      unit.position.set(startX + offsetX, 0, laneZ + zJitter);
      unit.rotation.y = dir > 0 ? 0 : Math.PI;
      caravanGroup.add(unit);
      members.push({ mesh: unit, offsetX, zJitter, phase: i * 1.1 });
    }

    group.add(caravanGroup);
    caravans.push({
      group: caravanGroup,
      members,
      dir,
      speed,
      headX: startX,
      laneZ
    });
  }

  function buildAll(THREE, opts) {
    if (group && opts.scene) opts.scene.remove(group);
    caravans.length = 0;
    getHeightFn = opts.getTerrainHeight || (() => 0);

    group = new THREE.Group();
    if (opts.scene) opts.scene.add(group);

    // شروع با یک کاروان کوچک و یک کاروان بزرگ در فاصله‌های دور
    spawnCaravan(THREE, 1, "small");
    setTimeout(() => {
      if (group) spawnCaravan(THREE, -1, "large");
    }, 6000);
  }

  let spawnCooldown = 14;

  function update(dt, nowSec, opts) {
    if (!group) return;
    const camDist = opts && typeof opts.camDist === "number" ? opts.camDist : 10000;
    group.visible = camDist < 32000;

    spawnCooldown -= dt;
    if (spawnCooldown <= 0 && caravans.length < 3 && window.THREE) {
      const dir = Math.random() > 0.5 ? 1 : -1;
      const sizeType = Math.random() > 0.5 ? "large" : "small";
      spawnCaravan(window.THREE, dir, sizeType);
      // وقفه بین کاروان‌ها تا یک‌سره نباشند
      spawnCooldown = 18 + Math.random() * 14;
    }

    for (let i = caravans.length - 1; i >= 0; i--) {
      const c = caravans[i];
      c.headX += c.dir * c.speed * dt;

      for (let m = 0; m < c.members.length; m++) {
        const item = c.members[m];
        const mx = c.headX + item.offsetX;
        const mz = c.laneZ + item.zJitter;
        const gy = getHeightFn ? getHeightFn(mx, mz) : 0;
        const bob = Math.abs(Math.sin(nowSec * 6.5 + item.phase)) * 1.4;
        item.mesh.position.set(mx, gy + bob, mz);
        item.mesh.rotation.z = Math.sin(nowSec * 6.5 + item.phase) * 0.05;
      }

      if ((c.dir > 0 && c.headX - c.members.length * 45 > 47000) ||
          (c.dir < 0 && c.headX + c.members.length * 45 < -47000)) {
        group.remove(c.group);
        caravans.splice(i, 1);
      }
    }
  }

  return { buildAll, update };
})();
