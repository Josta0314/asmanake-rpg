// Traces of the old myths, left in the world itself: faded wall paintings, carved stones and worn floor patterns.
// Every land paints the first throw in its own way. Each picture keeps its land's mistake, and one small detail that is true.
// Everything here is added after a map is finished, so nothing that was already there moves.
import * as THREE from 'three';
import { PX, col, mix, seeded } from './pixel.js';
import { canvasTex } from './textures.js';

// k: wall (painted on a house back or a cliff), slab (a piece of an old wall), stone (a standing stone), floor (a worn pattern)
// at: where it would like to stand; the nearest place that blocks nobody and is seen from the road is taken
// old: the words cut beside the picture in the old letters
export const RELICS = {
  v_wall: { r: 'village', k: 'slab', at: [19, 28], pal: 'chalk', t: '아이들의 담벼락', old: '아키나케스', d: ['분필과 숯으로 그린 그림. 칼 하나가 해의 어깨를 때리고 있다. 해는 울상이다.', '삐뚠 글씨가 있다.\n§아키나케스가 해를 깨웠다.\n\n그 옆에 다른 글씨.\n§깨운 게 아니라 간지럽힌 거야.'] },
  v_stone: { r: 'village', k: 'stone', at: [31, 22], t: '길목의 돌', old: '아스마나케', d: ['위를 향한 칼 한 자루와 금 열 개가 새겨져 있다.', '§아스마나케. 도는 하늘 아래의 땅.\n\n떠나는 사람마다 손을 얹고 지나간 모양이다. 한가운데만 반질반질하다.'] },
  v_floor: { r: 'village', k: 'floor', at: [24.5, 22], t: '광장의 돌 무늬', old: '마유나케스', d: ['별들이 둥글게 놓여 있고, 한가운데 별 하나만 못처럼 박혀 있다.', '마을 어른들은 이 무늬를 밟지 않고 돌아간다.\n까닭을 물으면 버릇이라고 한다.'] },

  f_wall: { r: 'forest', k: 'slab', at: [28, 13], pal: 'ochre', t: '나무가 된 칼', old: '아키나케스', d: ['거대한 칼이 땅에 박혀 있다. 자루에서 가지가 뻗고 날에서 뿌리가 내린다.\n\n§아키나케스는 땅에 꽂혀 첫 나무가 되었다.', '구석에 작은 사람이 하나 있다. 등에 무언가를 업고 있다.\n누가 긁어내려다 그만둔 자국이 있다.'] },
  f_slab: { r: 'forest', k: 'slab', at: [20, 20], t: '이끼 덮인 연습터의 벽', old: '샤파나케이아', d: ['사람들이 줄지어 하늘로 팔을 뻗고 있다. 키가 모두 다르다.\n맨 끝의 작은 사람은 까치발을 들었다.', '§……내쉬고, 놓는다.\n\n앞의 말은 닳아서 읽을 수 없다.'] },
  f_stone: { r: 'forest', k: 'stone', at: [9, 18], t: '잎을 새긴 돌', old: '아키나케스', d: ['잎들이 모두 한쪽을 가리키게 새겨져 있다.', '§숲의 잎은 바람을 따르지 않는다. 지나간 것을 따른다.'] },

  b_wall: { r: 'bridge', k: 'wall', at: [13, 4], s: [4, 2], pal: 'bone', t: '협곡 벽의 물결', old: '아스마나케', d: ['멎은 강과 흐르는 강이 나란히 그려져 있다. 둘 사이에 칼이 지나간 금이 하나 있다.', '§강은 흐르려던 모습으로 서 있었다.\n§칼이 지나가자, 하려던 일을 마저 했다.'] },
  b_stone: { r: 'bridge', k: 'stone', at: [16, 18.5], t: '사공들의 돌', old: '우샤나케', d: ['배 한 척과 물결이 새겨져 있다.', '§건너는 이에게 이름을 묻지 마라.\n§돌아오거든 그때 물어라.'] },
  b_floor: { r: 'bridge', k: 'floor', at: [30.5, 16.5], ease: .6, t: '다리목의 발자국', old: '우샤나케', d: ['돌바닥에 발 모양이 파여 있다. 건너가는 발은 한 사람 것, 돌아오는 발은 두 사람 것이다.', '§갈 때는 혼자여도 좋다. 올 때는 둘이어라.'] },

  h_wall: { r: 'hollow', k: 'wall', at: [18, 30.02, .55], s: [4, 1.7], pal: 'faded', t: '덧칠한 벽', old: '샤파나케이아', d: ['흰 칠이 벗겨진 자리로 옛 그림이 비친다.\n밤, 언덕, 하늘로 팔을 뻗은 사람들.', '칠 위에 시장의 도장이 찍혀 있다.\n§이 그림은 위험하므로 지움.\n\n다 지우지는 못했다.'] },
  h_echo: { r: 'hollow', k: 'wall', at: [33, 29.02, .55], s: [4.4, 1.7], pal: 'bone', t: '소리의 그림', old: '우샤나케', d: ['커다란 입에서 물결이 나와 골짜기에 부딪히고 되돌아온다.', '§칼이 지나간 소리에 사람이 말을 배웠다.\n\n첫 말은 누군가의 이름이었다고 한다.\n누구의 이름인지는 적혀 있지 않다.'] },
  h_stone: { r: 'hollow', k: 'stone', at: [14, 21], t: '문패를 모은 돌', old: '스타나케', d: ['떠난 집의 이름을 한 줄에 하나씩 새겼다.', '마지막 줄은 비어 있다.\n새기던 사람도 떠난 것이다.'] },

  w_wall: { r: 'western', k: 'wall', at: [26, 29.52, .7], s: [3.6, 2.2], pal: 'poster', t: '뒷벽의 현상 수배', old: '아키나케스', d: ['해의 얼굴이 커다랗게 그려져 있다.\n\n§수배. 죄목, 열흘째 퇴근하지 않음.\n§보상, 시원한 맥주.', '칠이 벗겨진 아래에 훨씬 오래된 그림이 있다.\n칼이 해를 스친다. 한가운데가 아니라 어깨를.'] },
  w_slab: { r: 'western', k: 'slab', at: [9, 23], t: '모래에 묻힌 벽', old: '아스마나케', d: ['사람들이 해를 등지고 걷는다. 그림자가 모두 사람보다 먼저 간다.', '§그늘은 해가 우리에게 진 빚이다. 나누어 써라.'] },
  w_stone: { r: 'western', k: 'stone', at: [35, 15], t: '마른 우물 자리', old: '아스마나케', d: ['동그라미 세 개는 비어 있고, 네 번째 동그라미에 물이 차 있다.', '§세 번은 혼자 팠고 세 번 말랐다.\n§네 번째는 이웃과 팠다.'] },

  p_slab: { r: 'plains', k: 'slab', at: [20, 15], t: '놀란 해', old: '아키나케스', d: ['칼이 잠든 해를 맞혔다. 해가 눈을 뜨고 있다.\n화난 얼굴이 아니라 놀란 얼굴이다.\n\n§칼이 잠든 해를 맞혀 깨웠다.', '아래쪽에 모래알이 줄지어 새겨져 있다.\n앞의 것이 다음 것을 밀고 있다.'] },
  p_floor: { r: 'plains', k: 'floor', at: [33, 18], t: '눈금이 하나뿐인 시계', old: '스타나케', d: ['가운데 구멍에 막대를 꽂으면 해시계가 된다. 그런데 눈금이 하나뿐이다.', '만든 사람들에게는 언제나 한낮이었다.'] },
  p_stone: { r: 'plains', k: 'stone', at: [10, 20], t: '거상을 세운 이들의 돌', old: '아라마나카이', d: ['§왕은 밤이 무서웠다.\n§우리는 왕이 무서웠다.\n§그래서 해를 붙들 것을 만들었다.', '돌 옆면에 작게 새긴 글.\n§아이들이 잠을 못 잔다.'] },

  c_wall: { r: 'cliff', k: 'wall', at: [16, 11], s: [5, 3], pal: 'bone', t: '하늘기둥의 벽화', old: '아키나케스', d: ['거인이 어깨로 하늘을 받치고 있다. 칼이 기둥을 스치자 하늘이 기운다.\n\n§칼이 하늘기둥을 스쳐 하늘이 기울었다.', '화공은 칼끝을 위로 그려 놓았다.\n누군가 아래로 고쳐 그리려다 만 자국이 있다.'] },
  c_tower: { r: 'cliff', k: 'wall', at: [28, 11], s: [4, 2.4], pal: 'bone', t: '기운 탑을 쌓는 사람들', old: '아스마나케', d: ['사람들이 탑을 비스듬히 쌓고 있다.\n\n§하늘이 기울었으니 탑도 기울어야 곧다.', '그 아래에 다른 사람이 적은 글.\n§건너편 마을도 자기들만 똑바로 섰다고 하더라.'] },
  c_stone: { r: 'cliff', k: 'stone', at: [26, 15], t: '느린 산의 돌', old: '마유나케스', d: ['작은 산 여섯이 새겨져 있다. 차례로 보면 조금씩 자리를 옮긴다.', '§산도 움직인다.\n§너무 느려서 아무도 인사하지 않을 뿐이다.'] },

  s_slab: { r: 'snow', k: 'slab', at: [18, 19], t: '첫 겨울의 벽화', old: '우샤나케', d: ['칼이 추위를 가른다. 한쪽에는 누운 사람이 있고, 사람들이 그 둘레에서 손을 잡고 있다.\n다른 쪽에는 새싹이 하나 있다.\n\n§칼이 추위를 갈라 계절을 나누었다.', '두 그림은 같은 물감으로, 같은 날에 그려졌다.'] },
  s_floor: { r: 'snow', k: 'floor', at: [16, 14], t: '눈 밑의 무늬', old: '아스마나케', d: ['눈이 쓸린 자리에 여섯 갈래 무늬가 드러나 있다. 갈래마다 집이 한 채씩 있다.', '가운데 화로는 비어 있다.\n불을 끈 밤에 새긴 것이다.'] },
  s_stone: { r: 'snow', k: 'stone', at: [36, 11], t: '불씨를 묻는 법', old: '우샤나케', d: ['§재로 덮어라.\n§숨 쉴 틈은 남겨라.\n§아침에 먼저 깬 사람이 분다.'] },

  r_wall: { r: 'ruins', k: 'wall', at: [43.5, 7.02, .3], s: [2.8, 1.9], pal: 'ochre', t: '못 박힌 하늘', old: '마유나케스', d: ['별들이 둥글게 돌고, 한가운데 칼이 못처럼 박혀 있다.\n\n§칼은 하늘을 붙든 못이다.', '별 옆에 숫자가 적혀 있다. 해마다 지우고 고쳐 쓴 자국이 겹쳐 있다.\n숫자는 조금씩 줄어든다.'] },
  r_slab: { r: 'ruins', k: 'slab', at: [10, 22], t: '열 사람이 그린 칼', old: '아키나케스', d: ['같은 칼을 열 사람이 그렸다. 하나도 같지 않다.', '§누가 거짓말을 하는가.\n\n그 밑에 다른 손으로 새긴 글.\n§아무도.'] },
  r_floor: { r: 'ruins', k: 'floor', at: [24, 20], t: '현자의 쟁반', old: '마유나케스', d: ['모래가 돌며 지나간 홈이 겹겹이 나 있다.\n\n§온 세상을 돌리려거든 한 점이 멎어 있어야 한다.', '한가운데 점 옆에 작은 글씨가 있다.\n§거기는 외롭지 않은가.'] },

  m_slab: { r: 'magic', k: 'slab', at: [27, 21], t: '별이 새는 밤', old: '우샤나케', d: ['칼이 밤을 베고 지나간다. 벤 자리로 별빛이 샌다.\n\n§칼이 밤을 베어 별빛이 샜다.', '가장 밝은 별 아래에 이름이 있다. 우샤나케.\n그 별에는 손가락이 다섯 개 그려져 있다.'] },
  m_floor: { r: 'magic', k: 'floor', at: [17, 21], t: '팽이가 돌던 자리', old: '우샤나케', d: ['수많은 팽이가 돌다 간 홈이 겹쳐 꽃 모양이 되었다.', '§아이가 태어나면 팽이를 돌린다.\n§쓰러지면 웃고, 다시 돌린다.'] },
  m_stone: { r: 'magic', k: 'stone', at: [9, 16], t: '웃음을 새긴 돌', old: '우샤나케', d: ['글은 없고 웃는 입만 여섯 개 새겨져 있다.', '맨 아래 입에는 이가 하나뿐이다.'] },

  d_wall: { r: 'dragon', k: 'wall', at: [22, 5], s: [4, 2.4], pal: 'ember', t: '불을 마시는 용', old: '아키나케스', d: ['칼이 하늘을 긁어 불이 붙었다. 용이 고개를 들고 그 불을 마신다.\n\n§칼이 하늘을 긁어 첫 불이 났다.', '용의 곁에 작은 사람이 쇠 두 조각을 들고 앉아 있다.\n용의 코끝과 사람의 손끝이 똑같이 붉다.'] },
  d_slab: { r: 'dragon', k: 'slab', at: [20, 23], t: '열아홉 집의 불', old: '아스마나케', d: ['집 열아홉 채를 붉은 선이 잇고 있다.', '어느 집이 처음인지 찾아본다.\n선이 둥글게 이어져 있어서 알 수 없다.'] },
  d_stone: { r: 'dragon', k: 'stone', at: [5.5, 19.5], ease: .6, t: '대장장이의 돌', old: '자스타나케스', d: ['§칼은 용의 불로만 벼려졌다.', '아래에 작게 새긴 글.\n§그럼 풀무는 누가 불었나.'] },

  a_slab: { r: 'abyss', k: 'slab', at: [16, 12], t: '구멍의 벽화', old: '자스타나케스', d: ['§하늘에서 떨어진 것이 땅을 뚫었다.\n\n그렇게 적혀 있다. 그런데 그림 속의 칼은 구멍에서 멀어지고 있다.', '구멍 가장자리에 발자국이 둘 있다.\n깊이 파였다. 힘껏 버틴 발이다.'] },
  a_stone: { r: 'abyss', k: 'stone', at: [28, 22], t: '이름을 삼킨 돌', old: '스타나케', d: ['§여기서 이름을 부르지 마라. 대답이 온다.', '다른 손으로 새긴 글.\n§대답이라도 듣고 싶었다.'] },
  a_floor: { r: 'abyss', k: 'floor', at: [26, 20], t: '등을 맞댄 화살', old: '아키나케스', d: ['화살표 둘이 등을 맞대고 있다. 하나는 하늘로, 하나는 땅으로.', '길이를 재어 본다. 똑같다.'] },

  l_slab: { r: 'arena', k: 'slab', at: [22, 10], t: '아직 나는 칼', old: '아키나케스', d: ['칼이 투기장을 한 바퀴 돌아 제자리로 오고 있다. 시작도 끝도 없다.\n\n§아키나케스는 아직 날고 있다.', '관중석의 얼굴은 모두 지워졌다. 하나만 남았다.\n구경하는 얼굴이 아니라, 누군가를 기다리는 얼굴이다.'] },
  l_stone: { r: 'arena', k: 'stone', at: [17, 21], t: '도전자들의 돌', old: '자스타나케스', d: ['§무엇을 이기러 왔는가.\n\n수많은 대답이 겹쳐 새겨져 읽을 수 없다.', '하나만 읽힌다.\n§어제.'] },
  l_floor: { r: 'arena', k: 'floor', at: [27.5, 24], t: '편 손', old: '자스타나케스', d: ['돌바닥에 커다란 손이 새겨져 있다. 쥔 손이 아니라 편 손이다.', '손금 자리에 길이 열 개 나 있다.'] },
};
for (const k in RELICS) RELICS[k].id = k;
export const relicsOf = id => Object.values(RELICS).filter(q => q.r === id);

