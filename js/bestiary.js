// BESTIARY — data only. 10 stages × 5 creatures + 10 awakened bosses, the rules that decide who appears, and a validator.
// Looks live in art_*.js (one rig per id), behaviour in monai.js / bossnew.js, arenas in arenas.js. Everything is keyed by the same id.
import { MONSTERS, BOSSES, MATERIALS, TITLES, ACHIEVEMENTS, REGIONS, QUESTS, gateOpen } from './data.js';
import { RIGS } from './monsters.js';

export const GRADES = {
  NORMAL:    { ko: '일반', color: '#c8d0c8', hp: 1, dmg: 1, xp: 1, stone: 0, entry: '' },
  UNCOMMON:  { ko: '고급', color: '#7fe08a', hp: 1.12, dmg: 1.03, xp: 1.25, stone: 0, entry: '바닥에 문양이 번진다' },
  RARE:      { ko: '희귀', color: '#6ab8ff', hp: 1.28, dmg: 1.06, xp: 1.6, stone: .5, entry: '푸른 빛기둥과 함께 나타난다' },
  ELITE:     { ko: '정예', color: '#ffb04a', hp: 1.9, dmg: 1.12, xp: 2.3, stone: 1, entry: '땅을 울리며 걸어 나온다' },
  LEGENDARY: { ko: '전설', color: '#ffe070', hp: 1.85, dmg: 1.12, xp: 2.6, stone: 1, entry: '금빛 고리가 하늘에서 내려온다' },
  MYTHIC:    { ko: '신화', color: '#ff8ae0', hp: 2.3, dmg: 1.18, xp: 3.2, stone: 2, entry: '별자리가 펼쳐진 뒤 모습을 드러낸다' },
};
export const PERSONALITY = {
  timid: '겁이 많음 — 거리를 벌리고, 몰리면 숨는다', curious: '호기심 — 다가와 살피다가 장난처럼 공격한다', defensive: '방어적 — 막고 버틴 뒤 크게 반격한다',
  aggressive: '호전적 — 쉬지 않고 거리를 좁힌다', magical: '마법적 — 사라지고 나타나며 술법을 쓴다', elite: '노련함 — 두 가지 행동을 이어서 쓴다',
};
// region = where the stage lives in the world
export const STAGES10 = [
  { n: 1, region: 'forest', name: 'FOREST TRAINING GROUND', ko: '숲의 훈련장', boss: 'ancienttreant', relic: 'relic_seed', base: [34, 8, 20, 9] },
  { n: 2, region: 'hollow', name: 'OLD WOODEN VILLAGE', ko: '버려진 나무 마을', boss: 'abandonedmayor', relic: 'relic_button', base: [44, 10, 27, 12] },
  { n: 3, region: 'cliff', name: 'MOUNTAIN CLIFF', ko: '바람의 절벽', boss: 'peaktitan', relic: 'relic_quartz', base: [62, 14, 42, 17] },
  { n: 4, region: 'snow', name: 'SNOWY FOREST', ko: '설원의 숲', boss: 'frostemperor', relic: 'relic_frost', base: [72, 16, 50, 20] },
  { n: 5, region: 'ruins', name: 'ANCIENT RUINS', ko: '고대 유적', boss: 'eternalsentinel', relic: 'relic_rune', base: [96, 20, 62, 25] },
  { n: 6, region: 'plains', name: 'SUNSET PLAINS', ko: '석양의 평원', boss: 'solarcolossus', relic: 'relic_amber', base: [54, 12, 35, 15] },
  { n: 7, region: 'magic', name: 'MAGICAL FOREST', ko: '마법의 숲', boss: 'crystalqueen', relic: 'relic_prism', base: [108, 22, 72, 28] },
  { n: 8, region: 'dragon', name: 'DRAGON VALLEY', ko: '용의 협곡', boss: 'vorath', relic: 'relic_scale', base: [138, 25, 92, 34] },
  { n: 9, region: 'abyss', name: 'DARK ABYSS', ko: '어둠의 심연', boss: 'abyssalking', relic: 'relic_void', base: [165, 29, 115, 42] },
  { n: 10, region: 'arena', name: 'LEGENDARY ARENA', ko: '전설의 투기장', boss: 'eternalsovereign', relic: 'relic_star', base: [205, 33, 150, 55] },
];
export const stageOfRegion = id => STAGES10.find(s => s.region === id) || null;
export const UNLOCK_AT = [0, 1, 3, 6, 10];          // regional defeats needed before the 1st…5th creature joins the spawn table
export const BOSS_NEED = { kills: 8, species: 4 };  // defeats of this stage's creatures, and how many different ones, before its altar wakes

