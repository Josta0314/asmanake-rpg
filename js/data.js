// ============ GAME DATA ============
// All physics-relevant knife stats are public and shown in the UI.
// Weapon types: what each family is good and bad at. The numbers live on each knife (KNIFE_STATS).
export const BALANCE = {
  balanced: { label: '기본형', desc: '균형 잡힌 성능 · 다루기 쉬움' },
  heavy:    { label: '중량형', desc: '높은 공격력 · 느린 회전과 무거운 조작감' },
  light:    { label: '경량형', desc: '빠른 투척과 연사 · 낮은 공격력, 바람에 약함' },
  precise:  { label: '정밀형', desc: '안정적인 궤적 · 넓은 PERFECT 판정' },
  legend:   { label: '전설형', desc: '독특한 물리 특성과 고유 능력' },
};
// PART 36 — every value here is used by the simulation exactly as shown in the UI:
// atk base attack · mass kg · speed × launch speed · spin turns/s · stab flight stability (50 = standard; higher = less wind drift and drag)
// prec precision (50 = standard; every +10 widens each entry-angle grade by 1°) · hand handling % (aim speed and throw rate) · grav × gravity on the knife
export const KNIFE_STATS = {
  dagger:     { atk: 10, mass: .24, speed: 1.00, spin: 2.9, stab: 50, prec: 50, hand: 100 },
  hunting:    { atk: 14, mass: .34, speed: .92, spin: 2.4, stab: 70, prec: 45, hand: 80 },
  combat:     { atk: 11, mass: .17, speed: 1.12, spin: 3.4, stab: 35, prec: 50, hand: 130 },
  twin:       { atk: 14, mass: .24, speed: 1.04, spin: 3.0, stab: 50, prec: 55, hand: 105 },
  crystal:    { atk: 13, mass: .20, speed: 1.04, spin: 2.6, stab: 75, prec: 80, hand: 105 },
  golden:     { atk: 17, mass: .26, speed: 1.00, spin: 2.8, stab: 60, prec: 60, hand: 100 },
  thunder:    { atk: 14, mass: .16, speed: 1.20, spin: 3.6, stab: 40, prec: 55, hand: 135 },
  flame:      { atk: 16, mass: .18, speed: 1.10, spin: 3.3, stab: 45, prec: 50, hand: 120 },
  ice:        { atk: 16, mass: .23, speed: 1.02, spin: 2.5, stab: 80, prec: 90, hand: 100 },
  relic:      { atk: 23, mass: .40, speed: .90, spin: 2.0, stab: 85, prec: 55, hand: 75 },
  dragon:     { atk: 24, mass: .36, speed: .95, spin: 2.3, stab: 75, prec: 55, hand: 85 },
  phoenix:    { atk: 20, mass: .22, speed: 1.08, spin: 2.9, stab: 65, prec: 65, hand: 110, grav: .85 },
  frostbite:  { atk: 22, mass: .34, speed: .97, spin: 2.2, stab: 80, prec: 70, hand: 90 },
  soulreaper: { atk: 19, mass: .17, speed: 1.18, spin: 3.5, stab: 60, prec: 70, hand: 130 },
  astral:     { atk: 26, mass: .24, speed: 1.10, spin: 2.7, stab: 90, prec: 85, hand: 110, grav: .75 },
  dragonfang: { atk: 29, mass: .38, speed: 1.00, spin: 2.3, stab: 80, prec: 60, hand: 80 },
};
export const statsOf = id => KNIFE_STATS[id] || KNIFE_STATS.dagger;
export const RARITY = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY', 'MYTHIC'];

export const KNIVES = [
  { id: 'dagger', name: '기본 단검', rarity: 'COMMON', bal: 'balanced', shape: 'straight', blade: '#c9ced6', guard: '#7a6a4a', handle: '#5a3b22', trail: '#dfe6ef', how: { start: true }, desc: '모든 투척가의 첫 칼. 정직한 궤적.' },
  { id: 'hunting', name: '사냥용 나이프', rarity: 'COMMON', bal: 'heavy', shape: 'clip', blade: '#b8bcc2', guard: '#444', handle: '#3b5a2a', trail: '#c8d6b0', how: { shop: 120 }, desc: '두툼한 등날. 바람에 강하다.' },
  { id: 'combat', name: '전투용 나이프', rarity: 'RARE', bal: 'light', shape: 'tanto', blade: '#8e959e', guard: '#222', handle: '#2a2d33', trail: '#9fb3c8', how: { shop: 320, level: 4 }, desc: '날렵한 전술 칼. 빠르게 연달아 던진다.' },
  { id: 'crystal', name: '크리스탈 나이프', rarity: 'RARE', bal: 'precise', shape: 'crystal', blade: '#9fe8ff', guard: '#5bb6d6', handle: '#3b4f7a', trail: '#9fe8ff', how: { craft: { river_pearl: 3, wind_feather: 2 }, coins: 150 }, desc: '협곡의 진주로 깎은 칼날.' },
  { id: 'golden', name: '황금 나이프', rarity: 'EPIC', bal: 'balanced', shape: 'straight', blade: '#f2cf63', guard: '#b07d22', handle: '#6b1f1f', trail: '#ffd979', how: { shop: 1500, level: 8 }, desc: '서부 상인이 탐내는 사치품.' },
  { id: 'ice', name: '얼음 나이프', rarity: 'EPIC', bal: 'precise', shape: 'crystal', blade: '#d8f4ff', guard: '#8fc8e8', handle: '#2f4a66', trail: '#bfefff', how: { craft: { frost_crystal: 4, frost_heart: 1 }, coins: 300 }, desc: '녹지 않는 서리 결정.' },
  { id: 'flame', name: '화염 나이프', rarity: 'EPIC', bal: 'light', shape: 'flame', blade: '#ff8c3a', guard: '#7a2a12', handle: '#2a1a12', trail: '#ff9a40', how: { craft: { iron_scrap: 4, colossus_gear: 1, fire_ember: 3 }, coins: 300 }, desc: '날 끝에 불씨가 깃든다.' },
  { id: 'relic', name: '고대 유물 나이프', rarity: 'LEGENDARY', bal: 'legend', shape: 'wide', blade: '#c9b98a', guard: '#4f8a7a', handle: '#3a2c1c', trail: '#8fe0c8', how: { craft: { ancient_shard: 5, titan_core: 1 }, coins: 600 }, desc: '유적의 문자가 새겨진 칼.', ability: 'sunder' },
  { id: 'dragon', name: '드래곤 나이프', rarity: 'LEGENDARY', bal: 'legend', shape: 'serrated', blade: '#c0392b', guard: '#2b2b2b', handle: '#5a1a1a', trail: '#ff5a3a', how: { craft: { dragon_scale: 5, dragon_heart: 1 }, coins: 900 }, desc: '용의 비늘로 벼린 톱날.', ability: 'rage' },
  { id: 'astral', name: '전설의 마법 칼', rarity: 'MYTHIC', bal: 'legend', shape: 'astral', blade: '#c6b3ff', guard: '#f2d27a', handle: '#2a1f4a', trail: '#d2b8ff', how: { craft: { abyss_core: 3, abyss_eye: 1, spirit_dust: 5 }, coins: 2000 }, desc: '세계의 끝에서 빛나는 별의 칼.', ability: 'starlight' },
  { id: 'twin', name: '듀얼 엣지', rarity: 'RARE', bal: 'balanced', shape: 'twin', blade: '#d8dde6', guard: '#3a3a44', handle: '#2a2230', trail: '#e8f0ff', how: { shop: 520, level: 6 }, desc: '양날이 번갈아 빛나는 쌍날 단검.' },
  { id: 'thunder', name: '썬더 나이프', rarity: 'EPIC', bal: 'light', shape: 'bolt', blade: '#ffe36a', guard: '#3a4a8a', handle: '#1e2440', trail: '#fff27a', how: { craft: { wind_feather: 4, roc_plume: 1, iron_scrap: 3 }, coins: 420 }, desc: '폭풍의 깃으로 벼린 번개 칼날.', ability: 'chain' },
  { id: 'phoenix', name: '피닉스 나이프', rarity: 'LEGENDARY', bal: 'legend', shape: 'flame', blade: '#ffb03a', guard: '#c0302a', handle: '#4a1a10', trail: '#ffcf5a', how: { craft: { fire_ember: 6, moth_silk: 1, colossus_gear: 1 }, coins: 1000 }, desc: '불사조의 깃이 깃든 칼. 보스를 불태운다.', ability: 'blaze' },
  { id: 'frostbite', name: '프로스트바이트', rarity: 'LEGENDARY', bal: 'legend', shape: 'crystal', blade: '#a8e8ff', guard: '#4a7aa8', handle: '#1e3048', trail: '#d0f4ff', how: { craft: { frost_heart: 1, frost_crystal: 6, snow_pelt: 2 }, coins: 900 }, desc: '서리에 물든 묵직한 칼. 적의 움직임을 늦춘다.', ability: 'chill' },
  { id: 'soulreaper', name: '소울 리퍼', rarity: 'LEGENDARY', bal: 'legend', shape: 'reaper', blade: '#b8a8d8', guard: '#2a1a3a', handle: '#140e1e', trail: '#c8a0ff', how: { craft: { spirit_dust: 6, titan_core: 1, ancient_shard: 3 }, coins: 1100 }, desc: '완벽한 일격에 영혼의 보상을 거둔다.', ability: 'reap' },
  { id: 'dragonfang', name: '드래곤 팽', rarity: 'MYTHIC', bal: 'legend', shape: 'serrated', blade: '#f0e0c0', guard: '#8a1a1a', handle: '#2a0a0a', trail: '#ff8a4a', how: { craft: { dragon_heart: 1, dragon_scale: 6, rex_fang: 1 }, coins: 1800 }, desc: '전설룡의 송곳니. 보스와 용에게 치명적이다.', ability: 'dragonbane' },
];