// ---------- the old letters: cuts of a knife. One sign, shaped like a knife, is in every old name ----------
const SIZE = { slab: [2.6, 1.6], stone: [.8, 1.3], floor: [3, 3] }, PP = 24;
const letter = (P, x, y, ch, c) => {
  if (ch === '나케') { P.line(x + 2, y, x + 2, y + 6, c); P.line(x, y + 4, x + 4, y + 4, c); return 6; }
  const s = seeded(ch.charCodeAt(0) * 7 + 3), n = 2 + (s() * 2 | 0);
  for (let i = 0; i < n; i++) { const a = s() * 3 | 0, u = s() * 3 | 0; if (a === 0) P.line(x + u, y + (i ? 2 : 0), x + u, y + 6, c); else if (a === 1) P.line(x, y + 1 + u * 2, x + 3, y + 1 + u * 2, c); else P.line(x, y + 4 - u, x + 3, y + 1 + u, c); } return 5; };
const split = w => w.replace(/나[케카]/g, '|').split('').map(c => c === '|' ? '나케' : c);
const word = (P, x, y, w, c) => { for (const ch of split(w)) x += letter(P, x, y, ch, c); return x; };
const wordW = w => split(w).reduce((a, c) => a + (c === '나케' ? 6 : 5), -1);