// [id, 이름, NAME, grade, personality, hp×, speed, fly, scale, weak label, voice [wave, Hz, wobble, noise Hz], moves, combos|null, drops, look, ecology, ability, how to beat]
// move = [base family, label, overrides]. The base families (ATK) live in battle.js.
const M = (stage, list) => list.map((r, i) => ({ stage, slot: i, id: r[0], ko: r[1], en: r[2], grade: r[3], ai: r[4], hpK: r[5], speed: r[6], fly: r[7], scale: r[8], weak: r[9], voice: r[10], moves: r[11], combos: r[12], drops: r[13], look: r[14], eco: r[15], ability: r[16], tip: r[17] }));
export const CREATURES = [
  ...M(1, [
    ['mossling', '모슬링', 'MOSSLING', 'NORMAL', 'curious', .8, 1.5, 0, 1, '씨앗 핵', ['sine', 520, 9, 900], [['hop', '이끼 몸통박치기', {}], ['proj1', '포자 뱉기', { color: '#b8f070', speed: 8 }], ['heal', '햇빛 쬐기', { amt: .12 }]], null, [['herb', .7]],
      '이끼 덩이 몸에 짧은 뿌리 다리, 머리 위에 떡잎 한 쌍이 흔들린다.', '비 온 뒤 썩은 그루터기에서 깨어나 무리로 돌아다닌다. 처음 보는 것은 일단 만져 본다.', '햇빛을 쬐면 조금씩 회복한다.', '햇빛을 쬐는 동안 가슴의 씨앗 핵이 훤히 드러난다.'],
    ['thornrabbit', '가시토끼', 'THORN RABBIT', 'NORMAL', 'timid', .75, 3.2, 0, 1, '머리', ['triangle', 780, 14, 2400], [['proj3', '등가시 털기', { color: '#e8b0c0', speed: 13 }], ['hop', '바늘 뒷발차기', { speed: 13, arc: 2.2 }], ['burrow', '굴 파고 도망', { hit: .9 }]], null, [['thorn', .7], ['herb', .3]],
      '등에 장미 가시가 줄지어 난 작은 토끼. 귀끝이 잎처럼 갈라져 있다.', '덤불 밑 굴에서 산다. 위협을 느끼면 등을 돌려 가시를 세운다.', '땅굴로 숨었다가 발밑에서 튀어나온다.', '귀가 쫑긋 서면 굴을 판다. 땅이 들썩이는 곳에서 비켜서라.'],
    ['barkguardian', '나무껍질 수문장', 'BARK GUARDIAN', 'UNCOMMON', 'defensive', 1.25, 1.1, 0, 1, '외눈', ['square', 130, 4, 500], [['slam', '그루터기 찍기', { speed: 8 }], ['guard', '껍질 방패 세우기', { dur: 1.9, counter: 1 }], ['mark', '뿌리 찌르기', { delay: .9 }]], null, [['herb', .6], ['wolf_fang', .4], ['forge_stone', .2]],
      '어깨가 각진 통나무 몸통. 한쪽 팔이 통째로 나무껍질 방패다.', '오래된 나무에 깃들어 숲의 문을 지킨다. 물러선 적에게는 관심이 없다.', '방패를 세우고 버틴 뒤 곧바로 반격한다.', '방패를 두 번 맞히면 부서진다. 방패를 내린 직후 외눈을 노려라.'],
    ['bluewisplet', '푸른 위습렛', 'BLUE WISPLET', 'UNCOMMON', 'magical', .72, 2.2, 1, 1, '푸른 심지', ['sine', 1180, 6, 5200], [['proj1', '푸른 불티', { color: '#7ac8ff', speed: 10 }], ['blink', '깜빡 이동', { color: '#7ac8ff' }], ['decoy', '도깨비불 분신', { color: '#7ac8ff' }]], null, [['herb', .4], ['spirit_dust', .15]],
      '심지가 보이는 물방울 모양 푸른 불꽃. 작은 잎 두 장을 손처럼 쓴다.', '길 잃은 이를 훈련장으로 데려온다고 한다. 잡으려 하면 사라진다.', '분신 사이에 숨는다.', '진짜만 바닥에 그림자가 있다.'],
    ['foreststalker', '숲의 추적자', 'FOREST STALKER', 'ELITE', 'elite', 1, 3.0, 0, 1, '뼈 가면', ['sawtooth', 190, 11, 1300], [['lunge', '덤불 습격', { speed: 17 }], ['area', '낫발톱 베기', { range: 5 }], ['vanish', '그늘에 녹아들기', { color: '#3a5a2a' }]], [[0, 1], [2, 0]], [['wolf_fang', .8], ['herb', .5]],
      '사슴 두개골 가면을 쓴 긴 팔다리의 사냥꾼. 등에 덩굴 망토를 두르고 있다.', '훈련장의 모든 발소리를 기억한다. 홀로 다니며 한 번 정한 사냥감을 놓지 않는다.', '그늘에 녹아든 뒤 다른 자리에서 덮친다.', '습격 뒤에는 숨을 고른다. 그때 가면이 정면을 본다.'],
  ]),
  ...M(2, [
    ['hollowscarecrow', '텅 빈 허수아비', 'HOLLOW SCARECROW', 'NORMAL', 'defensive', 1, 1.3, 0, 1, '속 빈 가슴의 불씨', ['square', 160, 3, 700], [['area', '건초 휘두르기', { range: 5.5 }], ['proj3', '까마귀 날리기', { color: '#8a6ab0', speed: 12 }], ['guard', '죽은 척', { dur: 1.7, counter: 0 }]], null, [['thorn', .4], ['iron_scrap', .4]],
      '기둥에 묶인 채 걸어 다니는 허수아비. 찢어진 가슴 안에서 불씨가 깜빡인다.', '주인이 떠난 밭을 아직도 지킨다. 움직이지 않으면 허수아비로 착각한다.', '죽은 척하며 칼을 흘려보낸다.', '고개가 축 늘어졌을 때는 던지지 말고 기다려라.'],
    ['lanternghost', '등불 유령', 'LANTERN GHOST', 'NORMAL', 'curious', .85, 1.9, 1, 1, '등불', ['sine', 640, 5, 3200], [['proj1', '등불 던지기', { color: '#ffc060', speed: 9, big: 1 }], ['beam', '길게 비추기', {}], ['blink', '불 끄고 이동', { color: '#ffc060' }]], null, [['fire_ember', .5], ['spirit_dust', .15]],
      '천을 뒤집어쓴 유령이 자기보다 큰 등불을 안고 있다.', '밤마다 마을 순찰로를 돈다. 낯선 얼굴은 꼭 비춰 본다.', '등불을 끄면 잠시 보이지 않는다.', '약점은 몸이 아니라 손에 든 등불이다.'],
    ['marionette', '나무 꼭두각시', 'WOODEN MARIONETTE', 'UNCOMMON', 'aggressive', .95, 2.3, 0, 1, '태엽 심장', ['triangle', 420, 18, 1800], [['lunge', '삐걱 돌진', { speed: 14 }], ['area', '팽이 회전', { range: 4.5 }], ['wave', '실 채찍', { speed: 12, color: '#e0d0ff' }]], null, [['iron_scrap', .6]],
      '관절마다 실이 묶인 광대 인형. 실은 하늘로 이어지다 사라진다.', '축제가 끝난 무대에서 아직 공연 중이다. 박수가 멈추면 화를 낸다.', '관절을 반대로 꺾어 예측하기 어려운 순서로 움직인다.', '회전이 끝나면 실이 엉켜 가슴이 열린다.'],
    ['rustywatcher', '녹슨 감시자', 'RUSTY WATCHER', 'RARE', 'defensive', 1.15, 1.0, 0, 1, '감시 렌즈', ['square', 240, 7, 2600], [['beam', '탐조등', {}], ['trap', '톱니 지뢰', { color: '#ff9a4a' }], ['shot', '나사못 발사', { color: '#e0b080', n: 3 }]], null, [['iron_scrap', .8], ['forge_stone', .3]],
      '망루 종이 통째로 걸어 다니는 모습. 커다란 렌즈 하나가 계속 초점을 맞춘다.', '마을이 버려진 날에도 근무를 멈추지 않았다. 움직이는 것은 모두 기록한다.', '지나갈 자리에 톱니 지뢰를 깐다.', '탐조등을 쏘고 나면 렌즈를 식히느라 멈춘다.'],
    ['villagephantom', '마을의 환영', 'VILLAGE PHANTOM', 'ELITE', 'elite', .95, 2.4, 1, 1, '본모습 가면', ['sine', 300, 13, 1500], [['decoy', '가면 무도회', { color: '#c0b0ff' }], ['proj3', '원망의 편지', { color: '#d8d0ff', speed: 11 }], ['swoop', '문틈 통과', { speed: 16 }]], [[0, 1], [0, 2]], [['spirit_dust', .5], ['iron_scrap', .4]],
      '여러 주민의 얼굴이 가면으로 떠 있는 긴 옷자락. 진짜 얼굴은 하나뿐이다.', '떠나지 못한 마을 사람들의 기억이 모인 것. 혼자 광장에 선다.', '가면 분신을 세우고 곧바로 이어서 공격한다.', '웃지 않는 가면이 본모습이다. 그림자로도 알 수 있다.'],
  ]),
  ...M(3, [
    ['rockling', '돌멩이 로클링', 'ROCKLING', 'NORMAL', 'curious', .9, 1.8, 0, 1, '석영 정수리', ['triangle', 260, 20, 900], [['roll', '데굴데굴', { speed: 13 }], ['proj1', '자갈 퉤', { color: '#d8c8b0', speed: 12 }], ['hop', '폴짝 깔아뭉개기', { arc: 3.6 }]], null, [['ram_horn', .3], ['river_pearl', .3]],
      '둥근 바위에 짧은 팔다리. 정수리에 석영이 왕관처럼 자란다.', '절벽에서 떨어진 돌이 바람 소리를 듣고 깨어난다. 구르는 걸 좋아한다.', '몸을 말고 굴러온다.', '구른 뒤 어지러워할 때 정수리를 노려라.'],
    ['cliffhawk', '절벽 매', 'CLIFF HAWK', 'NORMAL', 'aggressive', .85, 3, 1, 1, '머리', ['sawtooth', 1500, 8, 4200], [['swoop', '수직 낙하', { speed: 18 }], ['feathers', '칼깃 흩뿌리기', {}], ['push', '상승 기류', {}]], null, [['wind_feather', .7]],
      '칼날 같은 긴 날개와 두건 모양 볏을 가진 매.', '가장 높은 바위 끝에 둥지를 튼다. 바람보다 먼저 그림자가 닿는다.', '급강하로 거리를 단번에 좁힌다.', '급강하가 끝나면 머리가 손 닿는 높이에 온다.'],
    ['stoneback', '스톤백', 'STONEBACK', 'UNCOMMON', 'defensive', 1.4, 1.0, 0, 1, '머리', ['sawtooth', 105, 5, 400], [['charge', '산등 밀치기', { speed: 12 }], ['guard', '등껍질 웅크리기', { dur: 2.1, counter: 1 }], ['wave', '발 구르기', { speed: 10 }]], null, [['ram_horn', .5], ['forge_stone', .25]],
      '등에 작은 산을 얹은 거북 같은 짐승. 등에서 소나무가 자란다.', '백 년에 한 번 자리를 옮긴다. 등산객은 그 위에서 쉬어 가기도 한다.', '등껍질 속에 숨어 모든 칼을 튕겨 낸다.', '숨었다가 머리를 내미는 순간이 기회다.'],
    ['windwisp', '바람 위습', 'WIND WISP', 'RARE', 'magical', .85, 2.0, 1, 1, '바람 눈', ['sine', 880, 22, 3600], [['proj3', '칼바람 조각', { color: '#cfefff', speed: 13 }], ['push', '역풍', {}], ['blink', '바람 타기', { color: '#cfefff' }]], null, [['wind_feather', .8]],
      '나선으로 감긴 바람 안에 눈 하나가 떠 있다. 나뭇잎이 함께 돈다.', '절벽 틈에서 태어나 노래하듯 운다. 조용한 날에는 보이지 않는다.', '바람의 방향을 바꿔 칼을 흔든다.', '이동한 직후에는 소용돌이가 느려져 눈이 멈춘다.'],
    ['mountaingolem', '산악 골렘', 'MOUNTAIN GOLEM', 'ELITE', 'elite', 1.1, 1.1, 0, 1, '광맥 심장', ['square', 78, 3, 300], [['slam', '절벽 내려치기', { speed: 11 }], ['sky', '바위 던지기', { n: 3 }], ['guard', '암반 자세', { dur: 1.6, counter: 1 }]], [[0, 1], [2, 0]], [['ram_horn', .6], ['forge_stone', .5]],
      '왼팔이 오른팔보다 두 배 큰 바위 거인. 갈라진 가슴 사이로 광맥이 빛난다.', '산의 뼈가 일어선 것. 혼자 길목을 막고 선다.', '내려친 뒤 튀어 오른 바위를 다시 던진다.', '큰 팔을 들어 올리면 광맥 심장이 드러난다.'],
  ]),
  ...M(4, [
    ['snowfox', '눈여우', 'SNOW FOX', 'NORMAL', 'timid', .85, 3.4, 0, 1, '머리', ['triangle', 900, 10, 3000], [['lunge', '미끄러져 물기', { speed: 18 }], ['proj3', '꼬리 눈보라', { color: '#e8f6ff', speed: 11 }], ['decoy', '눈 그림자', { color: '#d8f0ff' }]], null, [['snow_pelt', .7]],
      '꼬리가 몸통보다 큰 은빛 여우. 귀끝과 발끝이 푸르다.', '발자국을 남기지 않는다. 눈밭에 그림자만 먼저 지나간다.', '눈으로 만든 자기 모습을 세워 둔다.', '꼬리를 세우면 눈보라, 몸을 낮추면 물기다.'],
    ['frostcub', '서리 새끼곰', 'FROST CUB', 'NORMAL', 'curious', 1, 1.6, 0, 1, '얼음 배꼽', ['sawtooth', 230, 6, 800], [['hop', '엉덩방아', { arc: 2.6 }], ['proj1', '눈덩이 굴리기', { color: '#e8f6ff', speed: 9, big: 1 }], ['roar', '꼬마 포효', { dur: 1.1 }]], null, [['snow_pelt', .5], ['frost_crystal', .4]],
      '동그란 배에 얼음 조각이 박힌 새끼 곰. 목에 고드름 목도리를 둘렀다.', '어미를 찾아 사람 발자국을 따라온다. 혼자인 척하지만 늘 둘 이상이다.', '큰 눈덩이를 굴린다.', '포효할 때 배를 내민다. 포효가 끝나는 순간을 노려라.'],
    ['icewraith', '얼음 망령', 'ICE WRAITH', 'UNCOMMON', 'magical', .9, 2.0, 1, 1, '서리 눈', ['sine', 360, 4, 4600], [['proj1', '서릿발 손길', { color: '#a8e8ff', speed: 12 }], ['trap', '얇은 얼음', { color: '#a8e8ff' }], ['vanish', '눈안개', { color: '#d8f4ff' }]], null, [['frost_crystal', .7]],
      '얼굴 없는 두건 안에 서리 낀 눈 두 개. 옷자락이 고드름으로 끝난다.', '호수에서 돌아오지 못한 이의 숨결이 얼어붙은 것.', '안개 속으로 사라진다.', '안개가 걷히면 바로 앞이 아니라 눈이 빛나는 곳을 보라.'],
    ['frozenent', '얼어붙은 엔트', 'FROZEN ENT', 'RARE', 'defensive', 1.35, .9, 0, 1, '붉은 열매', ['square', 95, 3, 600], [['wave', '눈사태 밀기', { speed: 10 }], ['mark', '고드름 뿌리', { delay: 1 }], ['sky', '가지 눈 털기', { n: 3 }]], null, [['frost_crystal', .6], ['herb', .5]],
      '눈을 잔뜩 인 전나무 거인. 가슴 가지에 붉은 겨울 열매가 달렸다.', '겨울이 끝나지 않아 잠들지 못한 나무. 열매가 떨어지면 봄이 온다고 믿는다.', '가지의 눈을 털어 머리 위로 떨어뜨린다.', '눈을 턴 다음에는 열매를 가릴 것이 없다.'],
    ['blizzardbeast', '눈보라 야수', 'BLIZZARD BEAST', 'ELITE', 'elite', 1.05, 2.4, 0, 1, '머리', ['sawtooth', 120, 9, 900], [['charge', '눈보라 돌진', { speed: 17 }], ['area', '얼음 엄니 휘두르기', { range: 6 }], ['stream', '혹한의 숨', { color: '#cfefff' }]], [[0, 1], [2, 0]], [['snow_pelt', .8], ['frost_crystal', .6]],
      '매머드 같은 덩치에 얼음 엄니 두 쌍. 등의 털이 눈보라처럼 휘날린다.', '폭설을 몰고 다니는 설원의 왕. 다른 짐승은 발소리만 듣고 자리를 뜬다.', '돌진 끝에 엄니를 휘둘러 이어 친다.', '돌진 뒤 휘두르기까지 피하면 긴 숨을 몰아쉰다.'],
  ]),
  ...M(5, [
    ['runebeetle', '룬 딱정벌레', 'RUNE BEETLE', 'NORMAL', 'defensive', .9, 1.7, 0, 1, '룬 핵', ['square', 520, 25, 3400], [['charge', '뿔 들이받기', { speed: 14 }], ['guard', '딱지 닫기', { dur: 1.5, counter: 0 }], ['trap', '룬 새기기', { color: '#6affd0' }]], null, [['ancient_shard', .6]],
      '등딱지에 룬이 새겨진 큰 딱정벌레. 딱지를 열면 빛이 샌다.', '글자를 먹고 산다. 비문이 지워진 벽 근처에 반드시 있다.', '바닥에 룬을 새겨 함정을 만든다.', '룬을 새길 때 딱지가 열린다.'],
    ['relicguardian', '유물 수호령', 'RELIC GUARDIAN', 'UNCOMMON', 'defensive', 1.1, 1.3, 1, 1, '깃든 혼', ['sine', 210, 4, 1200], [['proj3', '도자기 파편', { color: '#e8c890', speed: 13 }], ['guard', '부서진 조각 모으기', { dur: 1.7, counter: 0 }], ['beam', '깃든 혼의 시선', {}]], null, [['ancient_shard', .7]],
      '깨진 항아리 조각들이 혼 하나를 중심으로 떠서 사람 모양을 이룬다.', '도굴꾼이 유물을 만지면 깨어난다. 조각은 절대 잃어버리지 않는다.', '조각을 모아 몸을 감싼다.', '조각을 던진 뒤에는 혼을 가릴 것이 모자란다.'],
    ['forgottenknight', '잊힌 기사', 'FORGOTTEN KNIGHT', 'RARE', 'aggressive', 1.1, 1.9, 0, 1, '혼불 머리', ['sawtooth', 150, 5, 1600], [['lunge', '맹세의 찌르기', { speed: 16 }], ['area', '대검 휘두르기', { range: 5.5 }], ['guard', '검 세우기', { dur: 1.4, counter: 1 }]], null, [['iron_scrap', .6], ['ancient_shard', .5]],
      '투구 대신 푸른 혼불이 타는 기사. 부러진 대검을 양손으로 끈다.', '지킬 왕의 이름을 잊었지만 결투의 예절만은 기억한다.', '검을 세우고 기다리다 받아친다.', '대검을 크게 휘두른 뒤에는 자세를 고쳐 잡는 데 시간이 걸린다.'],
    ['crystalsentinel', '수정 파수꾼', 'CRYSTAL SENTINEL', 'RARE', 'magical', .95, 1.6, 1, 1, '굴절안', ['triangle', 1320, 3, 6000], [['beam', '굴절 광선', {}], ['proj3', '수정 화살', { color: '#b0f0ff', speed: 15 }], ['blink', '빛으로 이동', { color: '#b0f0ff' }]], null, [['ancient_shard', .7], ['forge_stone', .3]],
      '수정 기둥에 눈 하나가 박혀 있다. 그 둘레를 수정 조각 넷과 고리 둘이 돈다.', '유적이 세워진 날부터 같은 궤도를 돈다. 궤도를 막는 것은 빛으로 지운다.', '빛이 되어 위치를 바꾼다.', '수정 조각들이 눈 앞으로 모이면 광선이 온다.'],
    ['ancientoracle', '고대의 신관', 'ANCIENT ORACLE', 'ELITE', 'elite', 1, 1.5, 1, 1, '제3의 눈', ['sine', 170, 2, 2200], [['mark', '예언된 자리', { delay: .8 }], ['sky', '별의 계시', { n: 4, color: '#ffe8a0' }], ['heal', '운명 되감기', { amt: .1 }]], [[0, 1], [1, 0]], [['ancient_shard', .9], ['spirit_dust', .4]],
      '석판을 띄워 놓고 가부좌를 튼 신관. 지난날·오늘·앞날의 세 얼굴 가운데 이마의 세 번째 눈만 뜨고 있다.', '다음에 일어날 일을 석판에 적는다. 적힌 일은 아직 빗나간 적이 없다.', '피할 자리를 먼저 노린다.', '석판이 빛나면 멈추지 말고 움직여라. 예언은 멈춘 자를 맞힌다.'],
  ]),
  ...M(6, [
    ['amberjackal', '호박 자칼', 'AMBER JACKAL', 'NORMAL', 'aggressive', .85, 3.2, 0, 1, '목의 호박석', ['sawtooth', 410, 12, 1900], [['lunge', '석양 물기', { speed: 18 }], ['hop', '높이 덮치기', { arc: 3.4, speed: 12 }], ['roar', '무리 부르기', { dur: 1.1 }]], null, [['wolf_fang', .6], ['fire_ember', .4]],
      '목에 호박석 목걸이가 자란 늘씬한 자칼. 귀가 얼굴만큼 크다.', '해가 낮아지면 무리로 사냥한다. 한 마리가 보이면 셋은 더 있다.', '덮치기와 물기를 번갈아 쓴다.', '울음을 그치는 순간 목이 훤히 보인다.'],
    ['dunehopper', '모래 메뚜기쥐', 'DUNE HOPPER', 'NORMAL', 'timid', .75, 3.6, 0, 1, '큰 눈', ['triangle', 1050, 16, 2600], [['hop', '긴다리 차기', { arc: 4.4, speed: 13 }], ['burrow', '모래 잠수', { hit: 1 }], ['proj3', '모래 뿌리기', { color: '#f0cc80', speed: 12 }]], null, [['herb', .4], ['fire_ember', .4]],
      '다리가 몸의 세 배인 모래색 쥐. 얼굴의 절반이 눈이다.', '모래언덕 사이를 한 번에 열 걸음씩 뛴다. 겁이 많아 눈을 감지 못한다.', '모래 속으로 들어가 발밑에서 튀어 오른다.', '착지하면 놀란 눈을 크게 뜬다.'],
    ['sunsetstag', '석양 사슴', 'SUNSET STAG', 'UNCOMMON', 'defensive', 1.15, 2.0, 0, 1, '뿔 사이의 석양', ['triangle', 330, 4, 1500], [['charge', '노을 들이받기', { speed: 16 }], ['beam', '마지막 햇살', {}], ['sky', '빛 조각 내리기', { n: 3, color: '#ffb060' }]], null, [['ram_horn', .5], ['fire_ember', .5]],
      '활처럼 휜 뿔 사이에 작은 해가 떠 있는 사슴.', '하루가 끝나는 쪽으로 걷는다. 뿔의 해가 지면 잠든다.', '뿔의 해에서 빛을 쏜다.', '뿔이 아니라 뿔 사이의 해를 노려라.'],
    ['dustphantom', '먼지 환영', 'DUST PHANTOM', 'RARE', 'magical', .9, 2.2, 1, 1, '금화', ['sine', 250, 15, 1000], [['stream', '모래폭풍', { color: '#e8c088' }], ['vanish', '먼지로 흩어지기', { color: '#e8c088' }], ['decoy', '신기루', { color: '#f0d8a0' }]], null, [['iron_scrap', .5], ['forge_stone', .4]],
      '모래로 된 상인의 모습. 가슴에 금화 한 닢이 박혀 있다.', '길을 잃은 대상의 마지막 거래를 되풀이한다. 값은 언제나 금화 한 닢.', '먼지로 흩어져 다른 곳에 모인다.', '다시 모일 때 금화가 가장 먼저 나타난다.'],
    ['goldenscarab', '황금 스카라브', 'GOLDEN SCARAB', 'ELITE', 'elite', 1.1, 1.6, 0, 1, '태양 구슬', ['square', 300, 10, 2800], [['roll', '태양 굴리기', { speed: 15 }], ['sky', '흑점 낙하', { n: 4, color: '#ffc040' }], ['guard', '황금 날개 덮기', { dur: 1.6, counter: 1 }]], [[0, 1], [2, 0]], [['fire_ember', .8], ['forge_stone', .6]],
      '보석 박힌 금빛 딱지, 앞다리로 자기 몸만 한 태양 구슬을 굴린다.', '매일 저녁 해를 지평선 너머로 밀어 넣는다고 전해진다. 늘 혼자다.', '구슬을 굴린 뒤 흑점을 떨어뜨린다.', '약점은 몸이 아니라 구슬이다. 굴리기 직전에 멈춘 구슬을 맞혀라.'],
  ]),
  ...M(7, [
    ['arcanemushroom', '비전 버섯', 'ARCANE MUSHROOM', 'NORMAL', 'curious', 1, 1.2, 0, 1, '포자 등불', ['sine', 470, 11, 1100], [['proj3', '빛 포자', { color: '#b0a0ff', speed: 8 }], ['trap', '포자 장판', { color: '#c8a0ff' }], ['heal', '균사 뻗기', { amt: .1 }]], null, [['spirit_dust', .6], ['herb', .5]],
      '별무늬 갓 아래 작은 등불을 들고 걷는 버섯. 갓 밑에서 포자가 떨어진다.', '숲의 길을 외우고 다니는 등불지기. 길을 잃은 자를 따라다닌다.', '포자 장판으로 길을 막는다.', '등불을 높이 들 때가 공격 신호이자 기회다.'],
    ['prismbutterfly', '프리즘 나비', 'PRISM BUTTERFLY', 'UNCOMMON', 'timid', .8, 2.8, 1, 1, '프리즘 핵', ['sine', 1560, 19, 5600], [['proj3', '일곱 빛 화살', { color: '#ffb0f0', speed: 14 }], ['beam', '굴절', {}], ['decoy', '빛의 날갯짓', { color: '#b0f0ff' }]], null, [['spirit_dust', .7], ['moth_silk', .1]],
      '스테인드글라스 같은 네 날개. 몸통은 속이 비치는 삼각 프리즘이다.', '빛이 꺾이는 곳에만 내려앉는다. 날개 무늬가 같은 개체는 없다.', '빛으로 자기 모습을 여러 개 만든다.', '날개를 접으면 핵만 남는다.'],
    ['dreamsprite', '꿈의 정령', 'DREAM SPRITE', 'RARE', 'magical', .85, 2.2, 1, 1, '낚은 별', ['triangle', 1240, 7, 4800], [['sky', '별 낚기', { n: 3, color: '#ffe8a0' }], ['push', '하품 바람', {}], ['blink', '꿈 건너뛰기', { color: '#ffd8f8' }]], null, [['spirit_dust', .8]],
      '초승달에 걸터앉아 낚싯대를 든 아이. 낚싯줄 끝에 별이 달려 있다.', '잠든 이의 꿈에서 별을 낚는다. 악몽은 다시 놓아준다.', '별을 낚아 머리 위로 떨어뜨린다.', '낚싯줄 끝의 별이 약점이다. 별은 던지기 전에 잠깐 멈춘다.'],
    ['enchanteddeer', '마법에 걸린 사슴', 'ENCHANTED DEER', 'RARE', 'defensive', 1.15, 2.2, 0, 1, '뿔의 꽃', ['triangle', 560, 3, 2000], [['charge', '꽃길 돌진', { speed: 17 }], ['mark', '꽃덩굴', { delay: .9, color: '#ff9ad0' }], ['heal', '꽃 피우기', { amt: .1 }]], null, [['spirit_dust', .6], ['herb', .7]],
      '뿔이 꽃나무로 자란 푸른 사슴. 발자국마다 꽃이 핀다.', '숲의 심장이 보낸 전령. 꽃이 지면 다시 사슴으로 돌아간다고 한다.', '꽃을 피워 회복한다.', '꽃이 활짝 피는 동안에는 움직이지 못한다.'],
    ['managolem', '마나 골렘', 'MANA GOLEM', 'ELITE', 'elite', 1.1, 1.2, 1, 1, '마나 핵', ['square', 110, 6, 1400], [['beam', '마나 방출', {}], ['slam', '떠 있는 주먹', { speed: 12 }], ['roar', '역장', { dur: 1.3 }]], [[2, 1], [1, 0]], [['spirit_dust', .8], ['forge_stone', .6]],
      '몸이 이어져 있지 않은 부유석 거인. 룬 조각이 핵을 중심으로 떠 있다.', '누군가 만들다 만 마법 병기. 빈자리를 숲의 마나가 채웠다.', '역장을 친 뒤 주먹만 날려 보낸다.', '주먹이 돌아올 때까지 핵을 지킬 것이 없다.'],
  ]),
  ...M(8, [
    ['emberdrake', '잿불 드레이크', 'EMBER DRAKE', 'NORMAL', 'aggressive', .95, 2.2, 0, 1, '갈비 화로', ['sawtooth', 180, 8, 1000], [['stream', '잿불 뿜기', { color: '#ff8a3a' }], ['lunge', '숯덩이 박치기', { speed: 15 }], ['trap', '불씨 흘리기', { color: '#ff7a30' }]], null, [['fire_ember', .8], ['dragon_scale', .3]],
      '날개 없는 땅딸막한 용. 갈비뼈 사이로 속의 화로가 보인다.', '식은 용암 위에서 무리로 잔다. 화로가 꺼지면 서로 불을 나눠 준다.', '바닥에 불씨를 흘린다.', '불을 뿜기 직전 화로가 가장 밝다. 그때 맞히면 불이 꺼진다.'],
    ['skywyvern', '하늘 와이번', 'SKY WYVERN', 'UNCOMMON', 'aggressive', .95, 3.2, 1, 1, '머리', ['sawtooth', 620, 10, 3000], [['swoop', '낙뢰 강하', { speed: 19 }], ['push', '날개 폭풍', {}], ['proj3', '독침 꼬리', { color: '#b0ff8a', speed: 15 }]], null, [['dragon_scale', .5], ['wind_feather', .5]],
      '앞다리 대신 거대한 막날개. 창촉 같은 꼬리를 앞으로 겨눈다.', '상승 기류의 주인. 협곡에 떨어진 것은 모두 자기 것으로 여긴다.', '돌풍으로 밀어낸 뒤 내리꽂는다.', '강하가 끝나면 날개를 접고 머리를 낮춘다.'],
    ['crystaldragonling', '수정 새끼용', 'CRYSTAL DRAGONLING', 'RARE', 'curious', .95, 2.0, 0, 1, '가슴 수정', ['triangle', 980, 6, 5000], [['proj3', '수정 재채기', { color: '#a0f0ff', speed: 13 }], ['hop', '서툰 활공', { arc: 4, speed: 11 }], ['roar', '반짝 포효', { dur: 1.2 }]], null, [['dragon_scale', .5], ['forge_stone', .5]],
      '몸 곳곳이 수정으로 자라는 중인 새끼용. 머리가 유난히 크다.', '보석을 먹고 자란다. 반짝이는 칼을 보면 다가온다.', '빛을 반사해 칼을 튕겨 낸다.', '재채기를 참을 때 가슴 수정이 부푼다.'],
    ['thunderdrake', '천둥 드레이크', 'THUNDER DRAKE', 'RARE', 'magical', 1.05, 2.6, 1, 1, '머리', ['square', 350, 28, 3800], [['beam', '방전', {}], ['mark', '낙뢰 지점', { delay: .8, color: '#fff08a' }], ['blink', '번개 이동', { color: '#fff08a' }]], null, [['dragon_scale', .6], ['fire_ember', .5]],
      '지그재그로 꺾인 날개와 피뢰침 같은 뿔. 비늘 사이로 전기가 흐른다.', '폭풍 구름 속에서 알을 깬다. 멈춰 있는 것을 참지 못한다.', '번개와 함께 자리를 바꾼다.', '이동한 직후 비늘의 전기가 꺼진다.'],
    ['elderdragonguard', '고룡 근위병', 'ELDER DRAGON GUARD', 'ELITE', 'elite', 1.15, 1.5, 0, 1, '노장의 머리', ['sawtooth', 100, 4, 1200], [['lunge', '언월도 찌르기', { speed: 16 }], ['guard', '비늘 방패 전진', { dur: 1.7, counter: 1 }], ['slam', '용의 발구르기', { speed: 13 }]], [[1, 0], [2, 0]], [['dragon_scale', .9], ['forge_stone', .7]],
      '두 발로 선 늙은 용인. 떨어진 비늘로 만든 방패와 언월도를 들었다.', '보라스의 잠을 지켜 온 마지막 근위대. 물러나라는 명령을 받은 적이 없다.', '방패로 밀고 들어와 곧바로 찌른다.', '방패를 세 번 맞히면 부서진다.'],
  ]),
  ...M(9, [
    ['voidling', '보이들링', 'VOIDLING', 'NORMAL', 'curious', .85, 2.4, 0, 1, '벌어진 입', ['sine', 140, 24, 700], [['hop', '삼키기', { arc: 2.4, speed: 12 }], ['proj1', '어둠 뱉기', { color: '#b06aff', speed: 11 }], ['blink', '틈새로 빠지기', { color: '#8a3aff' }]], null, [['abyss_core', .5]],
      '몸의 대부분이 입인 작은 어둠 덩어리. 입안에 별이 보인다.', '빈 곳에서 생겨나 무엇이든 삼켜 본다. 떼로 몰려다닌다.', '틈새로 빠져 자리를 옮긴다.', '입을 다물면 단단하다. 벌리는 순간에 던져라.'],
    ['shadowhound', '그림자 사냥개', 'SHADOW HOUND', 'UNCOMMON', 'aggressive', 1, 3.5, 0, 1, '갈비 속 심장', ['sawtooth', 160, 14, 1100], [['lunge', '그림자 물기', { speed: 20 }], ['vanish', '그림자 잠행', { color: '#5a2a8a' }], ['area', '송곳니 연타', { range: 4.5 }]], null, [['abyss_core', .6]],
      '몸이 연기처럼 흩어지는 사냥개. 드러난 갈비 안에서 심장이 뛴다.', '주인의 그림자에서 나온다. 발자국 소리는 언제나 한 박자 늦다.', '그림자로 잠행한 뒤 문다.', '달리는 중에는 갈비가 벌어져 심장이 보인다.'],
    ['abyssaleye', '심연안', 'ABYSSAL EYE', 'RARE', 'magical', 1, 1.6, 1, 1, '십자 동공', ['sine', 90, 3, 2400], [['beam', '응시', {}], ['mark', '시선이 닿은 자리', { delay: .8, color: '#ff4a8a' }], ['guard', '눈꺼풀 닫기', { dur: 1.5, counter: 0 }]], null, [['abyss_core', .7], ['abyss_eye', .05]],
      '작은 눈들이 테두리를 두른 거대한 안구. 동공이 십자로 갈라진다.', '본 것을 잊지 않는다. 그 기억은 심연의 왕에게 전해진다.', '눈꺼풀을 닫아 모든 공격을 막는다.', '응시를 시작하면 깜빡이지 못한다.'],
    ['darkreaper', '어둠의 수확자', 'DARK REAPER', 'RARE', 'aggressive', 1.05, 2.2, 1, 1, '갈비 속 영혼불', ['triangle', 120, 5, 1800], [['area', '낫 휘두르기', { range: 6.5 }], ['wave', '수확의 초승달', { speed: 14, color: '#c08aff' }], ['vanish', '어둠 건너기', { color: '#3a1a5a' }]], null, [['abyss_core', .7], ['spirit_dust', .5]],
      '제 키보다 큰 초승달 낫을 든 해골. 텅 빈 갈비 안에 영혼불이 탄다.', '꺼져 가는 등불을 찾아온다. 아직 때가 아니면 조용히 돌아간다.', '초승달 모양 참격을 땅 위로 날린다.', '낫을 휘두른 뒤 무게에 끌려 가슴이 열린다.'],
    ['voidcolossus', '공허의 거상', 'VOID COLOSSUS', 'ELITE', 'elite', 1.1, 1.1, 0, 1, '블랙홀 핵', ['square', 62, 2, 500], [['pull', '중력 붕괴', {}], ['slam', '공허 강타', { speed: 13 }], ['sky', '파편 낙하', { n: 4, color: '#b06aff' }]], [[0, 1], [1, 2]], [['abyss_core', .9], ['forge_stone', .7]],
      '부서진 기둥과 바위가 블랙홀 하나에 붙들려 거인이 되었다.', '무너진 세계의 조각을 모은다. 완성되면 문이 된다고 한다.', '끌어당긴 뒤 곧바로 내려친다.', '끌어당기는 동안에는 핵을 가린 파편이 벌어진다.'],
  ]),
  ...M(10, [
    ['celestialguardian', '천상의 수호자', 'CELESTIAL GUARDIAN', 'RARE', 'defensive', 1.15, 1.8, 1, 1, '눈의 수레바퀴', ['sine', 520, 2, 4000], [['beam', '심판의 시선', {}], ['guard', '날개 여미기', { dur: 1.7, counter: 1 }], ['proj3', '빛의 깃', { color: '#fff0b0', speed: 16 }]], null, [['spirit_dust', .7], ['forge_stone', .6]],
      '여섯 날개에 싸인 눈의 수레바퀴. 얼굴이 있을 자리에 고리가 돈다.', '도전자의 자격을 잰다. 시선을 피하는 자는 다시 세운다.', '날개로 몸을 감싸 막고 빛으로 되갚는다.', '날개를 펼친 직후 수레바퀴가 멈춘다.'],
    ['astralknight', '성좌의 기사', 'ASTRAL KNIGHT', 'ELITE', 'elite', .85, 2.2, 0, 1, '가슴의 샛별', ['triangle', 200, 4, 2600], [['lunge', '유성 찌르기', { speed: 19 }], ['wave', '별자리 베기', { speed: 14, color: '#a0c8ff' }], ['blink', '별자리 걸음', { color: '#a0c8ff' }]], [[2, 0], [0, 1]], [['iron_scrap', .7], ['forge_stone', .8]],
      '밤하늘을 갑옷으로 입은 기사. 갑옷 속에서 별자리가 움직인다.', '이름 없는 별마다 한 명씩 있다. 이긴 자의 이름을 별에 새긴다.', '별자리를 밟고 이동해 이어 찌른다.', '세 번 이은 뒤에는 샛별이 천천히 깜빡인다.'],
    ['divinephoenix', '신성한 불사조', 'DIVINE PHOENIX', 'LEGENDARY', 'magical', .95, 2.8, 1, 1, '재생의 불씨', ['sawtooth', 880, 5, 3400], [['swoop', '불꽃 강림', { speed: 18 }], ['stream', '성화', { color: '#ffd060' }], ['rebirth', '재생', { amt: .35 }]], [[0, 1]], [['fire_ember', 1], ['roc_plume', .2]],
      '흰 불에서 금빛 불로 타오르는 새. 꼬리깃이 바닥까지 흐른다.', '죽음을 천 번 겪고도 두려워한다. 그래서 천 번 아름답다.', '쓰러지기 직전 한 번 되살아난다.', '재생의 불씨를 품는 동안 세 번 맞히면 재생이 멈춘다.'],
    ['eternalbeast', '영원의 짐승', 'ETERNAL BEAST', 'LEGENDARY', 'elite', 1, 2.6, 0, 1, '영원의 눈', ['sawtooth', 84, 6, 900], [['charge', '시간을 넘는 돌진', { speed: 20 }], ['area', '세 갈래 꼬리', { range: 7 }], ['sky', '멈춘 순간', { n: 5, color: '#c8fff0' }]], [[0, 1], [2, 0]], [['titan_core', .2], ['forge_stone', 1]],
      '사자의 몸에 모래시계 갈기. 몸의 반쪽은 늙고 반쪽은 어리다.', '투기장이 세워지기 전부터 이곳에 있었다. 끝나지 않는 경기를 지켜본다.', '돌진의 끝과 시작이 이어진다.', '눈이 멈춘 순간에만 시간이 흐르지 않는다. 그때가 가장 무르다.'],
    ['mythicdragon', '신화룡', 'MYTHIC DRAGON', 'MYTHIC', 'elite', .95, 2.2, 0, 1, '신화의 심장', ['sawtooth', 70, 7, 1300], [['stream', '창세의 숨결', { color: '#ff9af0' }], ['sky', '별비', { n: 5, color: '#ffb0f8' }], ['charge', '신화의 강림', { speed: 18 }], ['roar', '별의 고리', { dur: 1.3 }]], [[0, 1], [2, 0], [3, 1]], [['dragon_heart', .2], ['forge_stone', 1]],
      '고리 모양 뿔이 후광처럼 뜬 용. 비늘마다 다른 시대의 하늘이 비친다.', '이야기가 만들어 낸 용. 잊히지 않는 한 사라지지 않는다.', '네 가지 기술을 이어서 쓴다.', '숨결을 내뿜는 동안 신화의 심장이 드러난다.'],
  ]),
];

