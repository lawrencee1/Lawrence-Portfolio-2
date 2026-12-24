// Placeholder rider: WASD / arrows on a plain camera. To be replaced by the bikes, physics, controls and chase camera.
export function create(ctx) {
  const k = {}, p = ctx.player; addEventListener('keydown', e => k[e.key.toLowerCase()] = 1); addEventListener('keyup', e => k[e.key.toLowerCase()] = 0);
  return { update(dt) { if (ctx.mode !== 'ride') return; const g = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0); p.speed += (g * 9 - p.speed) * Math.min(1, dt * 2); p.heading -= ((k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0)) * dt * 1.8; p.pos.x += Math.sin(p.heading) * p.speed * dt; p.pos.z += Math.cos(p.heading) * p.speed * dt; p.pos.y = ctx.world.surfaceAt(p.pos.x, p.pos.z, p.pos.y + 1);
    const c = ctx.camera; c.position.set(p.pos.x - Math.sin(p.heading) * 6, p.pos.y + 2.8, p.pos.z - Math.cos(p.heading) * 6); c.lookAt(p.pos.x, p.pos.y + 1.4, p.pos.z); } };
}