// ---------- a small vocabulary of painted shapes ----------
const T = Math.PI * 2, sin = Math.sin, cos = Math.cos, R90 = Math.PI / 2;
function kit(P, C) {
  const L = (x0, y0, x1, y1, c, w) => P.line(x0, y0, x1, y1, c, w);
  const ring = (x, y, r, c, w = 1, a0 = 0, a1 = T) => { const n = Math.ceil(r * Math.abs(a1 - a0) * 1.6) + 2; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; if (w > 1) P.rect(x + cos(a) * r - w / 2, y + sin(a) * r - w / 2, w, w, c); else P.set(x + cos(a) * r, y + sin(a) * r, c); } };
  const star = (x, y, c = C.g, r = 2) => { P.set(x, y, c); for (let i = 1; i <= r; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) P.set(x + a * i, y + b * i, c); };
  const knife = (x, y, n, a, c = C.l, e = C.w) => { // x,y: where the hand would hold it; a: the way the point goes
    const ux = cos(a), uy = sin(a), px = -uy, py = ux, b = n * .3, w = Math.max(1, n * .075), at = (u, v) => [x + ux * u + px * v, y + uy * u + py * v];
    P.poly([at(b, w), at(n * .86, w), at(n, 0), at(n * .86, -w), at(b, -w)], e); L(...at(b, w), ...at(n, 0), c); L(x, y, ...at(b, 0), c, n > 22 ? 3 : 2); L(...at(b, w * 2.4), ...at(b, -w * 2.4), c, n > 30 ? 2 : 1); };
  const man = (x, y, s, pose = 'up', c = C.l, f = 1) => { // y: the ground under the feet, s: height
    const hy = y - s * .86, sh = y - s * .66, hp = y - s * .36, r = Math.max(1.1, s * .13), w = Math.max(1, s * .09);
    if (pose === 'lie') { P.ell(x - s * .4, y - 2, r, r, c); L(x - s * .25, y - 1, x + s * .5, y - 1, c, w + 1); return; }
    if (pose === 'sit') { P.ell(x, y - s * .62, r, r, c); L(x, y - s * .46, x, y - s * .12, c, w * 2); L(x, y - 1, x + f * s * .34, y - 1, c, w); L(x, y - s * .4, x + f * s * .4, y - s * .34, c, w); return; }
    P.ell(x, hy, r, r, c); P.poly([[x - s * .13, sh], [x + s * .13, sh], [x + s * .07, hp], [x - s * .07, hp]], c); L(x, sh, x, hp, c, w); L(x, hp, x - s * .13, y - 1, c, w); L(x, hp, x + s * .13, y - 1, c, w);
    const arm = (dx, dy) => L(x, sh + .5, x + dx * s, sh + dy * s, c, w);
    if (pose === 'up') { arm(f * .26, -.36); arm(-f * .2, .22); } if (pose === 'both') { arm(.26, -.32); arm(-.26, -.32); } if (pose === 'stand') { arm(.16, .26); arm(-.16, .26); } if (pose === 'hold') { arm(.32, .04); arm(-.32, .04); }
    if (pose === 'carry') { arm(f * .2, .24); P.ell(x - f * s * .2, sh + s * .04, r * 1.2, r * 1.5, C.a); P.ell(x - f * s * .2, sh - s * .14, r * .8, r * .8, C.a); }
  };
  const sun = (x, y, r, face, c = C.y) => {
    P.ell(x, y, r, r, c); ring(x, y, r, C.a); for (let i = 0; i < 12; i++) { const a = i / 12 * T; L(x + cos(a) * (r + 2), y + sin(a) * (r + 2), x + cos(a) * (r * 1.4 + 2), y + sin(a) * (r * 1.4 + 2), C.a); } const e = r * .36; if (!face) return;
    for (const s of [-1, 1]) if (face === 'wow') ring(x + s * e, y - r * .15, Math.max(1, r * .16), C.l); else P.rect(x + s * e - .5, y - 2, 1.5, 2, C.l);
    if (face === 'wow') ring(x, y + r * .45, Math.max(1, r * .16), C.l); if (face === 'sad') ring(x, y + r * .75, r * .35, C.l, 1, Math.PI * 1.15, Math.PI * 1.85); if (face === 'grin') L(x - r * .3, y + r * .4, x + r * .3, y + r * .4, C.l); };
  const wave = (x0, x1, y, a, c, p = 5) => { for (let x = x0; x <= x1; x++) P.set(x, y + Math.round(sin(x / p * 2) * a), c); };
  const house = (x, y, s, c = C.l) => { L(x - s, y, x - s, y - s, c); L(x + s, y, x + s, y - s, c); L(x - s, y, x + s, y, c); L(x - s - 1, y - s, x, y - s * 1.9, c); L(x + s + 1, y - s, x, y - s * 1.9, c); P.set(x, y - s * .5, C.a); };
  const hill = (x, y, w, h, c) => P.poly([[x - w, y], [x - w * .3, y - h * .8], [x, y - h], [x + w * .4, y - h * .7], [x + w, y]], c);
  return { P, ring, L, star, knife, man, sun, wave, house, hill };
}