// ---------- the ten awakened bosses ----------
const B = (stage, id, name, ko, title, hp, xp, coins, scale, accent, weak, o) => ({ stage, id, name, ko, title, hp, xp, coins, scale, accent, weak, ...o });
// What each boss's hits are worth next to the usual value for its health. Nine of them hold a road, so they are tuned to be beatable at the level the road asks for.
const BOSS_POW = { abandonedmayor: .85, solarcolossus: .72, peaktitan: .48, frostemperor: .75, eternalsentinel: .64, vorath: .84, abyssalking: .6 };
export const AWAKENED = [
  B(1, 'ancienttreant', 'ANCIENT TREANT', '고대 트렌트', '잠들지 못한 첫 번째 나무', 420, 420, 260, 1, '#a8ff6a', '나무의 심장 (껍질 문 안쪽)', { voice: ['square', 70, 3, 420], body: '한쪽만 크게 자란 가지 뿔, 문처럼 열리는 나무껍질, 속에서 빛나는 심장.', story: '숲에서 가장 먼저 눈을 뜬 나무. 훈련장의 칼자국이 하나 늘 때마다 나이테에 새겼다. 숲의 수호자가 쓰러진 날, 그는 다시 걷기로 했다.', tip: '꽃봉오리를 내버려 두면 심장이 회복된다. 먼저 봉오리를 맞혀라.', event: ['제단의 뿌리가 꿈틀거린다…', '숲의 모든 잎이 한 방향을 가리킨다.'], last: '…좋은 칼이었다. 이 나이테는… 네 것이다.', drops: [['guardian_wood', 1], ['herb', 3]] }),
  B(2, 'abandonedmayor', 'THE ABANDONED MAYOR', '버려진 시장', '아무도 없는 마을의 주인', 520, 440, 280, 1, '#ffb46a', '가슴의 태엽 구멍', { voice: ['triangle', 110, 9, 900], body: '한쪽 팔이 바닥에 끌리는 거대한 인형. 찌그러진 실크해트와 연미복, 갈아 끼우는 얼굴.', story: '주민이 모두 떠난 뒤에도 시장은 매일 연설을 했다. 박수를 쳐 줄 인형을 만들다가, 마지막에는 자기 자신을 만들었다.', tip: '명령의 방향은 얼굴이 아니라 바닥에 나온다. 바닥만 믿어라.', event: ['빈 광장에서 박수 소리가 들린다…', '「친애하는 주민 여러분!」'], last: '「오늘의 연설은… 여기까지…」', drops: [['iron_scrap', 3], ['rex_fang', 1]] }),
  B(3, 'peaktitan', 'TITAN OF THE PEAK', '봉우리의 거신', '산이 된 거인', 580, 620, 380, 1, '#7af0e0', '수정 심장 (암반 장갑 안쪽)', { voice: ['square', 55, 2, 260], body: '어깨가 봉우리인 암석 거인. 소나무 숲과 눈이 등에 쌓였고 가슴의 수정이 숨 쉬듯 빛난다.', story: '하늘을 떠받치다 잠든 거신. 바람이 이름을 불러 주지 않게 되자 스스로 산이 되었다. 절벽을 오르는 발소리가 그를 깨웠다.', tip: '굴러오는 바위는 뒤로 물러서면 계속 쫓긴다. 앞으로 굴러 넘어가라.', event: ['절벽 전체가 한 번 숨을 쉰다…', '발밑의 산이 일어선다.'], last: '…다시… 산이 되겠다…', drops: [['ram_horn', 3], ['roc_plume', 1]] }),
  B(4, 'frostemperor', 'FROST EMPEROR', '서리 황제', '녹지 않는 왕좌', 760, 700, 430, 1, '#8ae8ff', '황제의 청옥 (얼음 봉인 안쪽)', { voice: ['sine', 130, 3, 3800], body: '고드름 왕관과 얼음 망토를 걸친 여윈 황제. 자기 키보다 긴 홀을 든다.', story: '봄을 금지한 황제. 백성이 모두 얼어붙은 뒤에야 겨울에게는 백성이 필요 없다는 것을 알았다.', tip: '얼음 기둥은 깨지기 전에 맞히면 폭발하지 않는다.', event: ['눈송이가 공중에서 멈춘다…', '얼음 궁정의 문이 열린다.'], last: '짐의 겨울이… 이토록 따뜻했던가…', drops: [['frost_crystal', 3], ['frost_heart', 1]] }),
  B(5, 'eternalsentinel', 'THE ETERNAL SENTINEL', '영원의 감시자', '별을 세는 기계', 720, 800, 480, 1, '#6affd8', '관측 렌즈 (천문대 지붕 안쪽)', { voice: ['square', 180, 12, 2800], body: '머리가 돔형 천문대인 네 다리 관측 기계. 고리 궤도가 몸을 돌고 망원경이 눈 노릇을 한다.', story: '유적을 세운 자들이 마지막 별이 뜰 때까지 지켜보라고 명령했다. 세는 일은 끝났지만 명령은 끝나지 않았다.', tip: '룬이 켜진 순서대로 터진다. 순서를 외우고 이미 터진 자리로 옮겨라.', event: ['유적의 기둥이 하나씩 빛난다…', '「관측 대상 확인. 기록을 시작한다.」'], last: '「마지막 별… 관측 완료.」', drops: [['ancient_shard', 3], ['titan_core', 1]] }),
  B(6, 'solarcolossus', 'SOLAR COLOSSUS', '태양의 거상', '지지 않는 해', 560, 540, 330, 1, '#ffc040', '이마의 흑점 · 사자 흉판 안쪽', { voice: ['sawtooth', 75, 4, 700], body: '사자 얼굴 흉판을 단 황금 석상. 등 뒤의 해시계 고리가 시간에 따라 돈다.', story: '사막의 왕이 밤을 두려워해 세운 석상. 해가 지지 않게 하려고 천 년 동안 지평선을 들고 있었다.', tip: '움직이는 햇빛 기둥은 다가오는 쪽으로 굴러 통과하라.', event: ['그림자가 모두 한 점으로 모인다…', '지평선에 두 번째 해가 뜬다.'], last: '이제… 밤이 와도… 되겠구나…', drops: [['fire_ember', 3], ['colossus_gear', 1]] }),
  B(7, 'crystalqueen', 'THE CRYSTAL QUEEN', '수정 여왕', '빛이 갇힌 성당', 1100, 900, 540, 1, '#ff9af0', '여왕의 심장 (수정 드레스 안쪽)', { voice: ['sine', 660, 4, 5200], body: '드레스가 통째로 수정 성당인 여왕. 창마다 다른 빛이 새고, 마지막에는 드레스를 깨고 나온다.', story: '숲의 빛을 모두 사랑한 여왕. 하나도 잃지 않으려고 수정에 가두었고, 끝내 자신도 그 안에 들어갔다.', tip: '거울 수정 셋 가운데 빛이 차오르는 것을 깨면 드레스가 갈라진다.', event: ['숲의 빛이 한꺼번에 꺼진다…', '꺼진 빛이 하나의 창에 모인다.'], last: '아아… 빛이… 돌아가는구나…', drops: [['spirit_dust', 3], ['moth_silk', 1]] }),
  B(8, 'vorath', 'VORATH, THE ANCIENT DRAGON', '고룡 보라스', '첫 번째 불', 1320, 1150, 700, .8, '#ff6a30', '역린 아래 화로', { voice: ['sawtooth', 58, 6, 800], body: '협곡만 한 날개와 부러진 뿔. 비늘이 벗겨질수록 속의 용암이 드러난다.', story: '세상에 불이 없던 시절의 용. 전설의 화룡조차 그의 꿈이 낳은 그림자였다. 그림자가 꺼지자 꿈꾸던 자가 눈을 떴다.', tip: '날아오르면 불길이 지나갈 띠가 먼저 보인다. 이미 탄 자리로 들어가라.', event: ['협곡의 용암이 거꾸로 흐른다…', '하늘을 덮은 것은 구름이 아니었다.'], last: '불은… 꺼지지 않는다… 옮겨 갈 뿐…', drops: [['dragon_scale', 3], ['dragon_heart', 1]] }),
  B(9, 'abyssalking', 'THE ABYSSAL KING', '심연의 왕', '바닥 없는 왕좌', 1450, 1400, 850, 1, '#b45aff', '심해의 심장 (움켜쥔 손 안쪽)', { voice: ['sine', 52, 5, 600], body: '얼굴 대신 어둠이 들어찬 왕관. 거대한 손이 자기 심장을 움켜쥐고 있다.', story: '심연의 마수는 왕의 사냥개였다. 왕은 아무것도 원하지 않는다. 다만 모든 것이 제자리로, 바닥으로 돌아오기를 바랄 뿐이다.', tip: '끌려갈 때는 반대로 걷고, 중심이 터지기 직전에 바깥으로 굴러라.', event: ['발밑의 어둠이 깊어진다…', '왕관 하나가 떠오른다.'], last: '바닥은… 있었구나…', drops: [['abyss_core', 3], ['abyss_eye', 1]] }),
  B(10, 'eternalsovereign', 'THE ETERNAL SOVEREIGN', '영원의 군주', '처음이자 마지막 도전자', 2700, 2400, 1600, 1, '#ffe9a0', '시작과 끝의 별 (왕좌의 자물쇠 안쪽)', { voice: ['triangle', 98, 2, 3000], body: '반은 백금 반은 칠흑인 군주. 시계 고리와 여섯 자루 검이 왕좌처럼 등 뒤에 펼쳐진다.', story: '투기장의 첫 우승자. 이긴 뒤에 다음 상대가 오지 않았다. 그래서 기다렸다. 세계가 몇 번 바뀌는 동안, 자신을 끝내 줄 한 번의 투척을.', tip: '빛기둥 안만 안전하다. 기둥이 옮겨 가는 방향을 검 끝이 가리킨다.', event: ['투기장의 관중석에 별이 하나씩 앉는다…', '「오래 기다렸다. 이름을 말하라.」'], last: '「…훌륭하다. 이제 네가 기다릴 차례다.」', drops: [['abyss_core', 2], ['dragon_heart', 1], ['prot_stone', 2]] }),
];
export const AWAKENED_IDS = AWAKENED.map(b => b.id);