export const OUTFITS = [
  { id: 'traveler', name: '여행자 복장', main: '#5b6e3a', sec: '#8a6a3e', pants: '#4a3a2a', how: { start: true } },
  { id: 'ranger', name: '레인저 복장', main: '#2f5a3a', sec: '#a08050', pants: '#33302a', how: { shop: 200 } },
  { id: 'noble', name: '귀족 코트', main: '#2c3f7a', sec: '#d4b062', pants: '#22263a', how: { shop: 650, level: 6 } },
  { id: 'desert', name: '사막 방랑자', main: '#c49a62', sec: '#7a3e2a', pants: '#5a4630', how: { craft: { iron_scrap: 3, wolf_fang: 3 }, coins: 120 } },
  { id: 'frost', name: '설원 사냥꾼', main: '#e6eef5', sec: '#5a8ab0', pants: '#3a4a5a', how: { craft: { frost_crystal: 3, snow_pelt: 3 }, coins: 200 } },
  { id: 'shadow', name: '심연의 복장', main: '#2a2238', sec: '#8a5ad0', pants: '#1a1622', how: { craft: { abyss_core: 2, spirit_dust: 3 }, coins: 500 } },
];
export const HATS = [
  { id: 'none', name: '없음', how: { start: true } },
  { id: 'feather', name: '깃털 모자', color: '#7a3a2a', how: { shop: 150 } },
  { id: 'cowboy', name: '카우보이 모자', color: '#8a6a42', how: { shop: 380, level: 5 } },
  { id: 'hood', name: '사냥꾼 두건', color: '#3e5a3a', how: { craft: { herb: 4, wolf_fang: 2 }, coins: 60 } },
  { id: 'wizard', name: '마법사 모자', color: '#4a3a8a', how: { craft: { spirit_dust: 4, moth_silk: 1 }, coins: 300 } },
];
export const CAPES = [
  { id: 'none', name: '없음', how: { start: true } },
  { id: 'red', name: '진홍 망토', color: '#9a2a2a', how: { shop: 260 } },
  { id: 'forest', name: '수호자의 망토', color: '#3a6a3a', how: { craft: { guardian_wood: 1, herb: 5 }, coins: 100 } },
  { id: 'royal', name: '하늘 망토', color: '#3a5aa0', how: { craft: { roc_plume: 1, wind_feather: 4 }, coins: 200 } },
  { id: 'abyss', name: '심연 망토', color: '#3a1a4a', how: { craft: { abyss_eye: 1, abyss_core: 2 }, coins: 400 } },
];

export const MATERIALS = {
  herb: { name: '숲의 약초', color: '#6fc26a' },
  wolf_fang: { name: '늑대 송곳니', color: '#e8e0c8' },
  thorn: { name: '가시 날개', color: '#7a5a8a' },
  guardian_wood: { name: '트렌트의 심재', color: '#9fdc6a', boss: true },
  river_pearl: { name: '강의 진주', color: '#bfe8ff' },
  lizard_scale: { name: '도마뱀 비늘', color: '#6a9a4a' },
  rex_fang: { name: '시장의 금이빨', color: '#fff0c0', boss: true },
  iron_scrap: { name: '고철 조각', color: '#9aa0a8' },
  vulture_bone: { name: '독수리 뼈', color: '#e0d0b0' },
  colossus_gear: { name: '거상의 톱니', color: '#d08a3a', boss: true },
  fire_ember: { name: '불씨 결정', color: '#ff7a3a' },
  wind_feather: { name: '바람 깃털', color: '#cfe8f0' },
  ram_horn: { name: '산양 뿔', color: '#c8b088' },
  roc_plume: { name: '폭풍새 깃', color: '#8ac8ff', boss: true },
  frost_crystal: { name: '서리 결정', color: '#bfefff' },
  snow_pelt: { name: '설원 모피', color: '#f0f4f8' },
  frost_heart: { name: '서리 황제의 심장', color: '#6fd0ff', boss: true },
  ancient_shard: { name: '고대 파편', color: '#8fe0c8' },
  titan_core: { name: '감시자의 핵', color: '#5ad0a8', boss: true },
  spirit_dust: { name: '정령 가루', color: '#e0b0ff' },
  moth_silk: { name: '수정 여왕의 비단', color: '#ffd0f0', boss: true },
  dragon_scale: { name: '용 비늘', color: '#d04a3a' },
  dragon_heart: { name: '고룡의 심장', color: '#ff3a2a', boss: true },
  abyss_core: { name: '심연 핵', color: '#8a5ad0' },
  abyss_eye: { name: '심연의 눈', color: '#d03a8a', boss: true },
  forge_stone: { name: '강화석', color: '#c8c8d8', forge: true },
  lucky_stone: { name: '행운석', color: '#7aff9a', item: true, desc: '강화 성공 확률 +10%p (1회 1개 사용)' },
  prot_stone: { name: '보호석', color: '#ffd76a', item: true, desc: '강화 실패 시 무기 파괴를 막는다 (파괴 → 단계 하락으로 대체)' },
  safe_scroll: { name: '안전 강화 주문서', color: '#a8d0ff', item: true, desc: '강화 실패 시 강화 단계 하락을 막는다' },
  guard_scroll: { name: '파괴 방지 주문서', color: '#ff9ad0', item: true, desc: '강화 실패 시 하락과 파괴를 모두 막는다' },
};