// ---------- the pictures ----------
const PICS = {
  v_wall(k, w, h, C) { k.sun(w * .68, h * .42, 9, 'sad'); k.knife(w * .22, h * .3, 22, .12); k.L(4, h * .34, 14, h * .32, C.b); k.L(6, h * .44, 13, h * .42, C.b); k.man(w * .16, h - 3, 14, 'up', C.b); k.man(w * .32, h - 3, 10, 'both', C.a); k.man(w * .42, h - 3, 8, 'both', C.w); k.house(w * .9, h - 14, 5, C.w); k.star(w * .9, 5); },
  v_stone(k, w, h, C) { k.knife(w / 2, h * .62, h * .5, -R90); for (let i = 0; i < 10; i++) k.L(5 + (i % 5) * 2, h - 11 + (i / 5 | 0) * 3 - 3, 5 + (i % 5) * 2, h - 13 + (i / 5 | 0) * 3 - 1, C.l); k.star(w / 2, 2, C.g, 1); },
  v_floor(k, w, h, C) { for (const r of [12, 19, 27]) { k.ring(w / 2, h / 2, r, C.l); const n = r * .7 | 0; for (let i = 0; i < n; i++) { const a = i / n * T + r; k.star(w / 2 + cos(a) * r, h / 2 + sin(a) * r, C.w, 1); } } k.star(w / 2, h / 2, C.g, 5); },
  f_wall(k, w, h, C) { const x = w * .56; k.P.poly([[x - 3, h * .4], [x + 3, h * .4], [x + 2, h * .74], [x, h * .86], [x - 2, h * .74]], C.w); k.L(x, h * .42, x, h * .82, C.l); k.L(x - 8, h * .4, x + 8, h * .4, C.l, 2); k.L(x, h * .4, x, h * .16, C.l, 3); for (const [a, b, r] of [[-12, .2, 5], [11, .18, 5], [-5, .1, 5], [5, .08, 5], [0, .05, 4]]) { k.L(x, h * .3, x + a, h * b, C.l); k.P.ell(x + a, h * b + 1, r, r * .75, C.n); } for (const s of [-1, 1]) for (const q of [6, 11, 17]) k.L(x, h * .78, x + s * q, h - 3 + (q % 3), C.l); k.man(8, h - 4, 12, 'carry'); k.star(6, 6); },
  f_slab(k, w, h, C) { [15, 18, 13, 17, 14, 9].forEach((s, i) => { const x = 7 + i * 9.4; k.man(x, h - 11, s, 'up'); k.knife(x + s * .28, h - 12 - s * 1.06, 6, -1.1); }); k.L(2, h - 10, w - 3, h - 10, C.l); k.star(w - 5, 4); },
  f_stone(k, w, h, C) { for (let i = 0; i < 5; i++) { const x = 3 + (i % 2) * 6, y = 5 + i * 3.8; k.P.poly([[x, y], [x + 3, y - 2], [x + 7, y], [x + 3, y + 2]], C.n); k.L(x - 1, y, x + 6, y, C.l); } k.star(15, 3, C.g, 1); },
  b_wall(k, w, h, C) { for (let i = 0; i < 4; i++) { const y = h * .4 + i * 5; k.L(4, y, w * .42, y, C.b); k.wave(w * .58 | 0, w - 5, y, 1.6, C.b, 4); } k.knife(w * .4, h * .92, h * .8, -1.15); for (const [x, y] of [[12, 8], [20, 12]]) { k.L(x - 3, y, x, y + 2, C.l); k.L(x, y + 2, x + 3, y, C.l); } k.P.ell(w * .78, h * .5, 5, 1.8, C.a); k.P.poly([[w * .78 + 4, h * .5], [w * .78 + 9, h * .5 - 3], [w * .78 + 9, h * .5 + 3]], C.a); k.star(w * .88, 7); },
  b_stone(k, w, h, C) { k.P.poly([[2, h * .4], [w - 3, h * .4], [w - 6, h * .52], [5, h * .52]], C.l); k.L(w / 2, h * .4, w / 2, h * .14, C.l); k.P.poly([[w / 2 + 1, h * .15], [w / 2 + 6, h * .34], [w / 2 + 1, h * .34]], C.a); k.wave(1, w - 2, h * .58, 1, C.b, 3); k.wave(1, w - 2, h * .67, 1, C.b, 3); k.star(4, 4, C.g, 1); },
  b_floor(k, w, h, C) { const foot = (x, y, up, c, s = 1) => { const d = up ? -1 : 1; k.P.ell(x, y, 2.6 * s, 4.4 * s, c); k.P.ell(x, y - d * 5.6 * s, 2 * s, 2 * s, c); for (let i = -1; i <= 1; i++) k.P.set(x + i * 2 * s, y + d * 6 * s, c); }; for (let i = 0; i < 3; i++) { foot(18 + (i % 2) * 7, 54 - i * 17, true, C.l); foot(38 + (i % 2) * 6, 18 + i * 17, false, C.l); foot(53 + (i % 2) * 5, 21 + i * 15, false, C.a, .75); } k.star(w / 2, 8, C.g, 2); k.ring(w / 2, h / 2, 33, C.l); },
  h_wall(k, w, h, C) { k.hill(w * .3, h - 2, w * .36, h * .34, C.b); k.hill(w * .76, h - 2, w * .3, h * .26, C.b); [[.16, 13, .18], [.3, 15, .34], [.43, 12, .19], [.68, 12, .2], [.8, 14, .25]].forEach(([x, s, u]) => { const y = h - 2 - h * u; k.man(w * x, y, s, 'up'); k.P.rect(w * x - 1, y - s * .5, 3, s * .28, C.w); k.knife(w * x + s * .45, y - s * 1.2, 7, -1.1); }); for (const [x, y] of [[8, 6], [38, 4], [58, 9], [88, 5], [72, 4]]) k.star(x, y, C.w, 1); for (let i = 0; i < 5; i++) k.P.ell(w * (.08 + i * .22), h * (.2 + (i * 37 % 60) / 100), 8 + i % 3 * 3, 3 + i % 2 * 2, C.wash); k.star(w * .5, 6); k.ring(w - 13, h - 18, 6, C.a, 2); k.L(w - 16, h - 21, w - 10, h - 15, C.a); },
  h_echo(k, w, h, C) { k.P.poly([[3, h * .2], [16, h * .18], [22, h * .4], [15, h * .46], [22, h * .52], [15, h * .8], [3, h * .86]], C.l); k.P.ell(9, h * .34, 1.5, 1.5, C.w); for (let i = 0; i < 4; i++) { k.ring(20, h * .46, 12 + i * 11, C.a, 1, -.5, .5); k.ring(w - 14, h * .5, 9 + i * 10, C.b, 1, Math.PI - .42, Math.PI + .42); } k.P.poly([[w - 2, 2], [w - 10, h * .2], [w - 14, h * .5], [w - 8, h * .74], [w - 3, h * .74]], C.n); k.star(w * .5, 5); },
  h_stone(k, w, h, C) { for (let i = 0; i < 5; i++) { const y = 3 + i * 3.6; k.L(2, y, 4, y, C.a); for (let x = 6; x < 10 + (i * 7) % 8; x += 2) k.L(x, y - 1, x, y + 1, C.l); } k.L(2, 21, w - 3, 21, C.l); k.star(16, 2, C.g, 1); },
  w_wall(k, w, h, C) { k.sun(w * .42, h * .56, 11, 'grin'); k.P.rect(w * .42 - 8, h * .56 - 12, 17, 2, C.l); k.P.rect(w * .42 - 5, h * .56 - 17, 11, 5, C.l); k.P.rect(w * .78 - 4, h * .5, 8, 11, C.y); k.P.rect(w * .78 - 4, h * .46, 8, 3, C.w); k.ring(w * .78 + 6, h * .6, 3, C.l); for (let i = 0; i < 7; i++) k.L(11 + i * 10, 6, 14 + i * 10, 8, C.a, 2); k.knife(3, h * .94, 16, -.6); k.star(6, h * .74); },
  w_slab(k, w, h, C) { k.sun(9, 10, 5); for (let i = 0; i < 4; i++) { const x = 21 + i * 10, s = 14 - (i % 3) * 2; k.man(x, h - 12, s, 'stand'); k.P.poly([[x - 1, h - 11], [x + 2, h - 11], [x + 11, h - 8], [x + 9, h - 8]], C.b); } k.L(3, h - 12, w - 4, h - 12, C.l); k.star(w - 5, 5); },
  w_stone(k, w, h, C) { [[5, 5], [13, 5], [5, 13], [13, 13]].forEach(([x, y], i) => { k.ring(x, y, 3.2, C.l); if (i === 3) k.P.ell(x, y, 2.6, 2.6, C.b); }); k.star(9, 9, C.g, 1); k.man(6, 24, 6, 'stand'); k.man(12, 24, 6, 'stand', C.a); },
  p_slab(k, w, h, C) { k.sun(w * .66, h * .38, 8, 'wow'); k.knife(w * .14, h * .5, 24, -.18); for (let i = 0; i < 9; i++) k.P.ell(6 + i * 6.4, h - 11 + (i % 2), 1.7, 1.7, i > 5 ? C.w : C.l); k.star(6, 5); },
  p_floor(k, w, h, C) { k.ring(w / 2, h / 2, 30, C.l, 2); k.ring(w / 2, h / 2, 24, C.l); k.P.ell(w / 2, h / 2, 3, 3, C.l); k.P.rect(w / 2 - 1, h / 2 - 29, 3, 8, C.a); for (let i = 0; i < 16; i++) { const a = i / 16 * T; k.L(w / 2 + cos(a) * 8, h / 2 + sin(a) * 8, w / 2 + cos(a) * 15, h / 2 + sin(a) * 15, C.y); } k.star(w / 2, h / 2 - 18, C.g, 1); },
  p_stone(k, w, h, C) { k.P.rect(5, 8, 9, 11, C.l); k.P.rect(7, 4, 5, 4, C.l); k.L(5, 10, 2, 4, C.l, 2); k.L(14, 10, 17, 4, C.l, 2); k.P.ell(w / 2, 2, 5, 2, C.a); k.star(w / 2, 2, C.g, 1); for (let i = 0; i < 4; i++) k.P.set(3 + i * 4, 21, C.a); },
  c_wall(k, w, h, C) { k.P.poly([[2, h * .17], [w - 3, h * .03], [w - 3, h * .1], [2, h * .24]], C.b); for (let i = 0; i < 8; i++) k.star(10 + i * 14, h * .2 - i * 1.2 - 4, C.w, 1); const x = w * .36; k.hill(x, h - 2, 26, h * .5, C.n); k.P.poly([[x - 11, h * .46], [x + 11, h * .46], [x + 8, h * .72], [x - 8, h * .72]], C.l); k.P.ell(x, h * .36, 6, 6, C.l); k.L(x - 10, h * .48, x - 17, h * .23, C.l, 4); k.L(x + 10, h * .48, x + 18, h * .18, C.l, 4); k.P.rect(x - 3, h * .35, 2, 1, C.hole); k.P.rect(x + 2, h * .35, 2, 1, C.hole); k.knife(w * .66, h * .82, 34, -1.0); for (let i = 0; i < 3; i++) k.L(w * .61 + i * 4, h * .94, w * .64 + i * 4, h * .87, C.a); k.L(w * .88, h * .3, w * .86, h * .5, C.l); k.L(w * .86, h * .5, w * .84, h * .45, C.l); k.L(w * .86, h * .5, w * .885, h * .46, C.l); k.man(w * .93, h - 14, 10, 'carry', C.l, -1); k.star(w - 9, h * .17); },
  c_tower(k, w, h, C) { [[.2, 5, .2], [.5, 7, .22], [.8, 4, .18]].forEach(([u, n, s]) => { for (let i = 0; i < n; i++) { const x = w * u + i * 12 * s, y = h - 13 - i * 5; k.P.poly([[x - 7 + i * .5, y], [x + 7 - i * .5, y], [x + 8 - i * .5, y - 4], [x - 6 + i * .5, y - 4]], i % 2 ? C.n : C.l); } k.man(w * u - 11, h - 12, 11, 'both', C.a); }); k.L(2, h - 12, w - 3, h - 12, C.l); k.L(2, 9, w - 3, 2, C.b); k.star(w * .92, 12); },
  c_stone(k, w, h, C) { for (let i = 0; i < 6; i++) { const y = 6 + i * 3.4, x = 5 + i * 1.6; k.P.poly([[x - 4, y], [x, y - 4], [x + 4, y]], i % 2 ? C.n : C.l); } k.star(15, 4, C.g, 1); },
  s_slab(k, w, h, C) { for (const [a, b, u, v] of [[.12, .3, 7, 8], [.24, .24, 9, 7], [.36, .34, 8, 9], [.18, .5, 9, 6], [.4, .52, 6, 5]]) k.P.ell(w * a, h * b, u, v, C.ice); k.knife(w * .5, h - 10, 27, -R90 + .1); k.man(w * .24, h - 12, 11, 'lie'); for (const x of [.07, .18, .3, .41]) k.man(w * x, h - 16, 11, 'hold'); const x = w * .77; k.L(x, h - 12, x, h - 22, C.n, 2); k.P.ell(x - 4, h - 23, 4, 2, C.n); k.P.ell(x + 4, h - 25, 4, 2, C.n); k.L(w * .6, h - 12, w - 4, h - 12, C.l); for (const [a, b] of [[8, 7], [18, 5], [27, 9]]) k.star(a, b, C.w, 1); k.star(w * .88, 6); },
  s_floor(k, w, h, C) { for (let i = 0; i < 6; i++) { const a = i / 6 * T - R90, X = u => w / 2 + cos(a) * u, Y = u => h / 2 + sin(a) * u; k.L(X(8), Y(8), X(22), Y(22), C.b, 2); for (const s of [-1, 1]) k.L(X(15), Y(15), w / 2 + cos(a + s * .35) * 21, h / 2 + sin(a + s * .35) * 21, C.b); k.house(X(28), Y(28) + 3, 3); } k.ring(w / 2, h / 2, 6, C.l, 2); k.star(w / 2, h / 2, C.g, 1); },
  s_stone(k, w, h, C) { k.P.poly([[3, 21], [6, 14], [13, 14], [16, 21]], C.l); k.P.ell(w / 2, 18, 2, 2, C.a); k.P.poly([[w / 2, 4], [w / 2 + 3, 11], [w / 2 - 3, 11]], C.a); k.star(4, 4, C.g, 1); },
  r_wall(k, w, h, C) { const x = w / 2, y = h * .45; for (const r of [10, 15, 20]) { k.ring(x, y, r, C.b); const n = r * .5 | 0; for (let i = 0; i < n; i++) { const a = i / n * T + r; k.star(x + cos(a) * r, y + sin(a) * r, C.w, 1); } } for (let i = 0; i < 6; i++) { const sx = i % 2 ? w - 11 : 4; k.L(sx, 6 + i * 5, sx + 6 - i * .7, 6 + i * 5, C.l); k.L(sx, 8 + i * 5, sx + 6 - i, 8 + i * 5, C.a); } k.knife(x, y - 7, 17, R90); k.star(x, y - 8, C.g, 2); },
  r_slab(k, w, h, C) { for (let i = 0; i < 10; i++) { const x = 7 + (i % 5) * 12, y = i < 5 ? 14 : 27, a = -R90 + [0, .5, -.4, .2, 3.1, -.2, .7, 0, 2.7, -.6][i]; k.knife(x - cos(a) * 5, y - 4 - sin(a) * 5, 8 + i % 4 * 1.5, a, [C.l, C.a, C.b][i % 3]); } k.star(w - 4, 16, C.g, 1); },
  r_floor(k, w, h, C) { for (let r = 6; r < 33; r += 4) k.ring(w / 2, h / 2, r, r % 8 === 6 ? C.l : C.n, 1, r, r + 5.4); for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 5 + i * .68; k.P.set(w / 2 + cos(a) * r, h / 2 + sin(a) * r, C.w); } k.P.ell(w / 2, h / 2, 2, 2, C.l); k.star(w / 2, h / 2, C.g, 1); },
  m_slab(k, w, h, C) { for (const [a, b, u, v] of [[.14, .4, 8, 9], [.3, .3, 12, 9], [.48, .38, 12, 11], [.66, .34, 12, 10], [.84, .42, 8, 8], [.4, .5, 14, 7]]) k.P.ell(w * a, h * b, u, v, C.night); k.L(4, h - 15, w * .62, 6, C.w, 2); k.knife(w * .58, 9, 14, -.5); [[8, 18], [16, 12], [24, 17], [30, 6], [50, 24], [22, 23], [55, 18]].forEach(([x, y], i) => k.star(x, y, C.w, i % 3 ? 1 : 2)); const x = w * .64, y = h * .5; for (let i = 0; i < 5; i++) { const a = -R90 + (i - 2) * .62; k.L(x, y, x + cos(a) * 6, y + sin(a) * 6, C.g, 2); } k.P.ell(x, y + 1, 3, 3, C.g); },
  m_floor(k, w, h, C) { for (let i = 0; i < 8; i++) { const a = i / 8 * T; k.ring(w / 2 + cos(a) * 14, h / 2 + sin(a) * 14, 14, i % 2 ? C.a : C.b); } k.ring(w / 2, h / 2, 31, C.l); k.P.poly([[w / 2 - 5, h / 2 - 3], [w / 2 + 6, h / 2 - 3], [w / 2 + 1, h / 2 + 6]], C.y); k.L(w / 2, h / 2 - 3, w / 2, h / 2 - 7, C.l); k.star(w / 2, h / 2 - 9, C.g, 1); },
  m_stone(k, w, h, C) { for (let i = 0; i < 6; i++) { const x = i % 2 ? 14 : 5, y = 3 + (i / 2 | 0) * 7, c = i % 2 ? C.a : C.l; k.ring(x, y, 3.4, c, 1, .15, Math.PI - .15); k.L(x - 3, y, x + 3, y, c); } k.P.set(14, 18, C.w); k.star(9, 13, C.g, 1); },
  d_wall(k, w, h, C) { for (let i = 0; i < 9; i++) { const x = 6 + i * 6; k.P.poly([[x, 6 - i * .5], [x + 4, 6 - i * .5], [x + 2 + i % 2, 13 + i % 3 * 3]], i % 2 ? C.y : C.a); } k.L(4, 6, w * .6, 2, C.a); k.knife(w * .6, 9, 20, -.18); const pts = []; for (let i = 0; i <= 78; i++) { const u = i / 78; pts.push([w * .84 - u * w * .5, h * .74 - sin(u * 5) * 6 - Math.max(0, u - .7) * 56]); } pts.forEach(([x, y], i) => { const r = 1.6 + i / 78 * 1.8 + sin(i / 78 * Math.PI) * 4; k.P.ell(x, y, r, r, C.l); }); const [hx, hy] = pts[78]; k.P.poly([[w * .6, h * .56], [w * .7, h * .28], [w * .78, h * .4], [w * .74, h * .62]], C.n); k.P.poly([[hx + 4, hy - 4], [hx - 10, hy - 7], [hx - 7, hy], [hx - 10, hy + 2], [hx + 4, hy + 4]], C.l); k.P.rect(hx - 11, hy - 8, 3, 3, C.a); k.P.set(hx - 2, hy - 3, C.hole); k.L(hx + 3, hy - 4, hx + 8, hy - 9, C.l, 2); k.man(12, h - 6, 15, 'sit'); k.P.rect(18, h - 13, 3, 3, C.a); k.star(w - 9, 8); },
  d_slab(k, w, h, C) { const N = 19, A = i => [w / 2 + cos(i / N * T) * 26, h * .38 + sin(i / N * T) * 10]; for (let i = 0; i < N; i++) k.L(...A(i), ...A(i + 1), C.a); for (let i = 0; i < N; i++) { const [x, y] = A(i); k.P.rect(x - 1, y - 1, 3, 3, C.l); k.P.set(x, y - 2, C.l); k.P.set(x, y, C.y); } k.star(w / 2, h * .38); },
  d_stone(k, w, h, C) { k.P.rect(4, 14, 11, 3, C.l); k.P.rect(7, 17, 5, 4, C.l); k.P.poly([[2, 12], [2, 4], [9, 8]], C.n); k.L(9, 8, 12, 8, C.l); k.P.poly([[14, 12], [12, 7], [15, 3], [17, 8], [17, 12]], C.a); k.star(9, 2, C.g, 1); },
  a_slab(k, w, h, C) { const g = h * .56; k.L(2, g, w * .3, g, C.l); k.L(w * .7, g, w - 3, g, C.l); k.P.poly([[w * .3, g], [w * .7, g], [w * .62, h * .77], [w * .38, h * .77]], C.night); for (const s of [-1, 1]) k.L(w / 2 + s * 12, g, w / 2 + s * 8, h * .74, C.l); k.knife(w * .46, h * .5, 17, -1.25); k.P.ell(w * .22, g - 1, 3, 1.4, C.a); k.P.ell(w * .12, g - 1, 3, 1.4, C.a); k.L(w * .82, 4, w * .82, 12, C.b); k.L(w * .82, 12, w * .79, 9, C.b); k.L(w * .82, 12, w * .85, 9, C.b); k.star(w * .64, 4); },
  a_stone(k, w, h, C) { k.ring(w / 2, 9, 7, C.l, 2); k.P.ell(w / 2, 9, 4, 4, C.night); for (let i = 0; i < 3; i++) k.ring(w / 2, 23, 2 + i * 2.2, C.b, 1, Math.PI * 1.2, Math.PI * 1.8); k.star(w / 2, 9, C.g, 1); },
  a_floor(k, w, h, C) { const a = (d, c) => { k.L(w / 2, h / 2 + d * 4, w / 2, h / 2 + d * 24, c, 3); k.P.poly(d < 0 ? [[w / 2 - 6, h / 2 - 21], [w / 2 + .5, h / 2 - 31], [w / 2 + 7, h / 2 - 21]] : [[w / 2 - 6, h / 2 + 21], [w / 2 + 7, h / 2 + 21], [w / 2 + .5, h / 2 + 31]], c); }; a(-1, C.w); a(1, C.a); k.ring(w / 2, h / 2, 34, C.l); for (const i of [1, 2]) for (const s of [-1, 1]) k.L(w / 2 + 12, h / 2 + s * i * 11, w / 2 + 16, h / 2 + s * i * 11, C.l); k.star(w / 2, h / 2, C.g, 2); },
  l_slab(k, w, h, C) { const x = w / 2, y = h * .36; for (let i = 0; i < 60; i++) { const a = i / 60 * T; if (a > 5.1 && a < 5.9) continue; k.P.set(x + cos(a) * 21, y + sin(a) * 8, i % 3 ? C.l : C.a); } k.knife(x + 4, y - 11, 15, .35); for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI, fx = x + cos(a) * 28, fy = y + 2 + sin(a) * 13; if (i === 4) { k.P.ell(fx, fy - 1, 2.6, 2.6, C.w); k.P.set(fx - 1, fy - 1, C.l); k.P.set(fx + 1, fy - 1, C.l); } else k.ring(fx, fy - 1, 1.6, C.n); } k.star(x, y); },
  l_stone(k, w, h, C) { const s = seeded(9); for (let i = 0; i < 14; i++) letter(k.P, 2 + s() * 12, 2 + s() * 10, '가나다라마바사아'[i % 8], C.n); k.star(15, 3, C.g, 1); },
  l_floor(k, w, h, C) { const x = w / 2, y = h * .6; k.P.ell(x, y, 13, 13, C.w); for (const [a, b, r] of [[-11, -20, 3], [-4, -26, 3.2], [4, -26, 3.2], [11, -21, 3]]) k.L(x + a * .8, y - 6, x + a, y + b, C.w, r * 2); k.L(x + 9, y + 4, x + 22, y - 6, C.w, 6); for (let i = 0; i < 10; i++) { const a = -2.7 + i * .25; k.L(x, y + 7, x + cos(a) * 11, y + 5 + sin(a) * (9 + i % 3), i % 3 ? C.l : C.a); } k.ring(w / 2, h / 2, 34, C.l); k.star(x, y + 7, C.g, 1); },
};
// faded pigments: l line, a red earth, b blue, n muted fill, y yellow, w pale, g the one gold star
const PAL = {
  bone: ['#e4d8c0', '#c8603c', '#93b6c4', '#aa9a68', '#dca648', '#f6eedc'], ember: ['#e8cfa6', '#f0743c', '#a0b0b8', '#b48a54', '#f0b04c', '#fff0d0'],
  ochre: ['#4a2418', '#a8452c', '#4a7086', '#7c7a4c', '#d09a42', '#ead9b4'], chalk: ['#3c3a40', '#d8706a', '#4f8fb8', '#6a9a60', '#f0c850', '#8a6a58'], faded: ['#3c2c34', '#a04a40', '#4a5878', '#7a7468', '#c8a058', '#e4dac4'], poster: ['#42241a', '#a83c28', '#4a6a7a', '#8a7450', '#e0a03c', '#f2e6c4'],
  carve: ['#3e342e', '#8e3e2c', '#3e6274', '#66603f', '#b98a3c', '#e2d8bc'], floor: ['#4a4440', '#9c5038', '#4c7488', '#7e7866', '#c89c4c', '#e6dcc2'],
};
const pal = n => { const [l, a, b, nn, y, w] = PAL[n].map(c => col(c)); return { l, a, b, n: nn, y, w, g: col('#ffd468'), wash: col('#e8e0d0'), ice: col('#a9c6d6'), night: col('#2c3050'), hole: 1 }; };
// soft blotches: where the weather has reached and where it has not
const blotch = r => { const g = Array.from({ length: 400 }, r), e = t => t * t * (3 - 2 * t); return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = e(x - i), v = e(y - j), q = (a, b) => g[(a % 20) + (b % 20) * 20]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
const fade = (c, a) => ((c & 0xffffff) | (Math.max(0, Math.min(255, a * 255 | 0)) << 24)) >>> 0;
// the finished picture: worn by weather, with one star of gold leaf that the weather never took
function paint(id) {
  const q = RELICS[id], [sw, sh] = q.s || SIZE[q.k], w = Math.round(sw * PP), h = Math.round(sh * PP), P = new PX(w, h), C = pal(q.pal || (q.k === 'floor' ? 'floor' : 'carve')), r = seeded(id.charCodeAt(0) * 131 + id.charCodeAt(2) * 17 + id.length), k = kit(P, C);
  if (q.k === 'floor') for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { // laid paving stones, some of them gone at the rim
    const d = Math.hypot(i - w / 2 + .5, j - h / 2 + .5), g = Math.floor(d / 7), n = Math.max(6, g * 7), a = (Math.atan2(j - h / 2 + .5, i - w / 2 + .5) / T + 1) * n + g * .37, f = a - Math.floor(a), v = Math.sin((Math.floor(a) % n) * 12.9 + g * 78.2) * 43758.5, s = v - Math.floor(v);
    if (d < w / 2 - 1 && d % 7 > .9 && f > 1.1 / Math.max(6, d * T / n) && !(g >= 4 && s < .22)) P.set(i, j, mix(col('#8c867a'), col('#b4ac9a'), s)); }
  PICS[id](k, w, h, C);
  if (q.k === 'slab') word(P, (w - wordW(q.old)) / 2 | 0, h - 8, q.old, C.l);
  else if (q.k === 'stone') { const W = split(q.old), s = W.indexOf('나케'); letter(P, 2, h - 8, W[0], C.l); letter(P, w / 2 - 2 | 0, h - 8, W[1 % W.length === s ? 0 : 1], C.l); letter(P, w - 6, h - 8, '나케', C.l); }
  else if (q.k === 'wall' && id !== 'w_wall') word(P, w - wordW(q.old) - 4, h - 9, q.old, C.l);
  const d = new Uint32Array(P.d), n1 = blotch(r), n2 = blotch(r), cutIn = q.k === 'slab' || q.k === 'stone';
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const c = P.d[j * w + i], k = j * w + i; if (c === 1) { d[k] = 0; continue; } if (c === C.g) continue;
    if (q.k === 'floor') { if (c && r() < .06 + (n1(i / 6, j / 6) > .74 ? .5 : 0)) d[k] = 0; continue; }
    // the colour has sunk into the wall itself: thin everywhere, almost gone in places, and the grain of the stone shows through
    const old = n1(i / 11, j / 11) * .7 + n2(i / 4, j / 4) * .3, a = (c === C.night || c === C.ice ? .5 : c === C.wash ? .4 : cutIn ? .84 : .9) * Math.min(1, .3 + old * 1.25) * (.84 + r() * .16);
    if (c) { d[k] = a < .2 && r() < .5 ? 0 : fade(c, a); continue; }
    if (!cutIn) { let b = 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + u, y = j + v, t = x >= 0 && y >= 0 && x < w && y < h ? P.d[y * w + x] : 0; if (t > 1 && t !== C.g) b = t; } if (b) d[k] = fade(b, .2 * a); } }
  if (cutIn) for (let j = h - 2; j >= 0; j--) for (let i = w - 2; i >= 0; i--) { const c = P.d[j * w + i], k = (j + 1) * w + i + 1; if (c === C.l && !P.d[k]) d[k] = fade(0xe4f2ff, .34); } // the lit lower edge of a cut
  return { w, h, d, gold: C.g };
}
const toCanvas = ({ w, h, d }, only) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), m = x.createImageData(w, h); new Uint32Array(m.data.buffer).set(only ? d.map(v => v === only ? v : 0xff000000) : d); x.putImageData(m, 0, 0); return c; };
const ROCK = { v_wall: '#bdb4a2', f_wall: '#9ba487', h_wall: '#bcb19c', h_echo: '#6e4a34', w_wall: '#95592f', b_wall: '#75685a', c_wall: '#5c5d62', c_tower: '#5c5d62', r_wall: '#bfae84', d_wall: '#5a2a20' }, WOOD = ['h_echo', 'w_wall'];
const shots = {}; // what is seen up close, and kept in the book
export function relicShot(id) {
  if (shots[id]) return shots[id]; const q = RELICS[id], p = paint(id), b = 22, W = p.w + b * 2, H = p.h + b * 2, s = seeded(id.length * 7 + p.w), n1 = blotch(s), n2 = blotch(s), base = col(ROCK[id] || (q.k === 'floor' ? '#6f6a60' : TINT[q.r])), dk = col('#1c1410'), lt = col('#fff4dc'), bg = new Uint32Array(W * H), wood = WOOD.includes(id), cliff = q.k === 'wall' && !wood && id !== 'h_wall';
  const seeds = cliff ? Array.from({ length: Math.ceil(W * H / 330) }, () => [s() * W, s() * H]) : null;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const e = Math.min(i, j, W - 1 - i, H - 1 - j), ed = q.k === 'floor' ? W / 2 - 2 - Math.hypot(i - W / 2, j - H / 2) : e; const al = Math.min(1, (ed - n1(i / 9, j / 9) * 9) / 17); if (al <= .02) continue; // the light ends here, not the wall
    let v = (q.k === 'slab' || q.k === 'stone' ? -.2 : 0) + (n1(i / 10 + 3, j / 10) - .5) * .36 + (s() - .5) * .1, c = base;
    if (wood) v += i % 13 === 0 ? -.45 : (n2(i * 1.3, j / 14) - .5) * .25; else if (seeds) { let a = 1e9, t = 1e9; for (const [x, y] of seeds) { const f = Math.hypot((i - x) * .8, j - y); if (f < a) { t = a; a = f; } else if (f < t) t = f; } v += t - a < 1.3 ? -.4 : t - a < 2.6 ? .1 : 0; } else if (q.k === 'slab' && (i - b) % 12 === 0) v -= .25;
    bg[j * W + i] = fade(mix(c, v < 0 ? dk : lt, Math.min(.6, Math.abs(v))), al); }
  const c = toCanvas({ w: W, h: H, d: bg }), x = c.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.drawImage(toCanvas(p), b, b);
  const o = document.createElement('canvas'), k = 4; o.width = W * k; o.height = H * k; const y = o.getContext('2d'); y.imageSmoothingEnabled = false; y.drawImage(c, 0, 0, o.width, o.height); return shots[id] = o.toDataURL(); }