// ---------- rewards that only change looks / records ----------
export const RELICS = { relic_seed: ['천 년 씨앗', '#a8f070'], relic_button: ['시장의 단추', '#e8b070'], relic_quartz: ['봉우리 석영', '#9af0e0'], relic_frost: ['녹지 않는 눈꽃', '#bfefff'], relic_rune: ['별 헤는 룬', '#7affd8'], relic_amber: ['석양 호박', '#ffb040'], relic_prism: ['갇힌 빛', '#ffa8f0'], relic_scale: ['첫 불의 비늘', '#ff7a3a'], relic_void: ['바닥의 조각', '#b870ff'], relic_star: ['기다림의 별', '#fff0b0'] };
// knife skins: blade / guard / grip / glow colours and a trail colour. No stats.
export const SKINS = [
  { id: 'none', name: '기본 외형' },
  { id: 'sk_bark', stage: 1, name: '살아 있는 나무', blade: '#b8e08a', guard: '#5a4028', grip: '#3e6a2a', trail: '#a8ff6a' }, { id: 'sk_puppet', stage: 2, name: '시장의 봉투칼', blade: '#f0d8b0', guard: '#8a3a2a', grip: '#2a2430', trail: '#ffb46a' },
  { id: 'sk_peak', stage: 3, name: '봉우리 석영', blade: '#b0f8ec', guard: '#7a7268', grip: '#4a4640', trail: '#7af0e0' }, { id: 'sk_frost', stage: 4, name: '서리 황제의 홀', blade: '#d8f6ff', guard: '#5a8ac0', grip: '#2a3a6a', trail: '#8ae8ff' },
  { id: 'sk_rune', stage: 5, name: '별 헤는 칼날', blade: '#8affe0', guard: '#a89060', grip: '#3a4a48', trail: '#6affd8' }, { id: 'sk_sun', stage: 6, name: '지지 않는 해', blade: '#ffe08a', guard: '#c07a20', grip: '#6a2a1a', trail: '#ffc040' },
  { id: 'sk_prism', stage: 7, name: '갇힌 무지개', blade: '#ffc0f8', guard: '#9ad8ff', grip: '#5a3a8a', trail: '#ff9af0' }, { id: 'sk_ember', stage: 8, name: '첫 번째 불', blade: '#ff9a5a', guard: '#4a1a14', grip: '#2a1010', trail: '#ff6a30' },
  { id: 'sk_void', stage: 9, name: '바닥 없는 밤', blade: '#8a5ad8', guard: '#1a1024', grip: '#3a1a5a', trail: '#b45aff' }, { id: 'sk_star', stage: 10, name: '시작과 끝', blade: '#fff6d0', guard: '#2a2630', grip: '#d8b860', trail: '#ffe9a0' },
];
export function skinKnife(k, id) { const s = SKINS.find(x => x.id === id); return s && s.stage ? { ...k, blade: s.blade, guard: s.guard, handle: s.grip, trail: s.trail } : k; }
export const skinCost = st => ({ relic: 3, coins: 200 + st * 150 });

