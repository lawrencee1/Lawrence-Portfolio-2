const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const q = new URLSearchParams(location.search), mode = q.get('mode') || 'camera', root = document.getElementById('root');
if (mode === 'camera') {
  const { Tracker } = await import('../js/track/tracker.js');
  const { drawOverlay } = await import('../js/track/overlay.js');
  const pip = $('<canvas id=pip></canvas>'), wide = $('<canvas id=wide></canvas>'), tall = $('<canvas id=tall></canvas>'), info = $('<pre></pre>');
  const go = $('<button>Start</button>'), end = $('<button>Stop</button>'), pick = $('<select><option value="">Default camera</select>');
  const model = $('<select><option>auto<option>full<option>lite</select>');
  root.append(pip, wide, tall, $('<div></div>'), info); info.before(go, end, model, pick);
  const log = window.log = { states: [], frames: 0, seen: 0, bad: 0, last: null, ages: [], times: [] };
  const video = document.getElementById('video');
  const tracker = window.tracker = new Tracker({
    video,
    onState: (s) => { log.states.push({ ...s, at: Math.round(performance.now()) }); show(); },
    onFrame: (f, aspect) => {
      const now = performance.now();
      if (log.last && !(f.t > log.last.t)) log.bad++;
      log.frames++; if (f.world) log.seen++; log.last = f; log.aspect = aspect;
      log.ages.push(now - f.t); log.times.push(f.t); if (log.ages.length > 300) { log.ages.shift(); log.times.shift(); }
      if (!window.noDraw) for (const c of [pip, wide, tall]) drawOverlay(c, video, f, { mirrored: true, quality: +(q.get('quality') ?? 1) });
      if (log.frames % 10 === 0) show();
    },
  });
  const show = () => { const s = log.states.at(-1); info.textContent = `${s?.state ?? ''}: ${s?.message ?? ''}\n${JSON.stringify(tracker.stats, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v), 1)}\nframes ${log.frames}, with a person ${log.seen}`; };
  go.onclick = async () => {
    await tracker.start({ model: model.value, deviceId: pick.value || undefined });
    const cams = await tracker.listCameras();
    pick.replaceChildren($('<option value="">Default camera</option>'), ...cams.map((c) => Object.assign($('<option></option>'), { value: c.id, textContent: c.label })));
  };
  end.onclick = () => tracker.stop();
  if (q.has('auto')) go.click();
}
if (mode !== 'camera') {
  const THREE = await import('../vendor/three/three.bundle.min.js');
  const { makePose } = await import('../js/pose.js');
  const V = await import('../js/track/virtual.js');
  const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  // A plain mannequin with human proportions, enough to judge the movement from any side.
  const joints = (p) => {
    const hip = v3(0, 0.90, 0).add(p.root), at = (o, x, y, z, q) => v3(x, y, z).applyQuaternion(q).add(o), dir = (o, d, l) => o.clone().addScaledVector(d, l);
    const waist = at(hip, 0, 0.10, 0, p.pelvis), c = at(waist, 0, 0.42, 0, p.torso), neck = at(c, 0, 0.09, 0, p.torso), head = at(neck, 0, 0.12, -0.02, p.head);
    const j = { hip, waist, c, neck, head, nose: at(head, 0, 0, -0.12, p.head) };
    for (const [k, s, a] of [['L', -1, p.armL], ['R', 1, p.armR]]) {
      j['sh' + k] = at(c, s * 0.19, 0, 0, p.torso); j['el' + k] = dir(j['sh' + k], a.u, 0.30); j['wr' + k] = dir(j['el' + k], a.f, 0.27); j['gl' + k] = dir(j['wr' + k], a.h, 0.09);
      j['hi' + k] = at(hip, s * 0.10, 0, 0, p.pelvis);
      const foot = v3(s * 0.15 + p.root.x * 0.8, 0.07, s * 0.20 + p.root.z * 0.8), n = foot.clone().sub(j['hi' + k]), d = Math.min(n.length(), 0.83); n.normalize();
      const cos = d / 2 / 0.42, pole = v3(s * 0.25, 0, -1); pole.addScaledVector(n, -pole.dot(n)).normalize();
      j['kn' + k] = j['hi' + k].clone().addScaledVector(n, 0.42 * cos).addScaledVector(pole, 0.42 * Math.sqrt(1 - cos * cos)); j['an' + k] = foot; j['to' + k] = foot.clone().add(v3(s * 0.05, -0.05, -0.17));
    }
    return j;
  };
  const BONES = [['hip', 'waist', 13], ['waist', 'c', 17], ['shL', 'shR', 11], ['neck', 'c', 6], ['hiL', 'hiR', 12], ...['L', 'R'].flatMap((k) => [['hi' + k, 'kn' + k, 9], ['kn' + k, 'an' + k, 7], ['an' + k, 'to' + k, 5], ['sh' + k, 'el' + k, 8], ['el' + k, 'wr' + k, 7]])];
  const draw = (c, p, x, y, h, yaw, tilt = 0.12) => {       // yaw 0 = from behind, like the game camera
    const j = joints(p), rot = new THREE.Euler(tilt, yaw, 0, 'XYZ'), k = h / 2.05, P = {};
    for (const n in j) { const q = j[n].clone().setY(j[n].y - 1).applyEuler(rot), f = 3.4 / (3.4 - q.z); P[n] = [x + q.x * k * f, y - q.y * k * f, q.z, f]; }
    const items = BONES.map(([a, b, w]) => ({ z: (P[a][2] + P[b][2]) / 2, a: P[a], b: P[b], w: w * k / 130, left: /L$/.test(a) && a !== 'shL' && a !== 'hiL' || a === 'shL' && b !== 'shR' || a === 'hiL' && b !== 'hiR', right: /R$/.test(a) }));
    items.push({ z: P.head[2], dot: P.head, r: 0.115 }, { z: P.nose[2], dot: P.nose, r: 0.03, c: '#fff3c9' }, { z: P.glL[2], dot: P.glL, r: 0.085, c: '#e2a13a' }, { z: P.glR[2], dot: P.glR, r: 0.085, c: '#d9573f' });
    items.sort((a, b) => a.z - b.z); c.lineCap = 'round';
    for (const i of items) {
      const shade = 48 + i.z * 34;
      if (i.dot) { c.fillStyle = i.c || `hsl(172 25% ${shade + 12}%)`; c.beginPath(); c.arc(i.dot[0], i.dot[1], i.r * k * i.dot[3], 0, 7); c.fill(); c.strokeStyle = '#07171b'; c.lineWidth = 1; c.stroke(); continue; }
      c.beginPath(); c.moveTo(i.a[0], i.a[1]); c.lineTo(i.b[0], i.b[1]); c.strokeStyle = '#07171b'; c.lineWidth = i.w * 1.25 + 2; c.stroke();
      c.strokeStyle = i.left ? `hsl(38 45% ${shade}%)` : i.right ? `hsl(8 45% ${shade}%)` : `hsl(172 25% ${shade}%)`; c.lineWidth = i.w * 1.25; c.stroke();
    }
  };
  const pose = makePose();
  if (mode === 'strip') {
    // One row per move and view: ?do=jabL,crossR&views=back,side,top&step=40&n=12
    const names = (q.get('do') || 'jabL').split(','), views = (q.get('views') || 'back,side').split(','), n = +(q.get('n') || 12), step = +(q.get('step') || 40), hold = q.get('hold');
    const h = +(q.get('h') || 130), w = h * 0.62, canvas = $('<canvas></canvas>'), c = canvas.getContext('2d');
    canvas.width = w * n; canvas.height = h * names.length * views.length; root.style.padding = 0; root.append(canvas); c.fillStyle = '#12323a'; c.fillRect(0, 0, canvas.width, canvas.height);
    names.forEach((name, r) => {
      const s = new V.ScriptedSource(name.split('.').map((x, i) => ({ at: 500 + i * +(q.get('gap') || 230), do: x, ms: hold ? +hold : undefined })), { loop: false });
      let t = 0; const go = (to) => { while (t < to) { t = Math.min(to, t + 8); s.sample(t, pose); } };
      s.sample(0, pose); go(500);
      for (let i = 0; i < n; i++) {
        views.forEach((view, k) => { const y = h * (r * views.length + k + 0.5), x = w * (i + 0.5); draw(c, pose, x, y + h * 0.03, h, { back: 0.35, side: -1.57, front: 3.0, top: 0 }[view], view === 'top' ? 1.45 : 0.12); c.fillStyle = '#9fc4bd'; c.font = '10px system-ui'; if (!k) c.fillText(i ? `${i * step}` : name, x - w / 2 + 4, h * r * views.length + 11); });
        go(500 + (i + 1) * step);
      }
    });
    window.ready = true;
  } else {
    const canvas = $('<canvas style="width:min(100vw,900px);height:480px"></canvas>'), info = $('<pre></pre>'), c = canvas.getContext('2d');
    canvas.width = 900; canvas.height = 480; root.append(canvas, info);
    const src = window.src = mode === 'script' ? new V.ScriptedSource(V.ATTRACT_SCRIPT) : new V.VirtualSource(document.body);
    info.textContent = V.CONTROLS.map(([a, b]) => `${a}: ${b}`).join('\n');
    let last = performance.now();
    const loop = (now) => { requestAnimationFrame(loop); src.update(Math.min((now - last) / 1000, 0.05)); last = now; src.sample(now, pose); c.fillStyle = '#12323a'; c.fillRect(0, 0, 900, 480); draw(c, pose, 250, 260, 430, 0.3); draw(c, pose, 640, 260, 430, -1.4); };
    requestAnimationFrame(loop);
  }
}