// ---------- finding a place ----------
const walk = c => c && !c.blk && !c.wall && c.t !== 'void' && (c.t !== 'w' || c.deck);
function reach(m) { const s = m.start || m.entry.west || m.entry.east, Q = [[Math.floor(s[0]), Math.floor(s[1])]], seen = new Set([Q[0].join()]); while (Q.length) { const [x, z] = Q.pop(), c = m.at(x, z); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = m.at(x + a, z + b), k = (x + a) + ',' + (z + b); if (walk(n) && Math.abs(n.h - c.h) <= .55 && !seen.has(k)) { seen.add(k); Q.push([x + a, z + b]); } } } return seen; }
const TALL = { slab: 1.7, stone: .7, tree: 2, crystal: .9, house: 3.5, windmill: 2, tower: 1.6, statue: 1.1, pillar: .9, bush: .9, rock: .9, spike: .6, bones: 4, barrel: .6, crate: .6, lamp: .5, rubble: .5, rack: .8, anvil: .8, well: 1.2, target: .7 };
// the camera looks down from the south, so a thing of height t hides what stands up to t * 1.4 behind it
const HIGH = { slab: 2.2, stone: 1.8, tree: 4.4, crystal: 2, house: 5.4, windmill: 7, tower: 6, statue: 3, pillar: 3.8, bush: 1.4, rock: .8, spike: 2.4, barrel: .8, crate: .8, lamp: 2.6, rack: 1.3, anvil: 1, well: 2.9, target: 2 };
const clear = (m, mine, x, z, hw, up = 0) => { const g = (m.at(x, z) || { h: 0 }).h; return [...m.props, ...mine].every(p => { const t = TALL[p.type]; if (!t) return true; const w = p.type === 'house' ? p.w / 2 + .3 : p.big ? 3 : t, b = p.type === 'house' ? p.d / 2 : 0, dx = Math.abs(p.x - x) - hw - w, dz = p.z - z, hi = (HIGH[p.type] || 1) * (p.big ? 1.6 : p.type === 'tree' ? p.s || 1 : 1) + ((m.at(p.x, p.z) || { h: g }).h - g) - up; return dx > 0 || dz < -1.2 - t * .5 || dz - b > Math.max(1, hi * 1.4); }); };
export function placeRelics(id, m) {
  const out = [], mine = [], busy = [m.boss, m.portal && { ...m.portal, g: 2.8 }, m.altar && { ...m.altar, g: 2.8 }, ...m.npcs, ...m.chests, ...m.landmarks, ...['west', 'east'].map(s => m.entry[s] && { x: m.entry[s][0], z: m.entry[s][1], g: 3 })].filter(Boolean);
  let R = reach(m); const ok = (x, z) => R.has(x + ',' + z), far = (x, z, g) => busy.every(b => Math.hypot(b.x - x, b.z - z) > (b.g || g)) && out.every(o => Math.hypot(o.px - x, o.pz - z) > 3.2);
  for (const q of relicsOf(id)) {
    const [hx, hz, up] = q.at, C = [], S = q.s || SIZE[q.k];
    if (q.k === 'wall' && up !== undefined) { const g = (m.at(hx, hz + .4) || { h: 0 }).h; out.push({ q, x: hx, y: g + up, z: hz + .03, w: S[0], h: S[1], px: hx, pz: hz + .75 }); continue; }
    if (q.k === 'wall') { // the face of a step in the land that looks toward the camera
      const n = Math.ceil(S[0]);
      for (let z = 2; z < m.D - 2; z++) for (let x = 1; x < m.W - n - 1; x++) {
        let lo = -99, hi = 99, good = true; const feet = [];
        for (let i = 0; i < n; i++) { const a = m.at(x + i, z), b = m.at(x + i, z - 1); if (a.t === 'w' || a.t === 'void' || a.deck || b.t === 'w' || b.t === 'void' || b.deck || b.t === 'i') { good = false; break; } lo = Math.max(lo, a.h); hi = Math.min(hi, b.h); if (ok(x + i, z)) feet.push(x + i + .5); }
        if (!good || hi - lo < 1.4 || !feet.length) continue; const cx = x + n / 2, mid = feet.sort((a, b) => Math.abs(a - cx) - Math.abs(b - cx))[0]; if (Math.abs(mid - cx) > 1.3) continue;
        C.push([Math.hypot(cx - hx, z - hz) - Math.min(2.6, hi - lo) * 2 + (clear(m, mine, cx, z + .6, S[0] / 2 - .6, .9) ? 0 : 60), { x: cx, y: lo, z: z + .045, hh: hi - lo, px: mid, pz: z + .6 }]); }
      C.sort((a, b) => a[0] - b[0]); const c = C.find(c => far(c[1].px, c[1].pz, 1.4)); if (c) { const o = c[1], f = Math.min(1, (o.hh - .3) / S[1]); out.push({ q, ...o, y: o.y + Math.max(.12, Math.min(.55, (o.hh - S[1] * f) * .5)), w: S[0] * f, h: S[1] * f }); } continue; }
    const fl = q.k === 'floor', n = q.k === 'stone' ? 1 : 3, dp = fl ? 3 : 1; // cells it covers
    for (let z = 2; z < m.D - dp - 2; z++) for (let x = 2; x < m.W - n - 2; x++) {
      const h = m.at(x, z).h; let good = true; for (let j = 0; j < dp && good; j++) for (let i = 0; i < n; i++) { const c = m.at(x + i, z + j); if (!ok(x + i, z + j) || c.h !== h || c.stair || c.deck || c.crop || c.board || (!fl && (c.path || c.keep))) { good = false; break; } } if (!good) continue;
      const cx = x + n / 2, cz = z + dp / 2; if (!fl && (!ok(Math.floor(cx), z + 1) || Math.abs(m.at(cx, z + 1).h - h) > .55)) continue; if (!far(cx, cz, fl ? 1.2 : 2.1 + (n - 1) * .4) || !clear(m, mine, cx, cz, (fl ? .8 : n / 2 - .4) - (q.ease || 0), fl ? 0 : .5)) continue;
      let road = 9; for (let a = -6; a <= 6; a++) for (let b = -2; b <= 5; b++) { const c = m.at(cx + a, cz + b); if (c && c.path) road = Math.min(road, Math.hypot(a, b)); }
      C.push([Math.hypot(cx - hx, cz - hz) + Math.max(0, road - 2.5) * .8, { x: cx, y: h, z: cz, cells: fl ? [] : [...Array(n).keys()].map(i => [x + i, z]) }]); }
    C.sort((a, b) => a[0] - b[0]);
    for (const [, c] of C.filter(([, c]) => fl || out.every(o => o.q.k !== 'floor' || Math.abs(o.x - c.x) > 3.4 || c.z - o.z > 4.6 || c.z < o.z - 2)).slice(0, 40)) { // a stone may never close a way
      if (c.cells.length) { c.cells.forEach(([a, b]) => { m.at(a, b).blk = true; }); const R2 = reach(m); if (R2.size !== R.size - c.cells.length) { c.cells.forEach(([a, b]) => { m.at(a, b).blk = false; }); continue; } R = R2; }
      if (!fl) mine.push({ type: q.k, x: c.x, z: c.z }); out.push({ q, ...c, w: S[0], h: S[1], px: c.x, pz: c.z + (fl ? 0 : .95) }); break; }
  }
  m.relics = out; m.bare = new Set(); for (const o of out) if (o.q.k === 'floor') for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) m.bare.add(Math.floor(o.x + a) + ',' + Math.floor(o.z + b)); return out;
}