// ----- Monsters -----
// arch: sprite archetype. hit zones are defined by the archetype; weak lists which part is the weak point.
// The entries below without a picture of their own (no `best`, see bestiary.js) are retired: they no longer appear anywhere.
// They stay only so that old saves can still show the names in the defeat record.
export const MONSTERS = {
  leafslime: { name: '잎사귀 슬라임', arch: 'slime', pal: ['#6fbf4a', '#3e7a2a', '#d8f08a'], scale: 1, hp: 26, atk: { type: 'hop', dmg: 7, windup: 1.3, cd: 3.4 }, speed: 1.2, weak: 'core', xp: 14, coins: 6, drops: [['herb', .7]] },
  forestwolf: { name: '숲 늑대', arch: 'beast', form: 'wolf', pal: ['#7a6a58', '#4a3e34', '#e8dcc0'], scale: 1, hp: 40, atk: { type: 'lunge', dmg: 10, windup: 1.1, cd: 3.0 }, speed: 2.4, weak: 'head', xp: 22, coins: 9, drops: [['wolf_fang', .6], ['herb', .3]] },
  thornbat: { name: '가시 박쥐', arch: 'flyer', form: 'bat', pal: ['#5a4a6a', '#2e2438', '#c86a8a'], scale: 1, hp: 24, atk: { type: 'swoop', dmg: 8, windup: 1.2, cd: 3.2 }, speed: 2, weak: 'body', xp: 18, coins: 8, drops: [['thorn', .6]], fly: true },
  riverlizard: { name: '강변 도마뱀', arch: 'beast', form: 'lizard', pal: ['#5a8a4a', '#2e4a2a', '#e0c070'], scale: 1.1, hp: 55, atk: { type: 'lunge', dmg: 12, windup: 1.2, cd: 3.0 }, speed: 1.8, weak: 'head', xp: 30, coins: 12, drops: [['lizard_scale', .6], ['river_pearl', .35]] },
  canyonbat: { name: '협곡 박쥐', arch: 'flyer', form: 'bat', pal: ['#8a5a3a', '#4a2e1e', '#f0a050'], scale: 1.1, hp: 34, atk: { type: 'swoop', dmg: 10, windup: 1.1, cd: 3.0 }, speed: 2.4, weak: 'body', xp: 26, coins: 11, drops: [['wind_feather', .4], ['river_pearl', .25]], fly: true },
  scrapknight: { name: '고철 기사', arch: 'golem', form: 'knight', pal: ['#8a8e94', '#4a4e54', '#ffb040'], scale: 1, hp: 60, atk: { type: 'slam', dmg: 14, windup: 1.4, cd: 3.4 }, speed: 1.2, weak: 'core', armor: true, xp: 36, coins: 16, drops: [['iron_scrap', .7]] },
  coyote: { name: '먼지 코요테', arch: 'beast', form: 'wolf', pal: ['#c09060', '#7a5434', '#f4e0b8'], scale: .95, hp: 48, atk: { type: 'lunge', dmg: 12, windup: .95, cd: 2.6 }, speed: 2.8, weak: 'head', xp: 32, coins: 14, drops: [['wolf_fang', .5], ['fire_ember', .3]] },
  vulture: { name: '황야 독수리', arch: 'flyer', form: 'bird', pal: ['#4a3a30', '#2a201a', '#e0c8a0'], scale: 1.1, hp: 44, atk: { type: 'swoop', dmg: 12, windup: 1.0, cd: 2.8 }, speed: 2.6, weak: 'head', xp: 34, coins: 15, drops: [['vulture_bone', .6], ['wind_feather', .3]], fly: true },
  cliffhawk: { name: '절벽 매', arch: 'flyer', form: 'bird', pal: ['#8a6a4a', '#4a3424', '#f0e0c0'], scale: 1.1, hp: 52, atk: { type: 'swoop', dmg: 14, windup: .95, cd: 2.6 }, speed: 3, weak: 'head', xp: 40, coins: 16, drops: [['wind_feather', .7]], fly: true },
  ram: { name: '산양 돌격수', arch: 'beast', form: 'ram', pal: ['#d8d0c0', '#8a7a6a', '#6a5440'], scale: 1.1, hp: 70, atk: { type: 'charge', dmg: 16, windup: 1.3, cd: 3.2 }, speed: 2, weak: 'body', armorHead: true, xp: 44, coins: 18, drops: [['ram_horn', .6]] },
  windwisp: { name: '바람 정령', arch: 'wisp', pal: ['#bfefff', '#5ab0d0', '#ffffff'], scale: 1, hp: 36, atk: { type: 'bolt', dmg: 12, windup: 1.2, cd: 3 }, speed: 1.6, weak: 'core', xp: 38, coins: 15, drops: [['wind_feather', .5]], fly: true },
  snowwolf: { name: '설원 늑대', arch: 'beast', form: 'wolf', pal: ['#e8eef4', '#8a9ab0', '#3a5a8a'], scale: 1.1, hp: 75, atk: { type: 'lunge', dmg: 17, windup: .95, cd: 2.6 }, speed: 3, weak: 'head', xp: 50, coins: 20, drops: [['snow_pelt', .6], ['frost_crystal', .3]] },
  frostslime: { name: '서리 슬라임', arch: 'slime', pal: ['#9fd8f0', '#4a8ab0', '#ffffff'], scale: 1.2, hp: 60, atk: { type: 'hop', dmg: 15, windup: 1.2, cd: 3 }, speed: 1.3, weak: 'core', xp: 44, coins: 18, drops: [['frost_crystal', .7]] },
  icewisp: { name: '얼음 정령', arch: 'wisp', pal: ['#d8f4ff', '#6ab0e0', '#ffffff'], scale: 1.1, hp: 50, atk: { type: 'bolt', dmg: 16, windup: 1.1, cd: 2.8 }, speed: 1.8, weak: 'core', xp: 48, coins: 19, drops: [['frost_crystal', .6]], fly: true },
  sentinel: { name: '석상 파수꾼', arch: 'golem', form: 'stone', pal: ['#8a8a7a', '#4a4a40', '#5ad0a8'], scale: 1.2, hp: 100, atk: { type: 'slam', dmg: 20, windup: 1.5, cd: 3.4 }, speed: 1, weak: 'core', armor: true, xp: 60, coins: 24, drops: [['ancient_shard', .7]] },
  ruinbat: { name: '유적 박쥐', arch: 'flyer', form: 'bat', pal: ['#4a5a5a', '#22302e', '#5ad0a8'], scale: 1.1, hp: 60, atk: { type: 'swoop', dmg: 18, windup: .9, cd: 2.5 }, speed: 3, weak: 'body', xp: 52, coins: 21, drops: [['ancient_shard', .4]], fly: true },
  cursedarmor: { name: '저주받은 갑옷', arch: 'golem', form: 'knight', pal: ['#5a6a6a', '#2a3434', '#a0ffd0'], scale: 1.1, hp: 110, atk: { type: 'slam', dmg: 22, windup: 1.2, cd: 3 }, speed: 1.4, weak: 'core', armor: true, xp: 64, coins: 26, drops: [['ancient_shard', .6], ['iron_scrap', .4]] },
  glowwisp: { name: '빛의 정령', arch: 'wisp', pal: ['#ffe0ff', '#c070e0', '#ffffff'], scale: 1.2, hp: 70, atk: { type: 'bolt', dmg: 20, windup: 1.0, cd: 2.6 }, speed: 2, weak: 'core', xp: 66, coins: 26, drops: [['spirit_dust', .7]], fly: true },
  shroomslime: { name: '버섯 슬라임', arch: 'slime', form: 'shroom', pal: ['#e06a8a', '#7a2a4a', '#fff0c0'], scale: 1.3, hp: 95, atk: { type: 'hop', dmg: 22, windup: 1.2, cd: 3 }, speed: 1.4, weak: 'core', xp: 68, coins: 27, drops: [['spirit_dust', .6], ['herb', .5]] },
  spiritmoth: { name: '정령 나방', arch: 'flyer', form: 'moth', pal: ['#c0a0ff', '#5a3a8a', '#ffe08a'], scale: 1.1, hp: 75, atk: { type: 'swoop', dmg: 21, windup: 1.0, cd: 2.6 }, speed: 2.6, weak: 'body', xp: 70, coins: 28, drops: [['spirit_dust', .6]], fly: true },
  drake: { name: '화룡 새끼', arch: 'dragon', form: 'drake', pal: ['#c0503a', '#6a2418', '#ffd060'], scale: .55, hp: 140, atk: { type: 'breath', dmg: 24, windup: 1.3, cd: 3.2 }, speed: 1.6, weak: 'head', xp: 90, coins: 34, drops: [['dragon_scale', .6], ['fire_ember', .5]] },
  lavalizard: { name: '용암 도마뱀', arch: 'beast', form: 'lizard', pal: ['#3a2a2a', '#1a1212', '#ff7a2a'], scale: 1.25, hp: 130, atk: { type: 'lunge', dmg: 26, windup: 1.0, cd: 2.6 }, speed: 2.2, weak: 'head', xp: 86, coins: 32, drops: [['fire_ember', .7], ['dragon_scale', .3]] },
  firebat: { name: '화염 박쥐', arch: 'flyer', form: 'bat', pal: ['#8a2a1a', '#3a1210', '#ffb040'], scale: 1.15, hp: 90, atk: { type: 'swoop', dmg: 24, windup: .85, cd: 2.4 }, speed: 3.2, weak: 'body', xp: 80, coins: 30, drops: [['fire_ember', .6]], fly: true },
  abysseye: { name: '심연의 눈', arch: 'horror', form: 'eye', pal: ['#3a2244', '#1a0f22', '#ff3a6a'], scale: .5, hp: 150, atk: { type: 'bolt', dmg: 28, windup: 1.0, cd: 2.6 }, speed: 1.6, weak: 'eye', xp: 110, coins: 40, drops: [['abyss_core', .6]], fly: true },
  shadewolf: { name: '그림자 늑대', arch: 'beast', form: 'wolf', pal: ['#2a2234', '#120e18', '#b06aff'], scale: 1.2, hp: 150, atk: { type: 'lunge', dmg: 30, windup: .85, cd: 2.3 }, speed: 3.4, weak: 'head', xp: 110, coins: 40, drops: [['abyss_core', .5]] },
  voidknight: { name: '공허 기사', arch: 'golem', form: 'knight', pal: ['#3a3048', '#1a1422', '#ff4a8a'], scale: 1.2, hp: 190, atk: { type: 'slam', dmg: 32, windup: 1.1, cd: 2.8 }, speed: 1.6, weak: 'core', armor: true, xp: 120, coins: 44, drops: [['abyss_core', .6], ['iron_scrap', .4]] },
};

