/** Where the star and the bear sit, shared by both canvases. */
export function place() {
  const W = document.documentElement.clientWidth; const H = window.innerHeight;
  const home = () => window.location.pathname === '/';
  if (W < 960) return { W, H, home, px: W / 2, py: 118, scale: 3.6, bx: W / 2 + 14, sideX: W / 2, by: 380, ppu: Math.min(150, W * 0.32), cell: 3.6, fade: 90 };
  const px = Math.min(W - 230, W / 2 + 370);
  return { W, H, home, px, py: Math.max(128, H * 0.185), scale: Math.max(7, Math.min(W, H) / 95), bx: px + 10, sideX: Math.min(W - 215, W / 2 + 530), by: H * 0.88, ppu: Math.min(H * 0.345, W * 0.178), cell: 4.5, fade: 9999 };
}
