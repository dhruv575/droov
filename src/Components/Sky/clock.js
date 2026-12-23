/**
 * One frame loop for a canvas. `draw(now, dt)` returns true while something is really moving.
 * Moving scenes run at up to 60fps, resting ones at 24, and hidden or covered ones not at all.
 */
export function clock(draw, covered) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0; let last = 0; let busy = true;
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    if (now - last < (busy ? 15 : 40)) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!covered()) busy = draw(now, dt);
  };
  const once = () => draw(performance.now(), 10);
  const start = () => {
    cancelAnimationFrame(raf);
    if (still.matches) once();
    else if (!document.hidden) { last = performance.now(); busy = true; raf = requestAnimationFrame(tick); }
  };
  const stir = () => { busy = true; };
  window.addEventListener('scroll', stir, { passive: true });
  window.addEventListener('pointermove', stir, { passive: true });
  document.addEventListener('visibilitychange', start);
  still.addEventListener('change', start);
  return {
    start, still,
    wake: () => { busy = true; if (still.matches) once(); },
    stop: () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', stir); window.removeEventListener('pointermove', stir); document.removeEventListener('visibilitychange', start); still.removeEventListener('change', start); },
  };
}

/** On a phone the page sits right on top of the sky once you scroll past the opening. */
export const covered = () => window.innerWidth < 960 && (window.location.pathname !== '/' || window.scrollY > window.innerHeight * 1.05);