// The nine bosses below are retired: they can no longer be met or fought. They stay so that old saves keep their record.
// The bosses of today are AWAKENED in bestiary.js.
export const BOSSES = {
  guardian: { name: 'FOREST GUARDIAN', ko: '숲의 수호자', arch: 'treant', pal: ['#5a4a34', '#2e2418', '#9fff6a', '#4a7a2a'], scale: 1, hp: 420, atkSet: ['slam', 'root', 'leafstorm'], weak: '가슴의 빛나는 심장 (나무 껍질 갑옷을 부숴야 노출)', xp: 260, coins: 160, drops: [['guardian_wood', 1], ['herb', 1]] },
  rex: { name: 'CANYON REX', ko: '협곡의 폭군', arch: 'beast', form: 'rex', pal: ['#5a8a3a', '#2a4a1e', '#e04a6a', '#c04040'], scale: 1, hp: 560, atkSet: ['lunge', 'roar', 'tailsweep'], weak: '머리 · 벌린 입 안', xp: 340, coins: 200, drops: [['rex_fang', 1], ['lizard_scale', 1]] },
  colossus: { name: 'RUST COLOSSUS', ko: '녹슨 거상', arch: 'golem', form: 'colossus', pal: ['#8a5a3a', '#4a2e1e', '#ffb040', '#c07a3a'], scale: 1, hp: 700, atkSet: ['slam', 'shot', 'steam'], weak: '가슴 장갑판 → 노출된 동력 핵', xp: 420, coins: 260, drops: [['colossus_gear', 1], ['iron_scrap', 1]] },
  roc: { name: 'STORM ROC', ko: '폭풍의 거조', arch: 'flyer', form: 'roc', pal: ['#4a5a7a', '#222a3e', '#ffe070', '#8ab0e0'], scale: 1, hp: 760, atkSet: ['swoop', 'gust', 'feathers'], weak: '머리 · 날개 관절', fly: true, xp: 480, coins: 300, drops: [['roc_plume', 1], ['wind_feather', 1]] },
  frostdragon: { name: 'FROST DRAGON', ko: '빙결룡', arch: 'dragon', form: 'frost', pal: ['#9ad0f0', '#3a6a9a', '#ffffff', '#5ad0ff'], scale: 1, hp: 900, atkSet: ['breath', 'lunge', 'icefall'], weak: '머리 · 가슴의 얼음 심장', xp: 560, coins: 340, drops: [['frost_heart', 1], ['frost_crystal', 1]] },
  stonebeast: { name: 'ANCIENT STONE BEAST', ko: '고대 석수', arch: 'golem', form: 'titan', pal: ['#8a8a74', '#44443a', '#5affc8', '#6a6a5a'], scale: 1, hp: 1050, atkSet: ['slam', 'quake', 'beam'], weak: '이마의 문양 · 등의 핵 (장갑 파괴 후)', xp: 640, coins: 380, drops: [['titan_core', 1], ['ancient_shard', 1]] },
  mothqueen: { name: 'SPIRIT MOTH QUEEN', ko: '정령 나방 여왕', arch: 'flyer', form: 'queen', pal: ['#b08aff', '#4a2a7a', '#ffe08a', '#ff8ad0'], scale: 1, hp: 1100, atkSet: ['swoop', 'dust', 'bolt'], weak: '빛나는 가슴 핵 · 날개 무늬', fly: true, xp: 720, coins: 420, drops: [['moth_silk', 1], ['spirit_dust', 1]] },
  legenddragon: { name: 'LEGENDARY DRAGON', ko: '전설의 화룡', arch: 'dragon', form: 'legend', pal: ['#b03a2a', '#4a1410', '#ffd040', '#ff7a3a'], scale: 1.15, hp: 1400, atkSet: ['breath', 'lunge', 'meteor'], weak: '머리 · 목의 역린', xp: 900, coins: 520, drops: [['dragon_heart', 1], ['dragon_scale', 1]] },
  abyssal: { name: 'ABYSSAL MONSTER', ko: '심연의 마수', arch: 'horror', form: 'abyssal', pal: ['#2a1a3a', '#0e0814', '#ff2a6a', '#8a3aff'], scale: 1, hp: 1700, atkSet: ['bolt', 'tentacle', 'void'], weak: '중앙의 거대한 눈 (촉수가 가림)', xp: 1200, coins: 700, drops: [['abyss_eye', 1], ['abyss_core', 1]] },
};

// ----- Regions (connected west→east) -----
export const REGIONS = [
  { id: 'village', name: 'FOREST VILLAGE', ko: '숲속 마을', req: 1, mons: [], boss: null, music: 'village', weather: 'motes', desc: '여정이 시작되는 평화로운 숲속 마을.' },
  { id: 'forest', name: 'EMERALD FOREST', ko: '에메랄드 숲', req: 1, mons: [], boss: 'ancienttreant', music: 'forest', weather: 'shafts', desc: '햇빛이 스며드는 울창한 숲과 작은 폭포.' },
  { id: 'bridge', name: 'WOODEN BRIDGE VALLEY', ko: '나무다리 협곡', req: 3, mons: ['thornrabbit', 'rockling', 'bluewisplet', 'cliffhawk'], boss: 'abandonedmayor', music: 'valley', weather: 'mist', desc: '깊은 협곡과 맑은 강, 흔들리는 현수교.' },
  { id: 'western', name: 'OLD WESTERN TOWN', ko: '서부 마을', req: 5, mons: ['marionette', 'rustywatcher', 'lanternghost', 'cliffhawk'], boss: 'solarcolossus', music: 'western', weather: 'dust', desc: '노을빛 목조 거리와 풍차, 광장의 마을.' },
  { id: 'cliff', name: 'MOUNTAIN CLIFF', ko: '바람의 절벽', req: 7, mons: [], boss: 'peaktitan', music: 'cliff', weather: 'wind', desc: '세찬 바람이 부는 좁은 절벽길.' },
  { id: 'snow', name: 'SNOWY FOREST', ko: '설원의 숲', req: 9, mons: [], boss: 'frostemperor', music: 'snow', weather: 'snow', desc: '눈 덮인 침엽수림과 얼어붙은 호수.' },
  { id: 'ruins', name: 'ANCIENT RUINS', ko: '고대 유적', req: 12, mons: [], boss: 'eternalsentinel', music: 'ruins', weather: 'motes', desc: '무너진 기둥과 숨겨진 방의 석조 유적.' },
  { id: 'magic', name: 'MAGICAL FOREST', ko: '마법의 숲', req: 15, mons: [], boss: 'crystalqueen', music: 'magic', weather: 'fireflies', desc: '빛나는 식물과 신비한 안개의 숲.' },
  { id: 'dragon', name: 'DRAGON VALLEY', ko: '용의 협곡', req: 18, mons: [], boss: 'vorath', music: 'dragon', weather: 'embers', desc: '용의 발톱 자국이 새겨진 거대한 화염 협곡.' },
  { id: 'abyss', name: 'DARK ABYSS', ko: '어둠의 심연', req: 22, mons: [], boss: 'abyssalking', music: 'abyss', weather: 'ash', desc: '기괴한 구조물이 떠 있는 최후의 도전 지역.' },
  { id: 'arena', name: 'LEGENDARY ARENA', ko: '전설의 투기장', req: 25, mons: [], boss: null, tier: 10, music: 'arena', weather: 'motes', desc: '심연 너머 하늘에 떠 있는 투기장. 전설로만 남은 것들이 도전자를 기다린다.' },
  // side regions: reached through a gate in their parent region, outside the west→east road (existing progress is untouched)
  { id: 'hollow', name: 'OLD WOODEN VILLAGE', ko: '버려진 나무 마을', req: 2, mons: [], boss: null, side: 'village', tier: 1.5, music: 'hollow', weather: 'mist', desc: '주민이 사라진 마을. 빈 무대 위에서 아직 무언가가 움직인다.' },
  { id: 'plains', name: 'SUNSET PLAINS', ko: '석양의 평원', req: 6, mons: [], boss: null, side: 'western', tier: 3.5, music: 'plains', weather: 'dust', desc: '해가 지지 않는 황금빛 평원. 지평선에 거대한 석상이 서 있다.' },
];
export const regionById = id => REGIONS.find(r => r.id === id);
export const regionIndex = id => REGIONS.findIndex(r => r.id === id);
export const regionTier = id => { const r = regionById(id); return r && r.tier !== undefined ? r.tier : Math.max(0, regionIndex(id)); };
// A road opens when the boss of the region is beaten; a save that beat the retired boss there keeps the road it had opened.
export const RETIRED = { forest: 'guardian', bridge: 'rex', western: 'colossus', cliff: 'roc', snow: 'frostdragon', ruins: 'stonebeast', magic: 'mothqueen', dragon: 'legenddragon', abyss: 'abyssal' };
export const gateOpen = (s, r) => !r.boss || s.bosses.includes(r.boss) || s.bosses.includes(RETIRED[r.id]);
export const MASTERS = REGIONS.filter(r => r.boss).map(r => r.boss); // the nine bosses that hold a road

