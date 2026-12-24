import { PerspectiveCamera, Vector3 } from 'three';
export function mountWave(canvas) {
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const camera = new PerspectiveCamera(44, 1, 0.1, 100),
    point = new Vector3();
  camera.position.z = 5;
  camera.updateMatrixWorld();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0,
    last = -100;
  let visible = true;
  const draw = (time) => {
    frame = 0;
    if (!visible || document.hidden) return;
    if (!reduced.matches) frame = requestAnimationFrame(draw);
    if (time - last < 50) return;
    last = time;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== w * 2 || canvas.height !== h * 2) {
      canvas.width = w * 2;
      canvas.height = h * 2;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 0.85;
    for (let j = -18; j <= 18; j++) {
      ctx.beginPath();
      for (let i = -100; i <= 100; i++) {
        const x = i / 40,
          s = j / 18,
          a = x * 2 + time * 0.00045;
        point
          .set(x * camera.aspect, Math.sin(a + s * 1.7) * 0.55 + s * 0.45, Math.cos(a + s) * 0.7)
          .project(camera);
        ctx.lineTo(((1 + point.x) * w) / 2, ((1 - point.y) * h) / 2);
      }
      ctx.stroke();
    }
  };
  const restart = () => {
    cancelAnimationFrame(frame);
    last = -100;
    if (visible && !document.hidden) draw(reduced.matches ? 0 : performance.now());
  };
  const observer = new ResizeObserver(restart);
  observer.observe(canvas);
  const visibility = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? false; restart(); });
  visibility.observe(canvas);
  document.addEventListener('visibilitychange', restart);
  reduced.addEventListener('change', restart);
  return () => {
    observer.disconnect();
    visibility.disconnect();
    document.removeEventListener('visibilitychange', restart);
    cancelAnimationFrame(frame);
    reduced.removeEventListener('change', restart);
  };
}