// ---------- registration into the game tables ----------
const R0 = v => Math.max(1, Math.round(v));
export const CREATURE = {}, AWAKE = {};
for (const c of CREATURES) {
  const S = STAGES10[c.stage - 1], G = GRADES[c.grade]; const [hp, dmg, xp, coins] = S.base; CREATURE[c.id] = c; c.region = S.region;
  const def = { name: c.ko, en: c.en, rig: c.id, best: true, stage: c.stage, grade: c.grade, ai: c.ai, scale: c.scale, hp: R0(hp * c.hpK * G.hp), atk: { type: 'lunge', dmg: R0(dmg * G.dmg), windup: 1.2, cd: 2.8 }, speed: c.speed, weak: c.weak, xp: R0(xp * G.xp), coins: R0(coins * G.xp), drops: c.drops, fly: !!c.fly, moves: c.moves, combos: c.combos, voice: c.voice, pal: ['#888', '#444', G.color] };
  if (MONSTERS[c.id]) Object.assign(MONSTERS[c.id], { ...def, hp: MONSTERS[c.id].hp, xp: MONSTERS[c.id].xp, coins: MONSTERS[c.id].coins, drops: MONSTERS[c.id].drops }); // two older species keep their id, quests and numbers
  else MONSTERS[c.id] = def;
}
for (const b of AWAKENED) { AWAKE[b.id] = b; b.region = STAGES10[b.stage - 1].region; BOSSES[b.id] = { name: b.name, ko: b.ko, rig: b.id, awakened: true, stage: b.stage, region: b.region, title: b.title, scale: b.scale, pow: BOSS_POW[b.id] || 1, hp: b.hp, xp: b.xp, coins: b.coins, atkSet: ['slam'], weak: b.weak, pal: ['#888', '#444', b.accent], drops: b.drops, voice: b.voice, phaseAt: [.66, .33] }; }
for (const k in RELICS) MATERIALS[k] = { name: RELICS[k][0], color: RELICS[k][1], relic: true };
Object.assign(TITLES, { t_codex5: '초보 생태학자', t_codex25: '현장 생태학자', t_codex50: '만물박사', t_rare: '희귀종 추적자', t_awake1: '각성자를 만난 자', t_awake5: '각성 사냥꾼', t_sovereign: '영원을 끝낸 자', t_mythic: '신화의 증인' });
const cx = s => s.codex || {}; const kills = (s, id) => (s.kills || {})[id] || 0;
export const killedSpecies = s => CREATURES.filter(c => kills(s, c.id) > 0).length;
export const awakenedDown = s => AWAKENED_IDS.filter(id => (s.bosses || []).includes(id)).length;
export const rareTotal = s => Object.values(cx(s)).reduce((a, e) => a + (e && e.rare || 0), 0);
ACHIEVEMENTS.push(
  { id: 'codex5', name: '첫 관찰 기록', desc: '도감 몬스터 5종 처치', check: s => killedSpecies(s) >= 5, title: 't_codex5' }, { id: 'codex25', name: '절반의 생태', desc: '도감 몬스터 25종 처치', check: s => killedSpecies(s) >= 25, title: 't_codex25' }, { id: 'codex50', name: '완전한 도감', desc: '도감 몬스터 50종 모두 처치', check: s => killedSpecies(s) >= 50, title: 't_codex50' },
  { id: 'rare1', name: '이상한 개체', desc: '희귀 개체를 처음 처치', check: s => rareTotal(s) >= 1, title: null }, { id: 'rare10', name: '희귀종 추적자', desc: '희귀 개체 10마리 처치', check: s => rareTotal(s) >= 10, title: 't_rare' },
  { id: 'awake1', name: '각성', desc: '각성 보스를 처음 처치', check: s => awakenedDown(s) >= 1, title: 't_awake1' }, { id: 'awake5', name: '다섯 개의 제단', desc: '각성 보스 5체 처치', check: s => awakenedDown(s) >= 5, title: 't_awake5' },
  { id: 'sovereign', name: '영원의 끝', desc: '영원의 군주 처치', check: s => (s.bosses || []).includes('eternalsovereign'), title: 't_sovereign' }, { id: 'mythic', name: '신화의 증인', desc: '신화룡 처치', check: s => kills(s, 'mythicdragon') > 0, title: 't_mythic' },
  ...STAGES10.map(S => ({ id: 'eco_' + S.n, name: `${S.ko} 생태 완성`, desc: `${S.ko}의 몬스터 5종 모두 처치`, check: s => CREATURES.filter(c => c.stage === S.n).every(c => kills(s, c.id) > 0), title: null })),
);