// ----- NPC looks & lines -----
// look: skin, hair, hairStyle, main, sec, pants, hat, hatColor, beard, apron
export const NPCS = {
  elder: { name: '촌장 오르웬', look: { skin: '#f0c8a0', hair: '#d8d8d0', hairStyle: 'bald', main: '#5a4a7a', sec: '#c8a860', pants: '#3a3040', beard: '#e8e8e0' }, role: 'quest', lines: ['젊은 투척가여, 이 세계에는 아직 이름 없는 전설이 잠들어 있다네.', '칼은 거짓말을 하지 않아. 각도와 힘, 그리고 회전… 모두 네 손이 정하는 것이지.'] },
  merchant: { name: '무기상 베른', look: { skin: '#e8b890', hair: '#4a2e1e', hairStyle: 'short', main: '#7a3a2a', sec: '#d8c090', pants: '#3a2a20', apron: '#8a6a4a', beard: '#4a2e1e' }, role: 'shop', lines: ['어서 오게! 좋은 칼은 좋은 투척가를 알아보지.'] },
  smith: { name: '대장장이 하르가', look: { skin: '#d8a070', hair: '#8a3a1a', hairStyle: 'spiky', main: '#4a4a4a', sec: '#8a6a4a', pants: '#2a2a2a', apron: '#5a3a22' }, role: 'craft', lines: ['재료만 가져오면 무엇이든 벼려주지. 망치 소리가 그립군.'] },
  innkeeper: { name: '여관 주인 리아', look: { skin: '#f4d0b0', hair: '#c06a3a', hairStyle: 'long', main: '#a04a4a', sec: '#f0e0c8', pants: '#5a3a3a', apron: '#f0ece0' }, role: 'inn', lines: ['푹 쉬어가요. 따뜻한 수프와 침대가 준비되어 있어요.'] },
  trainer: { name: '훈련 교관 카즈', look: { skin: '#c89070', hair: '#2a2a2a', hairStyle: 'short', main: '#3a4a5a', sec: '#b0a070', pants: '#2a2e34', hat: 'bandana', hatColor: '#a03a2a' }, role: 'range', lines: ['표적 앞에 서라. 실력은 자동으로 늘지 않는다. 오직 던진 만큼 는다.'] },
  villager1: { name: '마을 아이 토토', look: { skin: '#f4d0b0', hair: '#e0b050', hairStyle: 'spiky', main: '#4a7ab0', sec: '#f0f0f0', pants: '#5a4a3a', small: true }, role: 'quest', lines: ['나도 커서 너처럼 칼 잘 던질 거야!'] },
  villager2: { name: '농부 마르타', look: { skin: '#e8b890', hair: '#6a4a2a', hairStyle: 'long', main: '#8a7a4a', sec: '#e0d0b0', pants: '#4a3a2a', hat: 'feather', hatColor: '#c0a060' }, role: 'quest', lines: ['가시토끼들이 밭을 다 파헤쳐 놓았어요.'] },
  hunter: { name: '사냥꾼 로덴', look: { skin: '#d8a880', hair: '#3a2a1a', hairStyle: 'short', main: '#4a5a2a', sec: '#8a6a3a', pants: '#3a3020', hat: 'hood', hatColor: '#3e4a2a' }, role: 'quest', lines: ['고대 트렌트… 첫 번째 나무가 잠들지 못하고 있어. 껍질 문 안쪽의 빛을 노려.'] },
  guide_bridge: { name: '뱃사공 넬', look: { skin: '#e0b088', hair: '#2a3a5a', hairStyle: 'ponytail', main: '#3a6a8a', sec: '#e0d8c0', pants: '#3a3a3a' }, role: 'quest', lines: ['다리를 건널 땐 강바람을 조심해요. 칼도 바람을 탄답니다.'] },
  sheriff: { name: '보안관 그레이', look: { skin: '#d8a078', hair: '#8a8a8a', hairStyle: 'short', main: '#6a4a2a', sec: '#d8c070', pants: '#3a3a4a', hat: 'cowboy', hatColor: '#5a3a22', beard: '#8a8a8a' }, role: 'quest', lines: ['평원에 태양의 거상이 일어선 뒤로 해가 지질 않아. 장사가 말이 아니야.'] },
  saloon: { name: '바텐더 루비', look: { skin: '#f0c8a8', hair: '#8a1a2a', hairStyle: 'long', main: '#7a1a2a', sec: '#f0e0c0', pants: '#2a1a1a' }, role: 'shop', lines: ['서부 최고의 칼과 모자를 팔고 있지.'] },
  climber: { name: '등반가 시온', look: { skin: '#e0b090', hair: '#e0e0e0', hairStyle: 'ponytail', main: '#a05a2a', sec: '#3a3a3a', pants: '#4a4034' }, role: 'quest', lines: ['여기선 바람이 칼을 몇 미터씩 밀어내. 바람 표시를 꼭 봐.'] },
  snowsage: { name: '설원의 현자 이나', look: { skin: '#f4e0d0', hair: '#f0f4ff', hairStyle: 'long', main: '#e0eaf4', sec: '#5a8ab0', pants: '#4a5a6a', hat: 'hood', hatColor: '#d0dce8' }, role: 'quest', lines: ['서리 황제의 왕좌는 녹지 않아요. 얼음 봉인 안쪽의 청옥이 약점이에요.'] },
  scholar: { name: '학자 테오', look: { skin: '#e8c0a0', hair: '#5a3a2a', hairStyle: 'short', main: '#4a6a5a', sec: '#c8b070', pants: '#3a3a30' }, role: 'quest', lines: ['영원의 감시자는 고대인이 만든 별 세는 기계예요. 관측 렌즈를 보세요.'] },
  fairy: { name: '숲의 요정 루미', look: { skin: '#fff0f8', hair: '#c0a0ff', hairStyle: 'long', main: '#e0c0ff', sec: '#ffffff', pants: '#a080d0', small: true }, role: 'quest', lines: ['여왕님이 수정 속에 갇혀 슬퍼하고 있어. 드레스가 깨질 때 심장을 노려.'] },
  dragonknight: { name: '용기사 바르크', look: { skin: '#c88a60', hair: '#2a1a1a', hairStyle: 'spiky', main: '#6a1a1a', sec: '#c0a050', pants: '#2a1a1a', beard: '#2a1a1a' }, role: 'quest', lines: ['고룡 보라스… 내 창은 닿지 않았지만 너의 칼이라면.'] },
  wanderer: { name: '심연의 방랑자', look: { skin: '#c8b8d8', hair: '#1a1a2a', hairStyle: 'long', main: '#2a2238', sec: '#8a5ad0', pants: '#1a1622', hat: 'hood', hatColor: '#2a2238' }, role: 'quest', lines: ['여기까지 온 자는 처음이군. 심연의 왕을 잠재워 다오.'] },
  // people who appear only through the story (js/story.js decides where and when)
  grandma: { name: '할머니', look: { skin: '#ecc8a4', hair: '#e4e0d8', hairStyle: 'ponytail', main: '#7a5a6a', sec: '#d8c8a8', pants: '#4a3c3c', apron: '#e8dcc0' }, role: 'story', lines: [''] },
  hasul: { name: '하슬', look: { skin: '#e4b48c', hair: '#3a2a3a', hairStyle: 'short', main: '#5a4a78', sec: '#d8b070', pants: '#3a3444', cape: '#4a3a5e' }, role: 'story', lines: [''] },
  miru: { name: '미루', look: { skin: '#f0c8a4', hair: '#3a2a3a', hairStyle: 'spiky', main: '#e0c050', sec: '#f4ecd8', pants: '#5a5a7a', small: true }, role: 'story', lines: [''] },
  girl: { name: '평원의 손녀', look: { skin: '#e0a878', hair: '#4a2a1a', hairStyle: 'ponytail', main: '#c8694a', sec: '#f0dcb0', pants: '#6a4a34', small: true }, role: 'story', lines: [''] },
  daughter: { name: '노인의 딸', look: { skin: '#d89c6c', hair: '#4a2a1a', hairStyle: 'long', main: '#8a6a4a', sec: '#e0c898', pants: '#4a3a2c' }, role: 'story', lines: [''] },
  zasta: { name: '자스타나케스', look: { skin: '#d8a880', hair: '#16161c', hairStyle: 'long', main: '#3a3a52', sec: '#e0c060', pants: '#22222e', cape: '#1c1c30' }, role: 'story', lines: [''] },
};

