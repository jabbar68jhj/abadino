/* =========================================================
   آبادینو | محیط سه‌بعدی واقعی آبادی - Three.js
   Elevated Front View with a Slight Downward Angle
   ========================================================= */

window.ABADINO_VILLAGE = (() => {
  let api = null, playerData = null, canvas = null, renderer = null, scene = null, camera = null;
  let frameId = 0, clock = null, raycaster = null, pointer = null;
  let target = null, world = null, cloudGroup = null, cloudState = null;
  let isPointerDown = false, movedPointer = false, lastX = 0, lastY = 0, downX = 0, downY = 0;
  let pinchDistance = 0, startFov = 42, selectedRuinId = null, resizeObserver = null;
  let zoom = 42, initialized = false, disposed = false;

  const RUINS = [
    {
      id: 'ruin_qanat_tower',
      title: 'برج و دهانه خشتی قنات کهن',
      note: 'دیواره‌های خشتی در اثر فرسایش کویر ترک خورده و توده‌های گل در پای پی ریخته‌اند؛ چاه قنات در مرکز نیمه‌مسدود است.',
      x: -95, z: 80, w: 34, d: 24, h: 18, kind: 'tower'
    },
    {
      id: 'ruin_mud_granary',
      title: 'انبار غله خشتی و گلی فروریخته',
      note: 'سقف گنبدیِ خشتی فرو ریخته است؛ ردیف‌های خشت خام در دیواره سالم‌تر دیده می‌شوند و گلِ نرم دور تا دورش را گرفته.',
      x: 92, z: 125, w: 42, d: 28, h: 16, kind: 'granary'
    },
    {
      id: 'ruin_river_mill',
      title: 'آسیاب خشتی حاشیه رود',
      note: 'دیوارهای گلی کنار نوار سبزِ رودخانه فرسوده شده‌اند؛ تکه‌های خشت و گلِ خیس در حاشیه تلنبار شده‌اند.',
      x: -48, z: 250, w: 36, d: 24, h: 15, kind: 'mill'
    },
    {
      id: 'ruin_caravan_gate',
      title: 'دروازه و باروی خشتی کاروان‌سرا',
      note: 'بقایای یک کاروان‌سرای کویری با خشت‌های آفتاب‌خشک و توده‌های گلِ فروریخته از طاقِ شکسته.',
      x: 135, z: 285, w: 48, d: 30, h: 20, kind: 'gate'
    }
  ];

  const THREE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js';

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (window.__abadinoThreePromise) return window.__abadinoThreePromise;

    window.__abadinoThreePromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = THREE_CDN;
      s.async = true;

      s.onload = () => window.THREE
        ? resolve(window.THREE)
        : reject(new Error('Three.js بارگذاری نشد'));

      s.onerror = () => reject(new Error('دریافت کتابخانه سه‌بعدی ناموفق بود'));

      document.head.appendChild(s);
    });

    return window.__abadinoThreePromise;
  }

  const rand = (a, b) => a + Math.random() * (b - a);

  const mat = (color, roughness = .92) =>
    new THREE.MeshStandardMaterial({ color, roughness });

  function makeNoise(seed) {
    let x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function createTerrain() {
    const size = 2600, seg = 150;

    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = [];

    const c1 = new THREE.Color('#b99058');
    const c2 = new THREE.Color('#d7b77d');
    const c3 = new THREE.Color('#9c794c');

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);

      const n =
        Math.sin(x * .021) * Math.cos(z * .018) +
        Math.sin((x + z) * .047) * .22 +
        Math.cos(z * .008) * .35;

      const h = n * 1.35 + Math.sin(x * .006 + z * .004) * .8;

      pos.setY(i, h);

      const grain = makeNoise(i * .31) * .13;

      const col = c1.clone().lerp(
        c2,
        Math.max(0, Math.min(1, .38 + n * .18 + grain))
      );

      col.lerp(c3, Math.max(0, Math.min(.18, grain * .45)));

      colors.push(col.r, col.g, col.b);
    }

    geo.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(colors, 3)
    );

    geo.computeVertexNormals();

    const ground = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 1
      })
    );

    ground.receiveShadow = true;
    ground.position.z = 430;
    scene.add(ground);

    const duneMat = mat('#c5a16c');

    for (let i = 0; i < 34; i++) {
      const x = rand(-1100, 1100);
      const z = rand(-650, 1450);
      const r = rand(35, 115);

      const m = new THREE.Mesh(
        new THREE.SphereGeometry(1, 12, 8),
        duneMat
      );

      m.position.set(x, -1.7, z);
      m.scale.set(r * .95, rand(1.2, 3.8), r * .48);
      m.receiveShadow = true;

      scene.add(m);
    }
  }

  function ribbon(points, width, material, y = .15) {
    const verts = [];
    const indices = [];

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];

      const dx = next.x - prev.x;
      const dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;

      const ox = -dz / len * width * .5;
      const oz = dx / len * width * .5;

      verts.push(
        p.x + ox, y, p.z + oz,
        p.x - ox, y, p.z - oz
      );

      if (i < points.length - 1) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }

    const g = new THREE.BufferGeometry();

    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(verts, 3)
    );

    g.setIndex(indices);
    g.computeVertexNormals();

    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;

    scene.add(mesh);

    return mesh;
  }

  function createRiverAndGreenBelt() {
    const pts = [];

    for (let i = 0; i <= 100; i++) {
      const x = -1350 + i * 27;

      const z =
        205 +
        Math.sin(x * .0024) * 112 +
        Math.cos(x * .0009) * 58;

      pts.push(new THREE.Vector3(x, 0, z));
    }

    ribbon(
      pts,
      30,
      new THREE.MeshStandardMaterial({
        color: '#397f88',
        roughness: .26,
        metalness: .08
      }),
      .15
    );

    const green = new THREE.MeshStandardMaterial({
      color: '#667b43',
      roughness: 1
    });

    ribbon(
      pts.map(p => new THREE.Vector3(p.x, 0, p.z - 17)),
      23,
      green,
      .08
    );

    ribbon(
      pts.map(p => new THREE.Vector3(p.x, 0, p.z + 17)),
      23,
      green,
      .08
    );

    for (let i = 0; i < 88; i++) {
      const p = pts[Math.floor(rand(2, 98))];
      const side = Math.random() < .5 ? -1 : 1;

      const x = p.x + rand(-12, 12);
      const z = p.z + side * rand(20, 43);

      const bush = new THREE.Group();

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(.22, .38, 1.8, 5),
        mat('#6c5233')
      );

      trunk.position.y = .9;
      bush.add(trunk);

      const crown = new THREE.Mesh(
        new THREE.IcosahedronGeometry(rand(1.4, 2.7), 1),
        new THREE.MeshStandardMaterial({
          color: ['#667846', '#7d874a', '#536b3c'][i % 3],
          roughness: 1
        })
      );

      crown.position.y = 2.4;
      crown.scale.y = .72;

      bush.add(crown);

      bush.position.set(x, .2, z);
      bush.rotation.y = rand(0, 6.28);

      scene.add(bush);
    }
  }

  function createMountains() {
    const palettes = [
      '#89785f',
      '#9a876a',
      '#a99575',
      '#766d5d'
    ];

    for (let i = 0; i < 34; i++) {
      const x = -1450 + i * 70 + rand(-35, 35);
      const z = 1080 + rand(-95, 140);
      const h = rand(65, 210);
      const r = rand(75, 180);

      const g = new THREE.ConeGeometry(r, h, 7, 3);
      const p = g.attributes.position;

      for (let j = 0; j < p.count; j++) {
        const v = makeNoise(j * 1.7 + i * 19);

        p.setX(j, p.getX(j) * (0.82 + v * .32));
        p.setZ(j, p.getZ(j) * (0.82 + v * .32));
      }

      g.computeVertexNormals();

      const m = new THREE.Mesh(
        g,
        mat(palettes[i % palettes.length])
      );

      m.position.set(x, h * .48, z);
      m.rotation.y = rand(-.4, .4);
      m.receiveShadow = true;

      scene.add(m);
    }

    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(1, 12, 8),
        mat('#b29a76')
      );

      m.position.set(
        rand(-1400, 1400),
        rand(15, 35),
        rand(760, 1020)
      );

      m.scale.set(
        rand(80, 210),
        rand(25, 65),
        rand(45, 100)
      );

      scene.add(m);
    }
  }

  function addBrick(
    parent,
    x,
    y,
    z,
    w = 4.8,
    h = 2.1,
    d = 2.4,
    rotation = 0
  ) {
    const g = new THREE.BoxGeometry(w, h, d);

    const m = new THREE.Mesh(
      g,
      mat([
        '#b7834e',
        '#c4935c',
        '#d0a16b',
        '#a97849'
      ][Math.floor(Math.random() * 4)])
    );

    m.position.set(x, y, z);
    m.rotation.y = rotation;
    m.castShadow = true;
    m.receiveShadow = true;

    parent.add(m);

    return m;
  }

  function makeWall(
    parent,
    x,
    z,
    rows,
    cols,
    brickW = 5,
    brickH = 2.2,
    depth = 2.8,
    broken = false
  ) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (
          broken &&
          (
            (c > cols * .62 && r > rows * .38) ||
            (c < 1 && r > rows * .7)
          )
        ) {
          continue;
        }

        const stagger = (r % 2) * brickW * .5;

        addBrick(
          parent,
          x + (c - (cols - 1) / 2) * brickW + stagger,
          yFor(r, brickH),
          z,
          brickW * .97,
          brickH * .94,
          depth,
          rand(-.025, .025)
        );
      }
    }
  }

  function yFor(row, h) {
    return row * h + h * .5;
  }

  function createMudPile(parent, x, z, scale = 1) {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 2),
      mat('#a77d50')
    );

    m.position.set(x, 1.3, z);

    m.scale.set(
      rand(8, 13) * scale,
      rand(2.2, 4.2) * scale,
      rand(5, 9) * scale
    );

    m.rotation.set(
      rand(-.1, .1),
      rand(0, 6.2),
      rand(-.1, .1)
    );

    m.castShadow = true;
    m.receiveShadow = true;

    parent.add(m);

    for (let i = 0; i < 8; i++) {
      addBrick(
        parent,
        x + rand(-9, 9) * scale,
        rand(.7, 3) * scale,
        z + rand(-7, 7) * scale,
        rand(3.2, 5.2) * scale,
        rand(1.2, 2) * scale,
        rand(1.8, 2.8) * scale,
        rand(-.7, .7)
      );
    }
  }

  function createRuin(def) {
    const root = new THREE.Group();

    root.position.set(def.x, 0, def.z);
    root.userData.ruinId = def.id;

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(def.w, 1.1, def.d),
      mat('#92704b')
    );

    base.position.y = .25;
    base.receiveShadow = true;

    root.add(base);

    const rows = Math.floor(def.h / 2.2);
    const col = Math.max(5, Math.floor(def.w / 5));

    makeWall(
      root,
      -def.w * .24,
      -def.d * .43,
      rows,
      Math.max(3, Math.floor(col * .53)),
      5, 2.2, 3, true
    );

    makeWall(
      root,
      def.w * .39,
      0,
      Math.max(3, rows - 3),
      Math.max(3, Math.floor(col * .35)),
      5, 2.2, 3, true
    );

    makeWall(
      root,
      0,
      def.d * .42,
      Math.max(2, rows - 4),
      Math.max(4, col),
      5, 2.2, 3, true
    );

    for (let i = 0; i < 12; i++) {
      const b = addBrick(
        root,
        rand(-def.w * .42, def.w * .42),
        rand(.8, 5),
        rand(-def.d * .45, def.d * .45),
        rand(3.5, 5.4),
        rand(1.5, 2.3),
        rand(2, 3.3),
        rand(-.22, .22)
      );

      if (i % 3 === 0) {
        b.rotation.z = rand(-.18, .18);
      }
    }

    for (let i = 0; i < 8; i++) {
      createMudPile(
        root,
        rand(-def.w * .55, def.w * .55),
        rand(-def.d * .6, def.d * .6),
        rand(.65, 1.05)
      );
    }

    for (let i = 0; i < 15; i++) {
      addBrick(
        root,
        rand(-def.w * .62, def.w * .62),
        rand(.55, 1.1),
        rand(-def.d * .68, def.d * .68),
        rand(3, 5.4),
        rand(1.1, 1.7),
        rand(1.8, 3),
        rand(-1, 1)
      );
    }

    const dark = new THREE.Mesh(
      new THREE.CylinderGeometry(5, 6, .35, 18),
      mat('#42382b')
    );

    dark.position.set(-def.w * .1, .18, 0);

    root.add(dark);

    scene.add(root);

    return root;
  }

  function createDistantDetails() {
    const rockMat = mat('#9e815c');

    for (let i = 0; i < 95; i++) {
      const r = rand(.8, 2.8);

      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 0),
        rockMat
      );

      rock.position.set(
        rand(-1100, 1100),
        r * .45,
        rand(-300, 1150)
      );

      rock.rotation.set(
        rand(0, 1),
        rand(0, 6),
        rand(0, 1)
      );

      rock.scale.y = .55;

      scene.add(rock);
    }
  }

  function buildCloudCurtain() {
    cloudGroup = new THREE.Group();

    camera.add(cloudGroup);
    cloudGroup.position.set(0, 0, -70);

    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#eee9df',
      roughness: 1,
      transparent: true,
      opacity: .97,
      depthWrite: false
    });

    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 7; col++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(rand(28, 42), 12, 9),
          cloudMat.clone()
        );

        puff.position.set(
          (col - 3) * 64 + rand(-15, 15),
          (row - 2) * 48 + rand(-14, 14),
          0
        );

        puff.scale.set(
          rand(1.2, 1.8),
          rand(.7, 1.05),
          .55
        );

        cloudGroup.add(puff);
      }
    }

    cloudGroup.visible = false;
  }

  function startCloudTransition() {
    if (!cloudGroup) return;

    cloudGroup.visible = true;
    cloudGroup.position.set(0, 0, -70);
    cloudGroup.scale.set(1.45, 1.35, 1);

    cloudState = {
      t: 0,
      phase: 'cover'
    };
  }

  function updateClouds(dt) {
    if (!cloudState || !cloudGroup) return;

    cloudState.t += dt;

    if (cloudState.phase === 'cover') {
      const p = Math.min(1, cloudState.t / 0.68);

      cloudGroup.position.z = -Math.max(0, 1 - p) * 45;

      if (p >= 1) {
        cloudState.phase = 'reveal';
        cloudState.t = 0;
      }
    } else {
      const p = Math.min(1, cloudState.t / 1.35);
      const e = p * p * (3 - 2 * p);

      cloudGroup.position.x = -e * 1050;
      cloudGroup.position.y = e * 420;

      cloudGroup.children.forEach(o => {
        o.material.opacity = 1 - e;
      });

      if (p >= 1) {
        cloudGroup.visible = false;
        cloudState = null;
      }
    }
  }

  function setupScene() {
    scene = new THREE.Scene();

    scene.background = new THREE.Color('#b9c9c8');
    scene.fog = new THREE.FogExp2('#c8b99e', .00048);

    camera = new THREE.PerspectiveCamera(zoom, 1, .1, 4200);

    target = new THREE.Vector3(0, 0, 410);

    camera.position.set(0, 190, -175);
    camera.lookAt(target);

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 1.65)
    );

    renderer.setSize(
      canvas.clientWidth || innerWidth,
      canvas.clientHeight || innerHeight,
      false
    );

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    scene.add(
      new THREE.HemisphereLight('#f4e9d2', '#765a3c', 2.0)
    );

    const sun = new THREE.DirectionalLight('#fff0d4', 3.1);

    sun.position.set(-360, 620, -220);
    sun.castShadow = true;

    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -650;
    sun.shadow.camera.right = 650;
    sun.shadow.camera.top = 700;
    sun.shadow.camera.bottom = -400;

    scene.add(sun);

    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
    clock = new THREE.Clock();

    createTerrain();
    createMountains();
    createRiverAndGreenBelt();
    createDistantDetails();

    world = new THREE.Group();
    scene.add(world);

    RUINS.forEach(r => world.add(createRuin(r)));

    buildCloudCurtain();
  }

  function resize() {
    if (!renderer || !camera) return;

    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;

    renderer.setSize(w, h, false);

    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function showRuinInfo(ruin) {
    const card = document.getElementById('village-ruin-card');

    if (!card) return;

    document.getElementById('ruin-card-title').textContent =
      '🏚️ ' + ruin.title;

    document.getElementById('ruin-card-desc').textContent =
      ruin.note;

    card.classList.remove('hidden');
  }

  function hideRuinInfo() {
    selectedRuinId = null;

    const card = document.getElementById('village-ruin-card');

    if (card) card.classList.add('hidden');
  }

  function pickRuin(clientX, clientY) {
    if (cloudState) return;

    const rect = canvas.getBoundingClientRect();

    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);

    const hits = raycaster.intersectObjects(world.children, true);

    const obj = hits.find(h => {
      let p = h.object;

      while (p && p !== world) {
        if (p.userData.ruinId) return true;
        p = p.parent;
      }

      return false;
    });

    if (obj) {
      let p = obj.object;

      while (p && p !== world && !p.userData.ruinId) {
        p = p.parent;
      }

      const id = p && p.userData.ruinId;
      const r = RUINS.find(x => x.id === id);

      if (r) {
        selectedRuinId = id;
        showRuinInfo(r);

        if (api?.playChime) {
          api.playChime(587.33, .1);
        }

        return;
      }
    }

    hideRuinInfo();
  }

  function setZoom(v) {
    zoom = Math.max(24, Math.min(68, v));

    camera.fov = zoom;
    camera.updateProjectionMatrix();
  }

  function bindControls() {
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';

    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' && e.isPrimary === false) return;

      isPointerDown = true;
      movedPointer = false;

      downX = lastX = e.clientX;
      downY = lastY = e.clientY;

      canvas.setPointerCapture?.(e.pointerId);
      canvas.style.cursor = 'grabbing';
    });

    canvas.addEventListener('pointermove', e => {
      if (!isPointerDown) return;

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;

      if (
        Math.hypot(
          e.clientX - downX,
          e.clientY - downY
        ) > 5
      ) {
        movedPointer = true;
      }

      const scale = (zoom / 42) * 1.15;

      target.x -= dx * scale;
      target.z += dy * scale * 1.35;

      target.x = Math.max(-950, Math.min(950, target.x));
      target.z = Math.max(80, Math.min(850, target.z));

      camera.position.x = target.x;
      camera.position.z = target.z - 585;

      camera.lookAt(target);

      lastX = e.clientX;
      lastY = e.clientY;
    });

    const end = e => {
      if (!isPointerDown) return;

      isPointerDown = false;
      canvas.style.cursor = 'grab';

      if (!movedPointer) {
        pickRuin(e.clientX, e.clientY);
      }
    };

    canvas.addEventListener('pointerup', end);

    canvas.addEventListener('pointercancel', () => {
      isPointerDown = false;
      canvas.style.cursor = 'grab';
    });

    canvas.addEventListener(
      'wheel',
      e => {
        e.preventDefault();

        setZoom(zoom + (e.deltaY < 0 ? -2.8 : 2.8));
      },
      { passive: false }
    );

    canvas.addEventListener(
      'touchstart',
      e => {
        if (e.touches.length === 2) {
          pinchDistance = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );

          startFov = zoom;
        }
      },
      { passive: true }
    );

    canvas.addEventListener(
      'touchmove',
      e => {
        if (e.touches.length === 2 && pinchDistance) {
          const d = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );

          setZoom(startFov * pinchDistance / d);
        }
      },
      { passive: true }
    );

    canvas.addEventListener(
      'touchend',
      () => {
        pinchDistance = 0;
      },
      { passive: true }
    );

    document
      .getElementById('btn-village-center')
      ?.addEventListener('click', () => {
        target.set(0, 0, 410);

        camera.position.set(0, 190, -175);
        camera.lookAt(target);

        setZoom(42);
        hideRuinInfo();

        if (api?.playChime) {
          api.playChime(523.25, .1);
        }
      });

    document
      .getElementById('btn-village-zoom-in')
      ?.addEventListener('click', () => {
        setZoom(zoom - 5);

        if (api?.playChime) {
          api.playChime(622, .08);
        }
      });

    document
      .getElementById('btn-village-zoom-out')
      ?.addEventListener('click', () => {
        setZoom(zoom + 5);

        if (api?.playChime) {
          api.playChime(440, .08);
        }
      });

    document
      .getElementById('btn-village-back')
      ?.addEventListener('click', () => {
        if (api?.playChime) {
          api.playChime(440, .09);
        }

        close();

        if (api?.onBackToWorld) {
          api.onBackToWorld();
        }
      });

    document
      .getElementById('btn-close-ruin-card')
      ?.addEventListener('click', hideRuinInfo);
  }

  function animate() {
    if (disposed || !renderer) return;

    frameId = requestAnimationFrame(animate);

    const dt = Math.min(.05, clock.getDelta());

    updateClouds(dt);
    renderer.render(scene, camera);
  }

  function showLoadError(message) {
    const old = document.getElementById('abadino-3d-error');

    if (old) old.remove();

    const box = document.createElement('div');

    box.id = 'abadino-3d-error';
    box.dir = 'rtl';

    box.style.cssText =
      'position:absolute;inset:50% 18px auto;transform:translateY(-50%);' +
      'z-index:80;background:#211b14ee;color:#fff0d1;' +
      'border:1px solid #b68b4d;border-radius:16px;padding:18px;' +
      'text-align:center;font:14px Vazirmatn,sans-serif;line-height:2';

    box.textContent =
      'بارگذاری محیط سه‌بعدی انجام نشد. اتصال اینترنت را بررسی و دوباره وارد آبادی شوید. (' +
      message +
      ')';

    document
      .getElementById('stage-village')
      ?.appendChild(box);
  }

  async function ensureScene() {
    if (initialized) return;

    try {
      await loadThree();

      if (!canvas) return;

      setupScene();
      bindControls();

      window.addEventListener('resize', resize);

      if (window.ResizeObserver) {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(canvas);
      }

      initialized = true;

    } catch (e) {
      console.error('Abadino 3D:', e);

      showLoadError(e.message || 'خطای گرافیکی');
    }
  }

  function close() {
    if (frameId) {
      cancelAnimationFrame(frameId);
    }

    frameId = 0;
    cloudState = null;

    hideRuinInfo();

    const stage = document.getElementById('stage-village');

    if (stage) {
      stage.classList.add('hidden');
    }
  }

  return {
    init(callbacks) {
      api = callbacks || {};

      canvas = document.getElementById('village-canvas');

      if (!canvas) return;
    },

    async open(data) {
      playerData = data || {};

      const stage = document.getElementById('stage-village');

      if (!stage) return;

      stage.classList.remove('hidden');

      const title = document.getElementById('village-hud-title');

      if (title) {
        title.textContent =
          `${playerData.abadiName || 'آبادی'} • ${playerData.city || ''}`;
      }

      await ensureScene();

      if (!renderer) return;

      resize();

      target.set(0, 0, 410);

      camera.position.set(0, 190, -175);
      camera.lookAt(target);

      setZoom(42);
      hideRuinInfo();
      startCloudTransition();

      if (frameId) {
        cancelAnimationFrame(frameId);
      }

      disposed = false;

      clock.start();

      frameId = requestAnimationFrame(animate);
    },

    close
  };
})();
