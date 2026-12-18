import { PerspectiveCamera, Scene, Group, Matrix4, Vector3 } from 'three';

// Only illustrative labels and public logos enter the canvas. No vault or session data.
export function mountStory(film, logos) {
  const get = (id) => film.querySelector('#' + id);
  const pin = get('pin'),
    world = get('world'),
    bits = get('bits'),
    play = get('play'),
    part = get('part'),
    scrub = get('scrub'),
    timecode = get('timecode'),
    logins = get('logins'),
    shots = [...film.querySelectorAll('.shot')];
  const ctx = world.getContext('2d'),
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!ctx) return () => {};
  const abort = new AbortController();
  function listen(el, type, fn) {
    el.addEventListener(type, fn, { signal: abort.signal });
  }
  let frame, timeout;
  const imgs = logos.map((src) => {
    let img = new Image();
    img.src = src;
    return img;
  });
  const camera = new PerspectiveCamera(53, 1, 0.05, 130),
    universe = new Scene(),
    cloud = new Group(),
    projection = new Matrix4(),
    tmp = new Vector3();
  universe.add(cloud);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%*-_',
    samples = [
      'work@example.com',
      'music / personal',
      '••••••••••',
      'Saved login',
      'Private note',
      'user@example.com',
      '••••••••',
      'Personal / Work',
      '••••••••••',
      'Social / 04',
      'Forgot password?',
      '••••••••••',
    ];
  let seed = 794,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    tau = Math.PI * 2,
    clamp = (v) => Math.max(0, Math.min(1, v)),
    ease = (a, b, t = pos) => {
      let v = clamp((t - a) / (b - a));
      return v * v * (3 - 2 * v);
    },
    mix = (a, b, k) => a + (b - a) * k;
  let pos = 0,
    active = false,
    movie = 0,
    move = null,
    W,
    H,
    d,
    light = false,
    stamp = 0,
    px = 0,
    py = 0,
    chapter = -1,
    lockUntil = 0,
    run = 0,
    word = [],
    cipher = '',
    sceneTime = 0;

  // Draw separators separately so both periods survive font substitution and mobile scaling.
  function wordmark() {
    const off = document.createElement('canvas');
    off.width = 500;
    off.height = 160;
    const g = off.getContext('2d');
    g.font = '900 168px Arial';
    g.textAlign = 'center';
    for (const [index, char] of [...'LOK'].entries()) g.fillText(char, 77 + index * 173, 140, 133);
    for (const x of [159, 337]) {
      g.beginPath();
      g.arc(x, 127, 13, 0, tau);
      g.fill();
    }
    const mask = g.getImageData(0, 0, 500, 160).data;
    for (let y = 0; y < 160; y += 4)
      for (let x = 0; x < 500; x += 4)
        if (mask[(y * 500 + x) * 4 + 3] > 120) word.push([x / 500 - 0.5, (y - 80) / 500]);
    for (let i = word.length - 1; i > 0; i--) {
      let j = Math.floor(rand() * (i + 1));
      [word[i], word[j]] = [word[j], word[i]];
    }
  }
  wordmark();
  const points = word.map((pt, i) => {
    let a = rand() * tau,
      r = 1.35 + rand() * 3.8;
    return {
      a,
      r,
      z: rand() * 21,
      phi: rand() * tau,
      lat: Math.acos(1 - rand() * 2),
      s: rand(),
      letter: chars[Math.floor(rand() * chars.length)],
      pt,
    };
  });
  const labels = Array.from({ length: 115 }, (_, i) => {
    let a = ((i * 0.618034) % 1) * tau;
    return {
      a,
      z: (i / 115) * 19,
      r: 2.2 + rand() * 2.2,
      id: Math.floor(i / 3) % 6,
      text: samples[Math.floor(rand() * samples.length)],
      weight: rand(),
      rot: rand() - 0.5,
    };
  });
  function measure() {
    if (film.hidden) return;
    W = pin.clientWidth;
    H = pin.clientHeight;
    d = Math.min(1.25, devicePixelRatio);
    world.width = Math.round(W * d);
    world.height = Math.round(H * d);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  listen(window, 'resize', () => {
    measure();
    lastPos = -1;
  });
  measure();
  function pauseFilm() {
    active = false;
    move = null;
  }
  function maxY() {
    return Math.max(1, film.offsetHeight - H);
  }
  function setP(n) {
    pos = n;
    lockUntil = performance.now() + 90;
    window.scrollTo({ top: (n / 5) * maxY(), behavior: 'instant' });
  }
  function go(n, instant = false) {
    pauseFilm();
    if (instant || reduce) setP(n);
    else
      move = { from: pos, to: n, t: performance.now(), duration: 1100 + Math.abs(n - pos) * 410 };
  }
  function atTime(q) {
    let n = Math.floor(q),
      f = q - n;
    return n * 5 + (f < 0.001 ? 0 : 2.25 + 2.75 * (0.5 - Math.sin(Math.asin(1 - 2 * f) / 3)));
  }
  function startStory() {
    if (active) {
      pauseFilm();
      return;
    }
    move = null;
    if (pos > 4.99) setP(0);
    if (
      Math.abs(atTime(pos) - movie) > 0.08 &&
      !(
        Math.abs(pos - Math.round(pos)) < 0.001 &&
        movie >= Math.round(pos) * 5 &&
        movie < Math.round(pos) * 5 + 2.25
      )
    )
      movie = atTime(pos);
    active = true;
  }
  function manual() {
    pauseFilm();
    lockUntil = 0;
  }

  listen(window, 'wheel', manual);
  listen(window, 'touchmove', manual);
  listen(window, 'keydown', (e) => {
    if (
      ['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Escape', 'Tab'].includes(e.key)
    )
      manual();
  });
  listen(scrub, 'input', () => {
    pauseFilm();
    setP(+scrub.value / 1000);
  });
  listen(window, 'pointermove', (e) => {
    px = e.clientX / W - 0.5;
    py = e.clientY / H - 0.5;
  });
  listen(play, 'click', startStory);
  listen(get('start'), 'click', startStory);
  listen(get('prev'), 'click', () => go(Math.max(0, Math.round(pos) - 1)));
  listen(get('next'), 'click', () => go(Math.min(5, Math.round(pos) + 1)));
  listen(get('replay'), 'click', () => {
    go(0, true);
    startStory();
  });
  listen(get('again'), 'click', encryptDemo);
  listen(document, 'visibilitychange', pauseFilm);
  listen(film, 'click', (e) => {
    if (e.target.closest('a,.story-links,#logins')) pauseFilm();
  });
  async function encryptDemo() {
    let id = ++run;
    try {
      let key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
          'encrypt',
        ]),
        iv = crypto.getRandomValues(new Uint8Array(12)),
        out = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv },
          key,
          new TextEncoder().encode('Sample login · GitHub'),
        );
      if (id !== run) return;
      cipher = btoa(String.fromCharCode(...new Uint8Array(out)));
      let j = 0;
      function decode() {
        if (id !== run) return;
        bits.textContent =
          cipher.slice(0, j) +
          cipher.slice(j).replace(/./g, () => chars[Math.floor(Math.random() * 64)]);
        if (j < cipher.length) {
          j += 3;
          timeout = setTimeout(decode, 42);
        }
      }
      if (reduce) j = cipher.length;
      decode();
    } catch {
      if (id !== run) return;
      bits.textContent = 'Encryption unavailable in this viewer. Open in Chrome.';
    }
  }
  function project(x, y, z) {
    tmp.set(x, y, z).applyMatrix4(projection);
    return tmp.z < 1 && tmp.z > 0 && Math.abs(tmp.x) < 1.32 && Math.abs(tmp.y) < 1.25;
  }
  function render(t) {
    let dark = !light,
      ink = dark ? '#ffffff' : '#090909',
      bg = dark ? '#050505' : '#ffffff',
      min = Math.min(W, H),
      radius = Math.min(W * 0.32, H * 0.232),
      m = H / W;
    ctx.globalAlpha = 1;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    let chaos = ease(0.13, 0.98),
      seal = ease(1.17, 1.93),
      unfold = ease(2.08, 2.95),
      protect = ease(3.11, 3.96),
      end = ease(4.17, 4.94);
    let haze = ctx.createRadialGradient(
      W * 0.5,
      H * 0.48,
      0,
      W * 0.5,
      H * 0.48,
      Math.max(W, H) * 0.68,
    );
    haze.addColorStop(0, dark ? '#171819' : '#fff');
    haze.addColorStop(1, dark ? '#020203' : '#ececef');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, W, H);
    camera.position.set(
      Math.sin(pos * Math.PI) * 0.52 + (reduce ? 0 : px * 0.33),
      Math.sin(pos * tau) * 0.24 + (reduce ? 0 : py * 0.22),
      6 - 16 * pos,
    );
    camera.rotation.set(
      0.04 * Math.sin(pos * tau),
      0.075 * Math.sin(pos * tau),
      reduce ? 0 : 0.13 * Math.sin(Math.PI * pos),
      'YXZ',
    );
    cloud.rotation.z = 0.16 * Math.sin(t * 0.28) + chaos * 0.84 + seal * 1.7;
    universe.updateMatrixWorld();
    camera.updateMatrixWorld();
    projection
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(cloud.matrixWorld);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let wordWidth = Math.min(W * 0.81, H * 1.57),
      sphere = seal * (1 - unfold),
      orbit = unfold * (1 - protect),
      flood = protect * (1 - end);
    let n = Math.max(3, wordWidth / 125);
    ctx.font = end > 0.3 ? 'bold ' + n * 1.07 + 'px monospace' : '10px monospace';
    for (let i = 0; i < points.length; i++) {
      let q = points[i],
        z = ((((q.z - t * 0.54 - 16 * pos) % 21) + 21) % 21) + 0.7,
        a = q.a + 0.08 * t + chaos * q.s * 3.6,
        r = q.r * (1 - chaos * 0.45),
        ok = project((r * Math.cos(a) * W) / H, r * Math.sin(a), camera.position.z - z);
      let u = W * 0.5 * (1 + tmp.x),
        v = H * 0.5 * (1 - tmp.y),
        alpha = ok ? (0.15 + 0.7 * q.s) * clamp((21 - z) / 8) : 0,
        sz = clamp(3 / z) * 2.3 + 0.45;
      if (!ok) {
        if (seal === 0) continue;
        u = W * (0.5 + 0.7 * Math.cos(a));
        v = H * (0.5 + 0.7 * Math.sin(a));
      }
      if (seal > 0) {
        let theta = q.phi + t * 0.46 + 3.9 * seal + unfold * 3.5,
          lat = q.lat,
          depth = Math.sin(lat) * Math.sin(theta),
          persp = 1 / (1 - depth * 0.18),
          sx = W * 0.5 + radius * Math.cos(theta) * Math.sin(lat) * persp,
          sy = H * 0.408 + radius * Math.cos(lat) * persp;
        u = mix(u, sx, seal);
        v = mix(v, sy, seal);
        alpha = mix(alpha, 0.12 + 0.86 * ((depth + 1) / 2) ** 2, seal);
        if (unfold > 0) {
          let b = q.a + t * 0.14 + 2 * unfold,
            dist = 0.38 + q.s * 0.34;
          u = mix(u, W * (0.5 + dist * Math.cos(b)), unfold);
          v = mix(v, H * (0.5 + dist * Math.sin(b)), unfold);
          alpha = mix(alpha, 0.055 + 0.18 * q.s, unfold);
        }
        if (protect > 0) {
          let wave = Math.sin(q.a * 3 + t) * 0.09;
          u = mix(u, W * ((q.phi / tau + t * 0.047) % 1), protect);
          v = mix(v, H * (q.s * 0.95 + 0.02 + wave), protect);
          alpha = mix(alpha, 0.05 + 0.32 * Math.abs(q.s - 0.5), protect);
        }
        if (end > 0) {
          let e = ease(0.23 * q.s, 0.68 + 0.32 * q.s, end);
          u = mix(u, W / 2 + q.pt[0] * wordWidth, e);
          v = mix(v, H * 0.45 + q.pt[1] * wordWidth, e);
          alpha = mix(alpha, 0.87 + q.s * 0.13, e);
        }
      }
      if (alpha < 0.018) continue;
      ctx.globalAlpha = alpha;
      if (end > 0.3) {
        ctx.fillText(q.letter, u, v);
      } else if ((sphere > 0.35 && i % 3 === 0) || (flood > 0.15 && i % 2 === 0)) {
        ctx.fillText(q.letter, u, v);
      } else {
        let side = seal > 0 ? 1.5 + q.s : sz;
        ctx.fillRect(u, v, side, side);
      }
    }
    if (seal < 1) {
      let grad = ctx.createRadialGradient(W / 2, H / 2, min * 0.06, W / 2, H / 2, min * 0.56);
      grad.addColorStop(0, bg);
      grad.addColorStop(1, dark ? '#05050500' : '#ffffff00');
      ctx.globalAlpha = 0.93 * (1 - seal);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = ink;
      const placed = [];
      for (let i = 0; i < labels.length; i++) {
        let q = labels[i],
          z = ((((q.z - t * 0.56 - 16 * pos) % 19) + 19) % 19) + 0.5,
          a = q.a + q.rot * chaos * 2 + seal * 3,
          r = q.r * (1 - seal * 0.89);
        if (!project((r * Math.cos(a) * W) / H, r * Math.sin(a), camera.position.z - z)) continue;
        let X = W * 0.5 * (1 + tmp.x),
          Y = H * 0.5 * (1 - tmp.y),
          dist = Math.hypot((X / W - 0.5) * 1.52, Y / H - 0.5),
          alpha =
            clamp((dist - 0.245) * 5.7) * clamp((19 - z) / 10) * clamp((z - 1) / 3) * (1 - seal);
        if (alpha < 0.025) continue;
        let unit = Math.min(W < 650 ? 39 : 69, (min * 0.47) / z);
        let ww = i % 3 === 0 ? unit * 0.6 : Math.max(9, unit * 0.42) * q.text.length * 0.31,
          hh = i % 3 === 0 ? unit * 0.6 : Math.max(9, unit * 0.42) * 0.85;
        alpha *=
          clamp((Y - 72 - hh) / 55) *
          clamp((H - Y - 68 - hh) / 55) *
          clamp(
            (Math.max(
              (Math.abs(X - W / 2) - ww) / (W * (W < 700 ? 0.4 : 0.255)),
              (Math.abs(Y - H / 2) - hh) / (H * 0.242),
            ) -
              1) *
              5,
          );
        if (alpha < 0.03) continue;
        for (let b of placed) {
          let f = Math.max(Math.abs(X - b[0]) / (ww + b[2]), Math.abs(Y - b[1]) / (hh + b[3]));
          alpha *= clamp((f - 0.76) * 2);
        }
        if (alpha < 0.025) continue;
        if (alpha > 0.18) placed.push([X, Y, ww, hh]);
        ctx.save();
        ctx.translate(X, Y);
        ctx.rotate(q.rot * (0.3 + chaos * 0.65) + 0.2 * Math.sin(pos * tau));
        ctx.globalAlpha = alpha * (0.54 + 0.45 * q.weight);
        if (i % 3 === 0) {
          const img = imgs[q.id];
          if (img.naturalWidth) {
            ctx.filter = light ? 'brightness(0)' : 'brightness(0) invert(1)';
            ctx.drawImage(img, -unit / 2, -unit / 2, unit, unit);
          }
        } else {
          ctx.font = Math.max(9, unit * 0.42) + 'px monospace';
          ctx.fillText(q.text, 0, 0);
        }
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
  let lastPos = -1,
    lastTheme = null;
  function tick(t) {
    frame = requestAnimationFrame(tick);
    if (film.hidden || document.hidden || t - stamp < 30) return;
    let dt = Math.min(600, t - stamp);
    stamp = t;
    if (active) {
      movie += dt / 1000;
      let j = Math.floor(movie / 5);
      if (j >= 5) {
        setP(5);
        active = false;
      } else setP(j + ease(2.25, 5, movie % 5));
    } else if (move) {
      let n = clamp((t - move.t) / move.duration);
      setP(mix(move.from, move.to, smooth(n)));
      if (n >= 1) move = null;
    } else if (t > lockUntil) {
      let target = clamp(scrollY / maxY()) * 5;
      pos += (target - pos) * (reduce ? 1 : 1 - Math.exp(-dt / 95));
      if (Math.abs(target - pos) < 0.0003) pos = target;
    }
    if (!reduce || active) sceneTime += dt * 0.001;
    light = !document.documentElement.classList.contains('dark');
    if (lastPos === pos && lastTheme === light && (reduce || pos === 5) && !active) return;
    lastPos = pos;
    lastTheme = light;
    render(sceneTime);
    shots.forEach((el, i) => {
      let delta = i - pos,
        a = 1 - ease(0.16, 0.51, Math.abs(delta));
      el.style.visibility = a > 0.001 ? 'visible' : 'hidden';
      el.style.opacity = a;
      el.inert = a < 0.6;
      el.style.transform = reduce ? 'none' : 'translateY(' + delta * 64 + 'px)';
      if (i === 3 && a > 0)
        [...logins.children].forEach((n, j) => {
          n.style.transform = 'translateX(' + Math.max(0, delta) * (j + 1) * 90 + 'px)';
        });
    });
    let k = Math.round(pos);
    if (k !== chapter) {
      chapter = k;
      part.textContent = '0' + (k + 1) + ' / 06';
      if (k === 4) encryptDemo();
    }
    let primary = get('start'),
      primaryText = active ? 'Ⅱ　 Pause' : '▶　 Play story';
    if (primary.textContent !== primaryText) primary.textContent = primaryText;
    let txt = active ? 'Ⅱ Pause' : pos >= 4.99 ? '↻ Replay' : '▶ Play';
    if (play.textContent !== txt) play.textContent = txt;
    let seconds = Math.floor(active ? movie : atTime(pos) + 0.005);
    timecode.textContent = '00:' + String(seconds).padStart(2, '0');
    scrub.value = Math.round(pos * 1000);
    scrub.style.setProperty('--progress', pos * 20 + '%');
  }
  function smooth(n) {
    return n * n * (3 - 2 * n);
  }
  frame = requestAnimationFrame(tick);

  return () => {
    run++;
    abort.abort();
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
  };
}