// ----- Quests -----
// obj types: kill(mon,count) | killAny(region,count) | boss(id) | perfect(count) | distHit(dist) | explore(region) | chest(count) | collect(mat,count) | talk(npc) | mode(mode)
export const QUESTS = [
  { id: 'm1', main: true, giver: 'elder', title: '첫 번째 투척', desc: '훈련 교관 카즈에게 가서 훈련장에서 표적을 맞혀보자.', obj: { type: 'mode', mode: 'classic' }, rw: { xp: 40, coins: 60 } },
  { id: 'm2', main: true, giver: 'elder', req: 'm1', title: '숲의 이상한 기운', desc: '에메랄드 숲의 몬스터를 처치해 제단을 깨우고, 고대 트렌트를 쓰러뜨려라.', obj: { type: 'boss', id: 'ancienttreant' }, rw: { xp: 150, coins: 150, mat: ['herb', 3] } },
  { id: 'm3', main: true, giver: 'guide_bridge', req: 'm2', title: '아무도 없는 마을', desc: '숲속 마을의 문 너머 버려진 나무 마을로 가서, 협곡 길을 막은 버려진 시장을 쓰러뜨려라.', obj: { type: 'boss', id: 'abandonedmayor' }, rw: { xp: 200, coins: 200 } },
  { id: 'm4', main: true, giver: 'sheriff', req: 'm3', title: '지지 않는 해', desc: '서부 마을의 문 너머 석양의 평원으로 가서 태양의 거상을 멈춰라.', obj: { type: 'boss', id: 'solarcolossus' }, rw: { xp: 260, coins: 260, title: 'gunslinger' } },
  { id: 'm5', main: true, giver: 'climber', req: 'm4', title: '산이 된 거인', desc: '바람의 절벽 제단에서 봉우리의 거신을 쓰러뜨려라.', obj: { type: 'boss', id: 'peaktitan' }, rw: { xp: 300, coins: 300 } },
  { id: 'm6', main: true, giver: 'snowsage', req: 'm5', title: '얼어붙은 심장', desc: '설원의 제단에서 서리 황제를 쓰러뜨려라.', obj: { type: 'boss', id: 'frostemperor' }, rw: { xp: 340, coins: 340 } },
  { id: 'm7', main: true, giver: 'scholar', req: 'm6', title: '별을 세는 기계', desc: '고대 유적의 제단에서 영원의 감시자를 쓰러뜨려라.', obj: { type: 'boss', id: 'eternalsentinel' }, rw: { xp: 380, coins: 380 } },
  { id: 'm8', main: true, giver: 'fairy', req: 'm7', title: '슬픈 여왕', desc: '마법의 숲 제단에 갇힌 수정 여왕을 해방하라.', obj: { type: 'boss', id: 'crystalqueen' }, rw: { xp: 420, coins: 420 } },
  { id: 'm9', main: true, giver: 'dragonknight', req: 'm8', title: '용의 협곡', desc: '용의 협곡 제단에서 고룡 보라스에게 도전하라.', obj: { type: 'boss', id: 'vorath' }, rw: { xp: 500, coins: 500, title: 'dragonslayer' } },
  { id: 'm10', main: true, giver: 'wanderer', req: 'm9', title: '심연의 끝', desc: '심연의 왕을 쓰러뜨리고 전설이 되어라.', obj: { type: 'boss', id: 'abyssalking' }, rw: { xp: 800, coins: 1000, title: 'legend' } },
  { id: 's1', giver: 'villager2', title: '밭을 망치는 토끼', desc: '에메랄드 숲의 가시토끼 3마리를 처치하자.', obj: { type: 'kill', mon: 'thornrabbit', count: 3 }, rw: { xp: 50, coins: 60 } },
  { id: 's2', giver: 'villager1', title: '완벽한 한 방', desc: 'PERFECT 명중을 3번 달성하자.', obj: { type: 'perfect', count: 3 }, rw: { xp: 50, coins: 50, hat: 'feather' } },
  { id: 's3', giver: 'hunter', title: '약초 채집', desc: '숲의 약초 5개를 모으자.', obj: { type: 'collect', mat: 'herb', count: 5 }, rw: { xp: 40, coins: 80 } },
  { id: 's4', giver: 'trainer', title: '12미터의 벽', desc: '12m 이상 거리에서 명중시키자.', obj: { type: 'distHit', dist: 12 }, rw: { xp: 60, coins: 80 } },
  { id: 's5', giver: 'guide_bridge', title: '강변의 보물', desc: '보물 상자 3개를 찾자.', obj: { type: 'chest', count: 3 }, rw: { xp: 70, coins: 120 } },
  { id: 's6', giver: 'sheriff', title: '고철 수거', desc: '녹슨 감시자 3마리를 처치하자.', obj: { type: 'kill', mon: 'rustywatcher', count: 3 }, rw: { xp: 90, coins: 140, mat: ['iron_scrap', 2] } },
  { id: 's7', giver: 'saloon', title: '서부의 명사수', desc: '25m 이상 거리에서 명중시키자.', obj: { type: 'distHit', dist: 25 }, rw: { xp: 120, coins: 180, hat: 'cowboy' } },
  { id: 's8', giver: 'climber', title: '바람 깃털', desc: '바람 깃털 6개를 모으자.', obj: { type: 'collect', mat: 'wind_feather', count: 6 }, rw: { xp: 120, coins: 160 } },
  { id: 's9', giver: 'snowsage', title: '설원 탐사', desc: '설원의 숲을 탐험하고 몬스터 5마리를 처치하자.', obj: { type: 'killAny', region: 'snow', count: 5 }, rw: { xp: 150, coins: 200 } },
  { id: 's10', giver: 'scholar', title: '숨겨진 방', desc: '유적의 숨겨진 방을 찾아라.', obj: { type: 'flag', flag: 'secret_ruins' }, rw: { xp: 200, coins: 250, mat: ['ancient_shard', 3] } },
  { id: 's11', giver: 'fairy', title: '정령의 빛', desc: 'PERFECT 명중을 15번 달성하자.', obj: { type: 'perfect', count: 15 }, rw: { xp: 220, coins: 260 } },
  { id: 's12', giver: 'dragonknight', title: '50미터의 전설', desc: '50m 이상 거리에서 명중시키자.', obj: { type: 'distHit', dist: 50 }, rw: { xp: 300, coins: 400 } },
  { id: 's13', giver: 'trainer', title: '도전자', desc: '챌린지 모드 LEVEL 10을 클리어하자.', obj: { type: 'challenge', level: 10 }, rw: { xp: 200, coins: 300 } },
];

export const TITLES = {
  novice: '견습 투척가', sharpshooter: '명사수', gunslinger: '서부의 칼잡이', explorer: '세계의 탐험가', dragonslayer: '용 사냥꾼', legend: '전설의 투척가', perfectionist: '완벽주의자', collector: '칼 수집가', hunter: '몬스터 헌터', farshot: '원거리의 귀재', combomaster: '연속의 달인', flow: '흐름을 탄 자', forgemaster: '전설의 대장장이',
};
export const ACHIEVEMENTS = [
  { id: 'firstkill', name: '첫 사냥', desc: '몬스터를 처음 처치', check: s => totalKills(s) >= 1, title: null },
  { id: 'kills50', name: '몬스터 헌터', desc: '몬스터 50마리 처치', check: s => totalKills(s) >= 50, title: 'hunter' },
  { id: 'perfect10', name: '정밀함', desc: 'PERFECT 10회', check: s => s.stats.perfects >= 10, title: 'sharpshooter' },
  { id: 'perfect50', name: '완벽주의자', desc: 'PERFECT 50회', check: s => s.stats.perfects >= 50, title: 'perfectionist' },
  { id: 'dist35', name: '원거리 사수', desc: '35m 명중', check: s => s.stats.bestDist >= 35, title: null },
  { id: 'dist75', name: '원거리의 귀재', desc: '75m 명중', check: s => s.stats.bestDist >= 75, title: 'farshot' },
  { id: 'regions', name: '세계의 탐험가', desc: '10개 지역 발견', check: s => s.discovered.length >= 10, title: 'explorer' },
  { id: 'knives5', name: '수집가', desc: '칼 5종 보유', check: s => s.knives.length >= 5, title: 'collector' },
  { id: 'boss3', name: '보스 사냥', desc: '보스 3체 처치', check: s => s.bosses.length >= 3, title: null },
  { id: 'allboss', name: '전설', desc: '길을 막는 보스 9체 모두 처치', check: s => MASTERS.every(b => s.bosses.includes(b)), title: 'legend' },
  { id: 'combo10', name: '연속의 달인', desc: '10 HIT COMBO 달성', check: s => (s.stats.bestCombo || 0) >= 10, title: 'combomaster' },
  { id: 'pcombo3', name: '완벽한 흐름', desc: '3 PERFECT COMBO 달성', check: s => (s.stats.bestPerfectCombo || 0) >= 3, title: 'flow' },
  { id: 'enh5', name: '대장장이의 친구', desc: '무기를 +5까지 강화', check: s => Math.max(0, ...Object.values(s.enh || {})) >= 5, title: null },
  { id: 'enh10', name: '전설의 칼날', desc: '무기를 +10까지 강화', check: s => Math.max(0, ...Object.values(s.enh || {})) >= 10, title: 'forgemaster' },
  { id: 'stage30', name: '모든 단계 정복', desc: '챌린지 30단계 클리어', check: s => s.challenge >= 30, title: null },
];
function totalKills(s) { return Object.values(s.kills).reduce((a, b) => a + b, 0); }

export const DISTANCES = [3, 5, 8, 12, 16, 20, 25, 35, 50, 75];