// ---------- progress ----------
export const stageCreatures = n => CREATURES.filter(c => c.stage === n);
export function stageProgress(s, n) { const L = stageCreatures(n); const total = L.reduce((a, c) => a + kills(s, c.id), 0); return { total, species: L.filter(c => kills(s, c.id) > 0).length, unlocked: L.filter((c, i) => total >= UNLOCK_AT[i]) }; }
// why the altar is still silent (null = ready)
export function altarLock(s, n) {
  const S = STAGES10[n - 1], p = stageProgress(s, n);
  if (p.total < BOSS_NEED.kills || p.species < BOSS_NEED.species) return `이 지역 고유 몬스터 처치 ${p.total}/${BOSS_NEED.kills} · 서로 다른 종 ${p.species}/${BOSS_NEED.species}`;
  if (n === 10) { const left = AWAKENED.filter(b => b.stage < 10 && !s.bosses.includes(b.id)); if (left.length) return `아홉 제단이 모두 열려야 한다. 남은 제단 ${left.length}곳: ${left.map(b => b.ko).join(', ')}`; }
  return null;
}

// ---------- seeded spawns ----------
export function hashSeed(...a) { let h = 2166136261; for (const c of a.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
export function srand(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// The same save and the same spawn counter always give the same list, so reloading cannot reroll a rare encounter.
export function rollSpawns(s, region, natives) {
  const S = stageOfRegion(region); const r = srand(hashSeed(s.created, region, (s.spawnN || {})[region] || 0)); const out = []; const old = natives.filter(id => !MONSTERS[id].best); let last = null;
  const pickN = (L) => { const c = L.filter(x => x !== last); const p = (c.length ? c : L)[Math.floor(r() * (c.length || L.length))]; last = p; return p; };
  if (!S) { for (let i = 0; i < 6; i++) out.push({ id: natives[i % natives.length], g: i }); return out; }
  const un = stageProgress(s, S.n).unlocked; const common = un.filter(c => !['ELITE', 'LEGENDARY', 'MYTHIC'].includes(c.grade)), elite = un.filter(c => ['ELITE', 'LEGENDARY', 'MYTHIC'].includes(c.grade));
  const fresh = common.filter(c => !kills(s, c.id)); let g = 0; const oldN = Math.min(3, old.length); const o0 = Math.floor(r() * Math.max(1, old.length)); for (let i = 0; i < oldN; i++) out.push({ id: old[(o0 + i) % old.length], g: g++ });
  const groups = oldN ? 3 : 4; for (let i = 0; i < groups && common.length; i++) {
    const id = i === 0 && fresh.length ? (last = fresh[0].id) : pickN(common.map(c => c.id)); const c = CREATURE[id]; // something not met yet always gets one place
    const pack = c.grade === 'NORMAL' && c.ai !== 'defensive' && r() < .55 ? 2 + (r() < .35 ? 1 : 0) : 1; for (let k = 0; k < pack && out.length < 9; k++) out.push({ id, g, pack: pack > 1 }); g++;
  }
  if (elite.length && (elite.some(c => !kills(s, c.id)) || r() < .4)) { const f = elite.filter(c => !kills(s, c.id)); const c = f[0] || elite[Math.floor(r() * elite.length)]; out.push({ id: c.id, g: g++, solo: true }); } // always alone
  const streak = Math.min(5, s.cleanStreak || 0); const p = .02 + streak * .006; for (const o of out) if (CREATURE[o.id] && r() < p) { o.rare = true; break; } // rare individuals: 2 % each, up to 5 % after wins without taking damage; never more than one per visit
  return out;
}

// ---------- validation: duplicate ids, missing art, broken references ----------
export function checkBestiary(extra = {}) {
  const bad = []; const seen = new Set(); const all = [...CREATURES, ...AWAKENED]; for (const r of REGIONS) for (const id of r.mons) if (!MONSTERS[id] || !MONSTERS[id].best) bad.push(`retired or unknown monster ${id} (${r.id})`);
  for (const c of all) {
    if (seen.has(c.id)) bad.push(`duplicate id ${c.id}`); seen.add(c.id); if (!RIGS[c.id]) bad.push(`no rig ${c.id}`); if (!STAGES10[c.stage - 1]) bad.push(`bad stage ${c.id}`);
    for (const d of c.drops || []) if (!MATERIALS[d[0]]) bad.push(`unknown drop ${d[0]} (${c.id})`); if (c.grade && !GRADES[c.grade]) bad.push(`bad grade ${c.id}`); if (c.ai && !PERSONALITY[c.ai]) bad.push(`bad ai ${c.id}`);
    if (extra.ATK) for (const m of c.moves || []) if (!extra.ATK[m[0]]) bad.push(`unknown move ${m[0]} (${c.id})`); for (const k of c.combos || []) for (const i of k) if (!c.moves[i]) bad.push(`bad combo ${c.id}`);
    if (extra.STYLES && !c.grade && !extra.STYLES[c.id]) bad.push(`no style ${c.id}`); if (extra.ARENAS && !c.grade && !extra.ARENAS[c.id]) bad.push(`no arena ${c.id}`);
  }
  for (const S of STAGES10) { if (!REGIONS.find(r => r.id === S.region)) bad.push(`unknown region ${S.region}`); if (!MATERIALS[S.relic]) bad.push(`unknown relic ${S.relic}`); if (stageCreatures(S.n).length !== 5) bad.push(`stage ${S.n} size`); if (!AWAKE[S.boss]) bad.push(`stage ${S.n} boss`); }
  if (new Set(SKINS.map(k => k.id)).size !== SKINS.length) bad.push('duplicate skin'); for (const b of bad) console.error('[bestiary]', b); return bad;
}
// save repair: called by validate() so old and damaged saves always have sound fields
export function cleanCodex(d) {
  const ok = new Set([...CREATURES.map(c => c.id), ...AWAKENED_IDS, ...Object.keys(MONSTERS), ...Object.keys(BOSSES)]); const c = d.codex && typeof d.codex === 'object' && !Array.isArray(d.codex) ? d.codex : {}; const out = {}; const n = v => Math.max(0, Math.min(1e6, Math.floor(+v) || 0));
  for (const k in c) if (ok.has(k) && c[k]) out[k] = { seen: n(c[k].seen), rare: n(c[k].rare), rareSeen: n(c[k].rareSeen), t: n(c[k].t) ? c[k].t : 0 };
  for (const k in d.kills || {}) if (ok.has(k) && !out[k]) out[k] = { seen: 1, rare: 0, rareSeen: 0, t: 0 }; for (const b of d.bosses || []) if (ok.has(b) && !out[b]) out[b] = { seen: 1, rare: 0, rareSeen: 0, t: 0 }; // progress made before the codex existed
  d.codex = out; d.claims = [...new Set((Array.isArray(d.claims) ? d.claims : []).filter(x => typeof x === 'string'))].slice(0, 200);
  const K = new Set(SKINS.map(k => k.id)); d.skins = [...new Set(['none', ...(Array.isArray(d.skins) ? d.skins : [])])].filter(k => K.has(k)); if (!d.skins.includes(d.equipped.skin)) d.equipped.skin = 'none';
  for (const q of QUESTS) { const st = (d.quests || {})[q.id]; if (q.obj.type === 'boss' && st && st.state === 'active' && Array.isArray(d.bosses) && gateOpen(d, REGIONS.find(r => r.boss === q.obj.id))) st.state = 'ready'; } // the quest named a retired boss that this save had already beaten
  const sn = {}; for (const r of REGIONS) sn[r.id] = n((d.spawnN || {})[r.id]); d.spawnN = sn; d.cleanStreak = Math.min(99, n(d.cleanStreak)); d.bossSeen = [...new Set((Array.isArray(d.bossSeen) ? d.bossSeen : []).filter(b => BOSSES[b]))];
  return d;
}