// ---------- building ----------
const TINT = { village: '#cfc6b4', forest: '#a9b494', bridge: '#c0b8a4', western: '#e0b088', cliff: '#c8c4bc', snow: '#c6d2e0', ruins: '#d4ccb4', magic: '#9c94bc', dragon: '#a88478', abyss: '#8a7ca4', hollow: '#b4aaa0', plains: '#e2c094', arena: '#dcd0b8' };
// the stones themselves go into the map's own stone batch, so they share its texture, shadow and contact shading
export function relicBodies(id, m, add) {
  for (const o of m.relics || []) {
    const r = seeded(o.q.id.charCodeAt(0) * 37 + o.q.id.length * 11 + o.q.id.charCodeAt(3)), at = (w, h, d, x, y, z, rz = 0, ry = 0) => add(w, h, d, TINT[id], new THREE.Matrix4().compose(new THREE.Vector3(o.x + x, o.y + y, o.z + z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (o.q.k === 'slab') { for (let i = 0; i < 6; i++) { const h = 1.8 + (i === 0 || i === 5 ? 0 : r() * .34); at(.5, h, .4, -1.25 + i * .5, h / 2, 0); } at(3.2, .16, .62, 0, .08, 0); for (let i = 0; i < 3; i++) at(.3 + r() * .22, .2, .26, (i - 1) * 1.1 + r() * .4 - .2, .1, .46, 0, r() * 2); }
    if (o.q.k === 'stone') { const a = o.lean = (r() - .5) * .1; at(.96, 1.56, .3, -Math.sin(a) * .78, .78, 0, a); at(.66, .18, .26, -Math.sin(a) * 1.62, 1.62, 0, a); at(1.15, .16, .56, 0, .06, 0); } }
}
// all the pictures of a map share one sheet and one draw
export function relicArt(id, m) {
  const L = m.relics || []; if (!L.length) return null; const art = L.map(o => paint(o.q.id)), W = Math.max(...art.map(a => a.w)) + 4, H = art.reduce((a, b) => a + b.h + 4, 0), mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, A = mk(), E = mk(), ax = A.getContext('2d'), ex = E.getContext('2d'); ex.fillStyle = '#000'; ex.fillRect(0, 0, W, H);
  const pos = [], nor = [], uv = []; let top = 0;
  L.forEach((o, i) => {
    const a = art[i], floor = o.q.k === 'floor', x = 2, y = top + 2, hw = o.w / 2; top += a.h + 4; ax.drawImage(toCanvas(a), x, y); ex.drawImage(toCanvas(a, a.gold), x, y); let P;
    if (floor) P = [[-hw, hw], [hw, hw], [hw, -hw], [-hw, -hw]].map(([u, v]) => [o.x + u, o.y + .025, o.z + v]);
    else { const z = o.z + (o.q.k === 'slab' ? .215 : o.q.k === 'stone' ? .165 : 0), b = o.q.k === 'wall' ? 0 : .18, s = Math.sin(o.lean || 0), c = Math.cos(o.lean || 0); P = [[-hw, b], [hw, b], [hw, b + o.h], [-hw, b + o.h]].map(([u, v]) => [o.x + u * c - v * s, o.y + v * c + u * s, z]); }
    const u0 = x / W, u1 = (x + a.w) / W, v1 = 1 - y / H, v0 = 1 - (y + a.h) / H, U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(...P[j]); nor.push(...(floor ? [0, 1, 0] : [0, 0, 1])); uv.push(...U[j]); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mat = new THREE.MeshLambertMaterial({ map: canvasTex(A), emissiveMap: canvasTex(E), emissive: '#ffffff', emissiveIntensity: .1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.renderOrder = 1; return mesh;
}