export const MODES = [
  { id: 'classic', name: 'CLASSIC', ko: '클래식', desc: '거리가 점점 늘어나는 10회 투척. 점수 합계.' },
  { id: 'distance', name: 'DISTANCE', ko: '거리', desc: '명중할 때마다 다음 거리로. 첫 실패에서 종료.' },
  { id: 'accuracy', name: 'ACCURACY', ko: '정확도', desc: '8m 고정 거리, 10회. 과녁 중심일수록 고득점.' },
  { id: 'challenge', name: 'CHALLENGE', ko: '챌린지', desc: 'LEVEL 1–30 단계별 도전 과제.' },
  { id: 'boss', name: 'BOSS CHALLENGE', ko: '보스 챌린지', desc: '처치한 보스에게 재도전. 최단 시간 기록.' },
  { id: 'timeattack', name: 'TIME ATTACK', ko: '타임 어택', desc: '60초 동안 최대한 많이 명중.' },
  { id: 'moving', name: 'MOVING TARGET', ko: '움직이는 표적', desc: '움직이는 표적 10회 투척.' },
  { id: 'survival', name: 'SURVIVAL', ko: '서바이벌', desc: '목숨 3개. 점점 멀어지고 작아지는 표적.' },
  { id: 'precision', name: 'PRECISION MASTER', ko: '정밀 마스터', desc: '예상 궤적 없음. 작은 표적과 바람.' },
  { id: 'endless', name: 'ENDLESS', ko: '엔드리스', desc: '칼 10자루로 시작. 명중하면 칼을 돌려받는다.' },
];
export const TIER_NAMES = ['BEGINNER', 'NORMAL', 'ADVANCED', 'EXPERT', 'MASTER', 'LEGENDARY'];
// ----- Accessories (only some have abilities) -----
export const ACCESSORIES = [
  { id: 'none', name: '없음', how: { start: true } },
  { id: 'band', name: '가죽 손목띠', how: { shop: 90 }, desc: '튼튼한 가죽 손목띠. 특별한 능력은 없다.' },
  { id: 'silver', name: '은반지', how: { shop: 240 }, desc: '은은하게 빛나는 반지. 특별한 능력은 없다.' },
  { id: 'precision', name: '정밀의 반지', how: { craft: { ancient_shard: 3, river_pearl: 2 }, coins: 450 }, ability: 'precision' },
  { id: 'emblem', name: '용의 문장', how: { craft: { dragon_scale: 3, rex_fang: 1 }, coins: 700 }, ability: 'emblem' },
  { id: 'bracelet', name: '콤보 팔찌', how: { craft: { wolf_fang: 4, wind_feather: 3 }, coins: 300 }, ability: 'combo' },
  { id: 'amulet', name: '불사조 부적', how: { craft: { fire_ember: 4, moth_silk: 1 }, coins: 800 }, ability: 'amulet' },
];
// Every ability states its trigger, duration, cooldown, effect, scope, chance and limits. None of them aims, auto-hits or changes a grade.
export const ABILITIES = {
  sunder: { name: '고대의 균열', trigger: '장갑 부위에 GOOD 이상 명중', duration: '즉시', cooldown: '없음', effect: '장갑을 2칸씩 파괴', scope: '전투', chance: '100%', limit: '장갑이 없는 적에는 효과 없음' },
  rage: { name: '용의 분노', trigger: '적의 체력이 40% 미만일 때 명중', duration: '조건 충족 동안', cooldown: '없음', effect: '피해 +30%', scope: '전투', chance: '100%', limit: '체력이 40% 이상인 적에는 효과 없음' },
  starlight: { name: '별의 인도', trigger: '보스의 약점이 노출된 동안 명중', duration: '약점 노출 동안', cooldown: '없음', effect: '피해 +35%', scope: '보스전', chance: '100%', limit: '약점 노출 중이 아니면 효과 없음' },
  chain: { name: '연쇄 번개', trigger: '연속 3회 명중 시 (3번째 명중)', duration: '즉시', cooldown: '6초', effect: '그 명중의 피해 +40%', scope: '전투', chance: '100% (조건 충족 시)', limit: '명중 판정·위치는 바꾸지 않음' },
  blaze: { name: '불사조의 불꽃', trigger: '보스에게 GREAT 또는 PERFECT 명중', duration: '4초', cooldown: '8초', effect: '화상: 매초 공격력의 15% 피해 (총 4회)', scope: '보스전', chance: '100%', limit: '일반 몬스터에는 발동하지 않음' },
  chill: { name: '서리 물림', trigger: 'PERFECT 명중', duration: '3초', cooldown: '10초', effect: '적의 동작·투사체 속도 30% 감소', scope: '전투', chance: '100%', limit: '명중 판정과 피해량은 바뀌지 않음' },
  reap: { name: '영혼 수확', trigger: 'PERFECT 명중', duration: '전투 종료까지', cooldown: '없음', effect: '전투 승리 시 PERFECT 1회당 코인 +6', scope: '전투', chance: '100%', limit: '전투당 최대 +60 코인' },
  dragonbane: { name: '용 사냥', trigger: '항상 (패시브)', duration: '상시', cooldown: '없음', effect: '보스와 용족에게 주는 피해 +25%', scope: '보스·용족', chance: '100%', limit: '그 외 몬스터에는 효과 없음' },
  precision: { name: '정밀', trigger: 'PERFECT 명중', duration: '즉시', cooldown: '없음', effect: '그 명중의 피해 +15%', scope: '전투', chance: '100%', limit: '판정 등급은 바꾸지 않음' },
  emblem: { name: '용의 가호', trigger: '보스전 중 피격', duration: '보스전 동안', cooldown: '없음', effect: '받는 피해 15% 감소', scope: '보스전', chance: '100%', limit: '일반 전투에는 효과 없음' },
  combo: { name: '콤보 증폭', trigger: '연속 명중 (콤보 2 이상)', duration: '콤보 유지 동안', cooldown: '없음', effect: '콤보 보너스 경험치·점수 ×1.5', scope: '전투·훈련장', chance: '100%', limit: '명중 판정에는 영향 없음' },
  amulet: { name: '재탄생', trigger: '체력이 0이 되는 피해를 받을 때', duration: '즉시', cooldown: '전투당 1회', effect: '체력 1로 버팀 + 1.2초 무적', scope: '전투', chance: '100%', limit: '전투당 1회만' },
};
// ----- Blacksmith enhancement -----
export const ENH_RATE = [95, 90, 85, 75, 65, 55, 40, 30, 20, 10];
export const ENH_ATK = [0, 6, 12, 18, 25, 35, 43, 55, 65, 80, 100]; // % attack bonus at +0..+10
export const enhCost = L => ({ coins: Math.round(60 * Math.pow(L + 1, 1.7)), stones: 1 + Math.floor(L / 2) });
// PART 37 — the forge draws from a fixed sequence per save and knife: the n-th attempt on a knife always rolls the same numbers,
// so reloading, restoring a backup or mashing skip can never produce a second draw for the same attempt.
// failure outcome weights for a try from level L: keep / down / destroy (before protection)
export const enhFail = L => L < 3 ? { keep: 1, down: 0, destroy: 0 } : L < 6 ? { keep: .6, down: .4, destroy: 0 } : { keep: 0, down: .7, destroy: .3 };
export const FORGE_SHOP = [['forge_stone', 40], ['lucky_stone', 150], ['safe_scroll', 250], ['prot_stone', 300], ['guard_scroll', 600]];

