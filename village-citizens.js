/* =========================================================
   آبادینو | رهگذران مداوم جاده (تک‌نفره و گروهی)
   ========================================================= */

window.ABADINO_CITIZENS = (() => {
  let group = null;
  let getHeightFn = null;
  const walkers = [];

  const robeColors = [0x8b4513, 0x3b5998, 0xc89d54, 0x5c3a21, 0x4a5568];

  function createPersonMesh(THREE, colorHex) {
    const person = new THREE.Group();
    const clothMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.75 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 11, 7), clothMat);
    torso.position.y = 9.5;
    torso.castShadow = true;
    person.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(2.8, 8, 6), skinMat);
    head.position.y = 17.2;
    head.castShadow = true;
    person.add(head);

    return person;
  }

  function spawnWalkerOrGroup(THREE) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    const isGroup = Math.random() > 0.45;
    const count = isGroup ? (2 + Math.floor(Math.random() * 3)) : 1;
    const baseSpeed = 95 + Math.random() * 35;
    const startX = dir > 0 ? -45000 : 45000;
    const laneZ = (dir > 0 ? -18 : 18) + (Math.random() - 0.5) * 18;
    const col = robeColors[Math.floor(Math.random() * robeColors.length)];

    for (let i = 0; i < count; i++) {
      const mesh = createPersonMesh(THREE, col);
      const offsetX = -dir * i * 16 + (Math.random() - 0.5) * 5;
      const offsetZ = (Math.random() - 0.5) * 10;
      mesh.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      group.add(mesh);

      walkers.push({
        mesh,
        dir,
        speed: baseSpeed * (0.95 + Math.random() * 0.1),
        x: startX + offsetX,
        z: laneZ + offsetZ,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function buildAll(THREE, opts) {
    if (group && opts.scene) opts.scene.remove(group);
    walkers.length = 0;
    getHeightFn = opts.getTerrainHeight || (() => 0);

    group = new THREE.Group();
    if (opts.scene) opts.scene.add(group);

    // پخش اولیه رهگذران در طول مسیر تا از همان لحظه اول رفت‌وآمد مداوم دیده شود
    if (window.THREE) {
      for (let k = 0; k < 18; k++) {
        spawnWalkerOrGroup(window.THREE);
        const last = walkers[walkers.length - 1];
        if (last) last.x = (Math.random() - 0.5) * 76000;
      }
    }
  }

  let spawnTimer = 2.5;

  function update(dt, nowSec, opts) {
    if (!group) return;
    const camDist = opts && typeof opts.camDist === "number" ? opts.camDist : 10000;
    group.visible = camDist < 26000;

    spawnTimer -= dt;
    if (spawnTimer <= 0 && walkers.length < 36 && window.THREE) {
      spawnWalkerOrGroup(window.THREE);
      spawnTimer = 2.2 + Math.random() * 2.8;
    }

    for (let i = walkers.length - 1; i >= 0; i--) {
      const w = walkers[i];
      w.x += w.dir * w.speed * dt;
      const gy = getHeightFn ? getHeightFn(w.x, w.z) : 0;
      const stepBob = Math.abs(Math.sin(nowSec * 7.5 + w.phase)) * 1.1;

      w.mesh.position.set(w.x, gy + stepBob, w.z);
      w.mesh.rotation.z = Math.sin(nowSec * 7.5 + w.phase) * 0.06;

      if (Math.abs(w.x) > 47500) {
        group.remove(w.mesh);
        walkers.splice(i, 1);
      }
    }
  }

  return { buildAll, update };
})();
