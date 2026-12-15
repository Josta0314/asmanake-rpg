// Per-knife presentation: wind-up pose length, throw sound, trail width, flight particles, impact burst, equip glint.
// Purely visual/audio: the knife's position and rotation always come from the physics state, never from these profiles.
const P = (o) => ({ windup: .28, pitch: 1, trailW: .09, fly: null, rate: 0, impact: 'chips', hitSnd: null, glint: null, ...o });
export const KNIFE_FX = {
  dagger: P({ windup: .22, pitch: 1.1, trailW: .07, desc: '빠르고 간결한 투척 · 깔끔한 충돌' }),
  hunting: P({ windup: .36, pitch: .8, trailW: .11, impact: 'heavy', desc: '묵직한 준비 동작 · 강한 충돌' }),
  combat: P({ windup: .2, pitch: 1.2, trailW: .06, fly: 'streak', rate: .25, desc: '날렵한 전술 투척 · 짧은 잔상' }),
  twin: P({ windup: .26, pitch: 1.15, trailW: .1, fly: 'twin', rate: .6, impact: 'sharp', glint: '#e8f0ff', desc: '양날이 번갈아 빛나는 회전' }),
  crystal: P({ windup: .26, pitch: 1.3, trailW: .1, fly: 'sparkle', rate: .7, impact: 'shards', hitSnd: 'shatter', glint: '#9fe8ff', desc: '빛이 반사되는 비행 · 수정 파편' }),
  golden: P({ windup: .3, pitch: 1.05, trailW: .1, fly: 'glint', rate: .4, impact: 'gold', glint: '#ffd979', desc: '황금빛 반짝임' }),
  ice: P({ windup: .3, pitch: 1.25, trailW: .1, fly: 'frost', rate: .8, impact: 'frost', hitSnd: 'frost', glint: '#bfefff', desc: '서리 결정 비행 · 서리 파편' }),
  flame: P({ windup: .27, pitch: .95, trailW: .12, fly: 'ember', rate: 1, impact: 'fire', hitSnd: 'fire', glint: '#ff9a40', desc: '살아 움직이는 화염 궤적' }),
  relic: P({ windup: .38, pitch: .85, trailW: .11, fly: 'runes', rate: .5, impact: 'runes', glint: '#8fe0c8', desc: '고대 문자가 흩날리는 비행' }),
  dragon: P({ windup: .4, pitch: .75, trailW: .13, fly: 'ember', rate: .6, impact: 'heavyfire', hitSnd: 'fire', desc: '묵직한 회전 · 용의 불씨' }),
  thunder: P({ windup: .2, pitch: 1.3, trailW: .08, fly: 'spark', rate: 1, impact: 'zap', hitSnd: 'zap', glint: '#fff27a', desc: '전기 잔상 · 충돌 시 방전' }),
  phoenix: P({ windup: .34, pitch: 1, trailW: .14, fly: 'phoenix', rate: 1.2, impact: 'phoenix', hitSnd: 'fire', glint: '#ffcf5a', desc: '불사조의 날개 같은 화염 궤적' }),
  frostbite: P({ windup: .4, pitch: .8, trailW: .12, fly: 'frost', rate: 1, impact: 'frost', hitSnd: 'frost', glint: '#d0f4ff', desc: '묵직한 냉기 · 서리 폭발' }),
  soulreaper: P({ windup: .3, pitch: .9, trailW: .1, fly: 'soul', rate: .9, impact: 'soul', hitSnd: 'magic', glint: '#c8a0ff', desc: '영혼의 잔상 · 보랏빛 일격' }),
  dragonfang: P({ windup: .44, pitch: .7, trailW: .15, fly: 'ember', rate: 1.1, impact: 'heavyfire', hitSnd: 'fire', glint: '#ff8a4a', desc: '포효하듯 묵직한 투척' }),
  astral: P({ windup: .36, pitch: 1.4, trailW: .13, fly: 'star', rate: 1.2, impact: 'star', hitSnd: 'magic', glint: '#d2b8ff', desc: '별빛 궤적 · 성운 폭발' }),
};
export const fxOf = id => KNIFE_FX[id] || KNIFE_FX.dagger;
const rnd = (a, b) => a + Math.random() * (b - a);
// flight particles behind the knife (s = physics state)
export function flightFx(S, f, s, dt) {
  if (!f.fly) return; let n = f.rate * dt * 60; const fx = S.fx;
  while (n > 0) { if (n < 1 && Math.random() > n) break; n--;
    const x = s.x - s.vx * .01, y = s.y - s.vy * .01;
    switch (f.fly) {
      case 'streak': fx.emit(x, y, .12, 0, 0, 0, .18, .18, '#cfe0f0'); break;
      case 'twin': { const ph = Math.sin(s.th * 2) > 0 ? 1 : -1; fx.emit(x + Math.cos(s.th) * .3 * ph, y + Math.sin(s.th) * .3 * ph, .12, 0, 0, 0, .22, .2, '#e8f0ff'); break; }
      case 'sparkle': fx.emit(x + rnd(-.1, .1), y + rnd(-.1, .1), .15, rnd(-.3, .3), rnd(-.3, .3), 0, .5, rnd(.12, .28), Math.random() < .5 ? '#ffffff' : '#9fe8ff'); break;
      case 'glint': fx.emit(x, y, .15, 0, .2, 0, .35, .2, '#ffe9a0'); break;
      case 'frost': fx.emit(x, y, .15, rnd(-.4, .4), rnd(-.6, .1), 0, .6, rnd(.12, .22), '#d8f6ff', { g: -1.5 }); break;
      case 'ember': fx.emit(x, y, .15, rnd(-.5, .5), rnd(.2, 1.2), 0, .5, rnd(.15, .3), Math.random() < .5 ? '#ff8a3a' : '#ffd060', { g: 1.5 }); break;
      case 'runes': fx.emit(x, y, .15, 0, .3, 0, .7, .22, '#8fe0c8', { g: .5 }); break;
      case 'spark': if (Math.random() < .5) { const a = rnd(0, 6.28); fx.emit(x, y, .15, Math.cos(a) * 3, Math.sin(a) * 3, 0, .1, .18, '#fff27a'); } else fx.emit(x, y, .15, 0, 0, 0, .12, .25, '#a0c8ff'); break;
      case 'phoenix': fx.emit(x, y, .15, rnd(-1, 1) - s.vx * .05, rnd(.5, 1.8), 0, .55, rnd(.2, .38), ['#ff6a2a', '#ffb03a', '#ffe07a'][Math.floor(Math.random() * 3)], { g: 2 }); break;
      case 'soul': fx.emit(x, y, .15, rnd(-.3, .3), rnd(.1, .6), 0, .7, rnd(.18, .3), Math.random() < .6 ? '#b080ff' : '#e0d0ff', { g: .8 }); break;
      case 'star': fx.emit(x + rnd(-.15, .15), y + rnd(-.15, .15), .15, rnd(-.2, .2), rnd(-.2, .2), 0, .8, rnd(.12, .3), ['#d2b8ff', '#fff6c0', '#a0c8ff'][Math.floor(Math.random() * 3)]); break;
    }
  }
}
// impact burst at the real contact point (x,y)
export function impactFx(S, f, x, y, big) {
  const b = (n, o) => S.fx.burst(x, y, .2, Math.round(n * (big ? 1.6 : 1)), o);
  switch (f.impact) {
    case 'heavy': b(22, { speed: 5, color: '#e8d8b8', size: .35, g: -10, life: .5 }); S.G.engine.shake = Math.max(S.G.engine.shake || 0, .12); break;
    case 'sharp': b(14, { speed: 7, color: '#ffffff', size: .2, g: -4, life: .3 }); break;
    case 'shards': b(20, { speed: 5, color: '#9fe8ff', size: .3, g: -9, life: .7 }); b(10, { speed: 2, color: '#ffffff', size: .2, g: -3, life: .5 }); break;
    case 'gold': b(18, { speed: 4, color: '#ffd979', size: .28, g: -6, life: .6 }); break;
    case 'frost': b(24, { speed: 4, color: '#d8f6ff', size: .3, g: -3, life: .8 }); break;
    case 'fire': b(22, { speed: 4, color: '#ff8a3a', size: .38, g: 3, life: .6 }); break;
    case 'heavyfire': b(30, { speed: 6, color: '#ff6a2a', size: .45, g: 2, life: .7 }); S.G.engine.shake = Math.max(S.G.engine.shake || 0, .15); break;
    case 'runes': b(16, { speed: 2.5, color: '#8fe0c8', size: .3, g: 1, life: .9 }); break;
    case 'zap': for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, r = rnd(2, 6); S.fx.emit(x, y, .2, Math.cos(a) * r, Math.sin(a) * r, 0, .15, .22, i % 2 ? '#fff27a' : '#a0c8ff'); } break;
    case 'phoenix': b(32, { speed: 5, color: '#ffb03a', size: .45, g: 3, life: .8 }); break;
    case 'soul': b(22, { speed: 3, color: '#b080ff', size: .35, g: 2, life: 1 }); break;
    case 'star': b(28, { speed: 4, color: '#d2b8ff', size: .35, g: 0, life: 1 }); b(10, { speed: 1.5, color: '#fff6c0', size: .25, g: 0, life: 1.2 }); break;
    default: b(14, { speed: 4, color: '#ffe8a0', size: .28, g: -8, life: .5 });
  }
}
