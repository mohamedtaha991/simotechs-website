// هيرو المدينة: خريطة ثلاثية الأبعاد للرياض مرسومة في المتصفح بمكتبة three.js.
// التسلسل: شبكة الطرق تُرسم من المركز للخارج، ثم ترتفع المباني، ثم تظهر طبقة الكثافة، ثم دوران بطيء.
// المدينة مولّدة بقواعد ثابتة (بذرة عشوائية ثابتة) على نمط الرياض: شبكة شوارع، طريق الملك فهد، الطرق الدائرية،
// وتجمعات الأبراج في العليا والمركز المالي. ليست بيانات حقيقية. لمن يفضّل تقليل الحركة تظهر الحالة النهائية مباشرة.
(function () {
  const host = document.getElementById("city");
  const canvas = document.getElementById("cityCanvas");
  if (!host || !canvas) return;
  const chips = [...host.querySelectorAll(".layers li")];
  // بدون WebGL: تظهر الصورة الاحتياطية (مخفية افتراضيًا حتى لا تومض قبل الخريطة) وتُفعَّل كل الطبقات
  const allOn = () => { host.classList.add("nogl"); chips.forEach((c) => c.classList.add("on")); };
  if (!window.THREE) { allOn(); return; }
  const T = window.THREE;

  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" }); }
  catch (e) { allOn(); return; }

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rtl = document.documentElement.dir === "rtl";
  const small = () => host.clientWidth < 900;

  // رقم عشوائي ثابت البذرة، حتى تخرج المدينة نفسها في كل زيارة
  let seed = 20261202;
  const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  const BG = 0xf7fbfe; // خلفية فاتحة
  const scene = new T.Scene();
  scene.background = new T.Color(BG);
  scene.fog = new T.Fog(BG, 170, 430);
  const camera = new T.PerspectiveCamera(38, 1, 1, 4000);
  scene.add(new T.AmbientLight(0xffffff, 0.62));
  const sun = new T.DirectionalLight(0xffffff, 0.7); sun.position.set(-80, 160, 60); scene.add(sun);

  const city = new T.Group(); city.rotation.y = -0.18; scene.add(city);

  // حدود المدينة: دائرة بحافة غير منتظمة
  const R = 112;
  const inside = (x, z) => { const a = Math.atan2(z, x); const r = R * (0.86 + 0.1 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7)); return x * x + z * z < r * r; };

  const ground = new T.Mesh(new T.CircleGeometry(420, 64), new T.MeshBasicMaterial({ color: 0xf7fbfe }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; city.add(ground);

  // ---------- الطرق ----------
  const G = 6; // مسافة الشبكة
  const minor = [];
  for (let gx = -R; gx <= R; gx += G) for (let gz = -R; gz <= R; gz += G) {
    if (inside(gx, gz) && inside(gx + G, gz) && rnd() > 0.18) minor.push([gx, gz, gx + G, gz]);
    if (inside(gx, gz) && inside(gx, gz + G) && rnd() > 0.18) minor.push([gx, gz, gx, gz + G]);
  }
  // الطرق الرئيسية: طريق الملك فهد والعليا (شمال-جنوب)، طريق مكة (شرق-غرب)، والدائري الشمالي والشرقي والجنوبي
  const majorsDef = [
    [[0, -125], [0, 125]], [[-7, -110], [-7, 60]], [[-118, 8], [112, 8]],
    [[-92, -72], [80, -72]], [[78, -80], [78, 86]], [[-104, 92], [78, 82]], [[-104, -60], [-104, 92]]
  ];
  const majors = [];
  majorsDef.forEach(([[x1, z1], [x2, z2]]) => {
    const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 2);
    for (let i = 0; i < n; i++) majors.push([x1 + (x2 - x1) * i / n, z1 + (z2 - z1) * i / n, x1 + (x2 - x1) * (i + 1) / n, z1 + (z2 - z1) * (i + 1) / n]);
  });
  const byDist = (s) => Math.hypot((s[0] + s[2]) / 2, (s[1] + s[3]) / 2);
  minor.sort((a, b) => byDist(a) - byDist(b));
  majors.sort((a, b) => byDist(a) - byDist(b));

  const lineGeo = new T.BufferGeometry();
  const lp = new Float32Array(minor.length * 6);
  minor.forEach((s, i) => lp.set([s[0], 0.06, s[1], s[2], 0.06, s[3]], i * 6));
  lineGeo.setAttribute("position", new T.BufferAttribute(lp, 3));
  const roads = new T.LineSegments(lineGeo, new T.LineBasicMaterial({ color: 0x5f9cc8, transparent: true, opacity: 0.85 }));
  city.add(roads);

  // الطرق الرئيسية شرائط مضيئة بعرض ثابت
  const W = 0.9, rp = new Float32Array(majors.length * 18);
  majors.forEach((s, i) => {
    const dx = s[2] - s[0], dz = s[3] - s[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * W, nz = dx / L * W, y = 0.1;
    rp.set([s[0] + nx, y, s[1] + nz, s[0] - nx, y, s[1] - nz, s[2] + nx, y, s[3] + nz,
            s[2] + nx, y, s[3] + nz, s[0] - nx, y, s[1] - nz, s[2] - nx, y, s[3] - nz], i * 18);
  });
  const ribbonGeo = new T.BufferGeometry(); ribbonGeo.setAttribute("position", new T.BufferAttribute(rp, 3));
  const ribbons = new T.Mesh(ribbonGeo, new T.MeshBasicMaterial({ color: 0x0079c1, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }));
  city.add(ribbons);

  // ---------- المباني ----------
  const towers = [[-4, -50, 20, 14], [-4, -14, 16, 18], [-2, 6, 12, 14], [30, 30, 7, 26]]; // [x, z, ارتفاع إضافي, انتشار]
  const nearMajor = (x, z) => Math.abs(x) < 2.2 || Math.abs(x + 7) < 2 || Math.abs(z - 8) < 2.2 || Math.abs(z + 72) < 2.2 || Math.abs(x - 78) < 2.2;
  const blds = [];
  const keep = small() ? 0.55 : 1;
  for (let gx = -R; gx < R; gx += G) for (let gz = -R; gz < R; gz += G) {
    const cx = gx + G / 2, cz = gz + G / 2;
    if (!inside(cx, cz)) continue;
    const per = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < per; k++) {
      if (rnd() > keep) continue;
      const w = 1.2 + rnd() * 2.2, d = 1.2 + rnd() * 2.2;
      const x = gx + 0.8 + w / 2 + rnd() * (G - 1.6 - w), z = gz + 0.8 + d / 2 + rnd() * (G - 1.6 - d);
      if (nearMajor(x, z)) continue;
      let h = 0.5 + rnd() * 1.8;
      towers.forEach(([tx, tz, th, ts]) => { const q = ((x - tx) ** 2 + (z - tz) ** 2) / (2 * ts * ts); h += th * Math.exp(-q) * (0.4 + rnd() * 0.9); });
      blds.push({ x, z, w, d, h, delay: Math.hypot(x, z) / R });
    }
  }
  // معالم: برج المملكة والفيصلية وأبراج المركز المالي
  [[-3, -15, 3, 3, 30], [-1.5, 5, 3.4, 3.4, 24], [-6, -52, 3, 3, 28], [-1, -47, 2.6, 2.6, 22]].forEach(([x, z, w, d, h]) => blds.push({ x, z, w, d, h, delay: Math.hypot(x, z) / R }));

  const boxGeo = new T.BoxGeometry(1, 1, 1); boxGeo.translate(0, 0.5, 0);
  const bMat = new T.MeshLambertMaterial({ color: 0xffffff });
  const bMesh = new T.InstancedMesh(boxGeo, bMat, blds.length);
  const lo = new T.Color(0xb9d5ea), hi = new T.Color(0x005e95), col = new T.Color();
  blds.forEach((b, i) => { col.copy(lo).lerp(hi, Math.min(1, b.h / 26)); bMesh.setColorAt(i, col); });
  city.add(bMesh);
  const m4 = new T.Matrix4(), pos = new T.Vector3(), quat = new T.Quaternion(), scl = new T.Vector3();
  const setBuildings = (t) => { // t: ثوانٍ منذ بداية ارتفاع المباني
    blds.forEach((b, i) => {
      const p = Math.min(1, Math.max(0, (t - b.delay * 1.6) / 0.9)), e = 1 - Math.pow(1 - p, 3);
      pos.set(b.x, 0, b.z); scl.set(b.w, Math.max(0.0001, b.h * e), b.d); m4.compose(pos, quat, scl); bMesh.setMatrixAt(i, m4);
    });
    bMesh.instanceMatrix.needsUpdate = true;
  };

  // ---------- طبقة الكثافة: سداسيات ملونة حسب كثافة تقديرية ----------
  const hot = [[-4, -20, 30, 1], [-4, -50, 22, 0.8], [40, 40, 26, 0.9], [-50, 30, 28, 0.7], [20, -30, 24, 0.6]];
  const hexes = [], HS = 8.6;
  for (let row = -14; row <= 14; row++) for (let colI = -14; colI <= 14; colI++) {
    const x = colI * HS + (row % 2 ? HS / 2 : 0), z = row * HS * 0.866;
    if (!inside(x, z)) continue;
    let v = 0; hot.forEach(([hx, hz, s, a]) => { v += a * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (2 * s * s)); });
    v += (rnd() - 0.5) * 0.15;
    if (v > 0.22) hexes.push({ x, z, v: Math.min(1, v) });
  }
  const hexGeo = new T.CircleGeometry(HS * 0.56, 6); hexGeo.rotateX(-Math.PI / 2); hexGeo.rotateY(Math.PI / 6);
  const hexMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const hMesh = new T.InstancedMesh(hexGeo, hexMat, hexes.length);
  const cLo = new T.Color(0x56c5ff), cHi = new T.Color(0xf0a500);
  hexes.forEach((h, i) => { m4.makeTranslation(h.x, 0.2, h.z); hMesh.setMatrixAt(i, m4); col.copy(cLo).lerp(cHi, h.v); hMesh.setColorAt(i, col); });
  city.add(hMesh);

  // ---------- الكاميرا والتسلسل ----------
  const START = new T.Vector3(0, 400, 60), END = new T.Vector3(), look = new T.Vector3(0, 6, 0), cur = new T.Vector3();
  // نقاط تمثل حدود المدينة (حافتها وقمم الأبراج) لنحسب بُعد الكاميرا الذي يجعلها كاملة داخل الشاشة
  const edge = [];
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; edge.push(new T.Vector3(Math.cos(a) * 128, 0, Math.sin(a) * 128)); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; edge.push(new T.Vector3(Math.cos(a) * 14 - 3, 32, Math.sin(a) * 14 - 25)); }
  const pv = new T.Vector3();
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const STAGES = [0.3, 2.2, 4.4];
  const INTRO = 6.5;

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fit(w, h);
  }

  // يحسب بُعد الكاميرا وإزاحة الصورة بحيث تظهر المدينة كاملة، في كل زوايا دورانها، داخل المساحة الفاضية
  // من الشاشة: يسار النص في العربية، ويمينه في الإنجليزية، وفوقه على الجوال. فتناسب أي مقاس شاشة.
  function fit(w, h) {
    const copy = host.querySelector(".city-copy"), hb = host.getBoundingClientRect(), cb = copy ? copy.getBoundingClientRect() : null;
    const m = Math.max(12, Math.min(w, h) * 0.04);
    let fx0 = m, fx1 = w - m, fy0 = m, fy1 = h - m; // المساحة الفاضية بالبكسل
    if (cb && small()) fy1 = cb.top - hb.top - 8;
    else if (cb && rtl) fx1 = cb.left - hb.left - 32;
    else if (cb) fx0 = cb.right - hb.left + 32;
    const fw = Math.max(80, fx1 - fx0), fh = Math.max(80, fy1 - fy0);
    const dir = (small() ? new T.Vector3(150, 190, 210) : new T.Vector3(132, 104, 168)).normalize();
    camera.clearViewOffset(); camera.updateProjectionMatrix(); city.updateMatrixWorld();
    const box = (d) => { // حدود المدينة على الشاشة (بالبكسل) عند هذا البعد، مجمّعة على ثماني زوايا دوران
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let r = 0; r < 8; r++) {
        const a = r * Math.PI / 4;
        camera.position.set((dir.x * Math.cos(a) - dir.z * Math.sin(a)) * d, dir.y * d, (dir.x * Math.sin(a) + dir.z * Math.cos(a)) * d);
        camera.lookAt(look); camera.updateMatrixWorld();
        for (const q of edge) {
          pv.copy(q).applyMatrix4(city.matrixWorld).project(camera);
          const px = (pv.x + 1) / 2 * w, py = (1 - pv.y) / 2 * h;
          x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
        }
      }
      return [x0, x1, y0, y1];
    };
    let lo = 120, hi = 4000;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2, b = box(mid); if (b[1] - b[0] <= fw && b[3] - b[2] <= fh) hi = mid; else lo = mid; }
    const b = box(hi);
    const dx = (fx0 + fx1) / 2 - (b[0] + b[1]) / 2, dy = (fy0 + fy1) / 2 - (b[2] + b[3]) / 2;
    camera.setViewOffset(w, h, -dx, -dy, w, h); camera.updateProjectionMatrix();
    END.copy(dir).multiplyScalar(hi);
    scene.fog.near = hi * 0.71; scene.fog.far = hi * 1.8; // الضباب بنسبة البعد نفسها مهما ابتعدت الكاميرا
    START.set(0, Math.max(400, hi * 1.6), 60);
  }

  function frame(t) { // t: ثوانٍ منذ البداية
    lineGeo.setDrawRange(0, Math.floor(clamp((t - STAGES[0]) / 2.6) * minor.length) * 2);
    ribbonGeo.setDrawRange(0, Math.floor(clamp((t - STAGES[0]) / 2.2) * majors.length) * 6);
    if (t < STAGES[1] + 3.5) setBuildings(t - STAGES[1]);
    hexMat.opacity = clamp((t - STAGES[2]) / 1.4) * (0.34 + 0.08 * Math.sin(t * 1.3));
    chips.forEach((c, i) => c.classList.toggle("on", t >= STAGES[i]));
    const k = ease(clamp(t / INTRO));
    cur.lerpVectors(START, END, k);
    if (!reduce && t > INTRO) { const a = (t - INTRO) * 0.035; cur.set(END.x * Math.cos(a) - END.z * Math.sin(a), END.y, END.x * Math.sin(a) + END.z * Math.cos(a)); }
    camera.position.copy(cur); camera.lookAt(look);
    renderer.render(scene, camera);
  }

  resize();
  window.addEventListener("resize", resize);
  host.classList.add("live");

  if (reduce) { setBuildings(99); frame(INTRO + 0.01); window.addEventListener("resize", () => frame(INTRO + 0.01)); return; }

  let visible = true, last = performance.now(), t = 0, raf = 0;
  const loop = (now) => {
    t += Math.min(0.05, (now - last) / 1000); last = now;
    frame(t);
    raf = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; wake(); }).observe(host);
  document.addEventListener("visibilitychange", wake);
  raf = requestAnimationFrame(loop);
})();