// ----- 30 hand-designed challenge stages -----
// shape: board shape; tilt: degrees the board leans back; h: target height offset; wind: number or per-throw list (shown before each throw);
// mov: vertical sway speed; obs: obstacles {x (fraction of distance), y0, y1}; rule: extra clear rule.
export const STAGES = [
  { name: 'BASIC TRAINING', ko: '기본 훈련', region: 'village', skill: '넓은 훈련장, 가까운 표적. 정면 투척의 기본.', dist: 4, R: .62, throws: 6, need: 2 },
  { name: 'ANGLED TARGET', ko: '각도 표적', region: 'village', skill: '높이 걸린 표적. 1단계보다 높은 궤적이 필요.', dist: 5, R: .55, h: 1.3, throws: 6, need: 2 },
  { name: 'DISTANCE CHALLENGE', ko: '거리 도전', region: 'forest', skill: '12m 숲길. 장거리 회전 타이밍 연습.', dist: 12, R: .58, throws: 7, need: 2 },
  { name: 'WIND TRIAL', ko: '바람 시련', region: 'bridge', skill: '협곡의 맞바람 3m/s. 바람을 읽어라.', dist: 8, R: .55, wind: -3, throws: 7, need: 2 },
  { name: 'PRECISION TEST', ko: '정밀 시험', region: 'village', skill: '작은 표적, 중앙(8점 이상)만 인정.', dist: 6, R: .4, rule: 'center', throws: 6, need: 2 },
  { name: 'HIGH PERCH', ko: '높은 횃대', region: 'cliff', skill: '절벽 위 높은 표적. 위로 던져 올리기.', dist: 8, R: .55, h: 2.6, throws: 6, need: 2 },
  { name: 'LOW CEILING', ko: '낮은 천장', region: 'forest', skill: '가로 막대 아래로 낮고 빠르게.', dist: 10, R: .55, obs: [{ x: .5, y0: 2.6, y1: 3.2 }], throws: 7, need: 2 },
  { name: 'TAILWIND', ko: '뒷바람', region: 'western', skill: '등 뒤에서 부는 4m/s 바람. 힘을 아껴라.', dist: 16, R: .58, wind: 4, throws: 7, need: 2 },
  { name: 'SWINGING TARGET', ko: '흔들리는 표적', region: 'village', skill: '위아래로 움직이는 표적. 타이밍을 맞춰라.', dist: 8, R: .55, mov: .8, throws: 7, need: 3 },
  { name: 'OVER THE WALL', ko: '벽 넘기', region: 'ruins', skill: '2.4m 벽 너머의 표적. 높은 포물선.', dist: 10, R: .58, obs: [{ x: .5, y0: 0, y1: 2.4 }], throws: 7, need: 3 },
  { name: 'TILTED BOARD', ko: '기울어진 판', region: 'snow', skill: '뒤로 35° 기운 표적. 진입 각도를 바꿔야 한다.', dist: 8, R: .58, tilt: 35, throws: 6, need: 2 },
  { name: 'CANYON GAP', ko: '협곡 건너기', region: 'bridge', skill: '20m 협곡 너머, 약한 맞바람.', dist: 20, R: .58, wind: -1.5, throws: 7, need: 2 },
  { name: 'CONSISTENCY', ko: '연속 명중', region: 'village', skill: '3회 연속 명중해야 클리어.', dist: 8, R: .55, rule: 'streak', throws: 9, need: 3 },
  { name: 'GUSTY RIDGE', ko: '돌풍 능선', region: 'cliff', skill: '투척마다 바뀌는 돌풍 (던지기 전에 표시).', dist: 12, R: .58, wind: [3, -2, 5, -4, 2, -5, 4], throws: 7, need: 3 },
  { name: 'NARROW SLOT', ko: '좁은 틈', region: 'ruins', skill: '벽과 들보 사이 틈으로 꿰뚫기.', dist: 10, R: .58, obs: [{ x: .5, y0: 0, y1: 1.7 }, { x: .5, y0: 3.3, y1: 3.9 }], throws: 7, need: 2 },
  { name: 'BLIND THROW', ko: '감각 투척', region: 'magic', skill: '예상 궤적 없음. 감각으로 던져라.', dist: 10, R: .58, rule: 'noPreview', throws: 7, need: 3 },
  { name: 'FROST LAKE', ko: '얼어붙은 호수', region: 'snow', skill: '25m 호수 너머, 맞바람 2m/s.', dist: 25, R: .55, wind: -2, throws: 7, need: 2 },
  { name: 'DUSK MOVER', ko: '노을의 표적', region: 'western', skill: '12m에서 빠르게 움직이는 표적.', dist: 12, R: .55, mov: 1.1, throws: 7, need: 3 },
  { name: 'GREAT ONLY', ko: '우수 판정', region: 'village', skill: 'GREAT 이상 판정만 인정.', dist: 8, R: .55, rule: 'great', throws: 8, need: 3 },
  { name: 'HIGH WIND BRIDGE', ko: '강풍의 다리', region: 'bridge', skill: '뒷바람 6m/s의 다리 위 16m.', dist: 16, R: .58, wind: 6, throws: 7, need: 2 },
  { name: 'FALLING LEAVES', ko: '낙엽 속 표적', region: 'forest', skill: '20m에서 천천히 흔들리는 작은 표적.', dist: 20, R: .48, mov: .7, throws: 7, need: 2 },
  { name: 'FORTRESS', ko: '요새', region: 'ruins', skill: '3.5m 성벽 너머 25m.', dist: 25, R: .58, obs: [{ x: .48, y0: 0, y1: 3.5 }], throws: 7, need: 2 },
  { name: 'SMALL ORB', ko: '작은 구슬', region: 'magic', skill: '반지름 28cm의 작은 표적.', dist: 12, R: .28, throws: 8, need: 2 },
  { name: 'LAVA GAP', ko: '용암 협곡', region: 'dragon', skill: '35m 용암 너머, 뒷바람.', dist: 35, R: .6, wind: 2, throws: 8, need: 2 },
  { name: 'PERFECT FORM', ko: '완벽한 자세', region: 'village', skill: 'PERFECT 판정만 인정.', dist: 8, R: .58, rule: 'perfect', throws: 10, need: 2 },
  { name: 'STORM PEAK', ko: '폭풍 정상', region: 'cliff', skill: '35m, 투척마다 거센 돌풍.', dist: 35, R: .62, wind: [-4, 5, -3, 6, -5, 4, -2, 5], throws: 8, need: 2 },
  { name: 'ABYSS MOVER', ko: '심연의 표적', region: 'abyss', skill: '궤적 없이 움직이는 25m 표적.', dist: 25, R: .52, mov: 1.0, rule: 'noPreview', throws: 8, need: 2 },
  { name: 'THREADING', ko: '바늘 꿰기', region: 'ruins', skill: '20m 앞 틈새를 지나 기운 표적까지.', dist: 20, R: .6, tilt: 20, obs: [{ x: .5, y0: 0, y1: 2.0 }, { x: .5, y0: 4.2, y1: 4.8 }], throws: 8, need: 2 },
  { name: "DRAGON'S REACH", ko: '용의 사거리', region: 'dragon', skill: '50m 장거리 단 한 번의 명중.', dist: 50, R: .65, throws: 9, need: 1 },
  { name: 'LEGEND', ko: '전설', region: 'cliff', skill: '75m, 바람, 전설의 한 투척.', dist: 75, R: .75, wind: 1.5, throws: 10, need: 1 },
];
export function challengeLevel(n) {
  const S = STAGES[Math.max(1, Math.min(30, n)) - 1];
  const w = Array.isArray(S.wind) ? Math.max(...S.wind.map(Math.abs)) : Math.abs(S.wind || 0);
  return { n, ...S, tier: TIER_NAMES[Math.floor((n - 1) / 5)], radius: S.R, wind: w, windSeq: S.wind || 0, moving: S.mov || 0, obstacle: !!(S.obs && S.obs.length), height: S.h || 0 };
}
function _oldChallengeLevel(n) {
  const tier = Math.floor((n - 1) / 5);
  const di = Math.min(9, Math.floor((n - 1) / 3));
  return {
    n, tier: TIER_NAMES[tier], dist: DISTANCES[di], radius: Math.max(0.22, 0.6 - n * 0.013),
    wind: n <= 3 ? 0 : Math.min(9, (n - 3) * 0.38), moving: n >= 9 ? Math.min(1.6, 0.4 + (n - 9) * 0.06) : 0,
    obstacle: n >= 14, throws: Math.max(4, 9 - Math.floor(n / 6)), need: Math.min(5, 2 + Math.floor(n / 8)), height: n >= 18 ? (n % 2 ? 1.4 : -0.3) : 0,
  };
}

/* Balance pass (after the time-to-ending study): a gentler XP curve (Lv22 needs ~13.6k XP instead of ~22.3k) so the story path needs
   only light grinding, HP grows faster, the hero's own level adds knife power, and boss hits scale more gently with boss HP. */
export const xpForLevel = L => Math.round(40 + 17 * Math.pow(L, 1.45));
export const maxHpFor = L => 100 + (L - 1) * 14;
export const FIELD_XP_MUL = 1.25; // field monsters give 25% more XP than their table value
export const levelAtkMul = L => 1 + .025 * (Math.max(1, L) - 1); // +2.5% knife power per level (Lv22: +52.5%)
export const bossHitBase = hp => Math.round(8 + hp / 70); // damage of a 1.0x boss hit (abyssal 32, was 39)
export const bossAssist = n => Math.min(.3, .1 * (n || 0)); // after each loss to the same boss: its hits deal 10% less (max 30%) until you win

// ----- equipment effects for outfits / hats / capes (small, stackable, battle-only) -----
// hp: +max HP · def: damage taken −% · dodge: dodge cooldown −% · xp / coin: battle reward +%
export const GEAR_BONUS = {
  /* only the special (boss-material) pieces carry an effect: 12 of the 34 shop/craft items have one (~35%) */
  'outfit:shadow': { hp: 30, xp: .08 }, 'hat:wizard': { xp: .10 }, 'cape:abyss': { hp: 20, def: .08 },
};
export function gearBonusOf(eq) {
  const b = { hp: 0, def: 0, dodge: 0, xp: 0, coin: 0 };
  for (const k of ['outfit', 'hat', 'cape']) { const g = GEAR_BONUS[k + ':' + (eq && eq[k])]; if (g) for (const f in g) b[f] += g[f]; }
  b.def = Math.min(.3, b.def); b.dodge = Math.min(.4, b.dodge); return b;
}
export function bonusText(g) {
  if (!g) return ''; const p = v => Math.round(v * 100) + '%'; const out = [];
  if (g.hp) out.push(`최대 체력 +${g.hp}`); if (g.def) out.push(`받는 피해 −${p(g.def)}`); if (g.dodge) out.push(`회피 재사용 −${p(g.dodge)}`); if (g.xp) out.push(`전투 경험치 +${p(g.xp)}`); if (g.coin) out.push(`전투 코인 +${p(g.coin)}`);
  return out.join(' · ');
}
