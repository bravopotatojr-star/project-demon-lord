// 게임 데이터 (밸런스는 여기서만 고친다)
'use strict';
const DATA = {
  startGold: 120,   /* fun-c2v: 1~4일 피해 0 → 처음 함정을 덜 깔게 */
  lordHp: 20,
  days: 7,
  nightIncome: d => 45 + 8 * d,   // FUN-c1 #2: 돈 조이기 (전 50+10d; 40+7d는 1주차 보스에 너무 빡빡)

  // 상점: slot 'floor' = 바닥 칸(함정·몬스터), 'wall' = 벽 칸(터렛)
  shop: [
    { id: 'spike',    name: '가시 함정',   kind: 'trap',    slot: 'floor', cost: 40,  desc: '밟는 순간 촥! 근처 용사 모두 찌름' },
    { id: 'fire',     name: '불꽃 분출구', kind: 'trap',    slot: 'floor', cost: 70,  desc: '근처 용사를 계속 태움' },
    { id: 'crossbow', name: '석궁 포탑',   kind: 'turret',  slot: 'wall',  cost: 65,  desc: '같은 층 용사를 멀리서 쏨' },
    { id: 'eye',      name: '저주의 눈',   kind: 'turret',  slot: 'wall',  cost: 65,  desc: '저주 광선: 피해 + 느려짐' },
    { id: 'tentacle', name: '벽 틈의 촉수', kind: 'turret',  slot: 'wall',  cost: 75,  desc: '지나가는 용사를 휘감아 조임. 죽으면 틈이 삼킴' },
    { id: 'skeleton', name: '해골병',      kind: 'monster', slot: 'floor', cost: 40,  desc: '길을 막고 싸움. 낮에 한 번 다시 일어남. 5강: 뼈의 집행자로 변신' },
    { id: 'golem',    name: '석상 골렘',   kind: 'monster', slot: 'floor', cost: 80,  desc: '아주 튼튼한 벽. 화살·마법 피해 절반' },
  ],

  // 레벨별 수치 (lv 1~3)
  stat(id, lv) {
    const m = [1, 1.6, 2.6, 3.5, 4.5][lv - 1];   // QA: 3레벨은 값만큼 세져야 (예전 2.0배는 새로 사는 게 늘 이득)
    switch (id) {
      // 사용자: 3강부터 모양이 바뀌고 조금 세진다 (t3)
      case 'spike':    return lv >= 3 ? { dmg: 24 * m * 1.15, cd: 1.3, range: 56, ceil: true } : { dmg: 24 * m, cd: 1.3, range: 46 };   // 천장 가시
      case 'fire':     return lv >= 3 ? { dps: 22 * m * 1.1, range: 84, twin: true } : { dps: 22 * m, range: 66 };   // 두 갈래 불길
      case 'crossbow': return { dmg: 16 * m, cd: 0.9, range: 280, twin: lv >= 3 };   // 석궁 2개: 0.6배 화살 2발
      case 'eye':      return { dmg: 16 * m, cd: 1.2, range: 240, slow: 0.45, slowT: 1.6, twin: lv >= 3 };   // 작은 눈 2개: 다른 용사에게 0.35배 + 느려짐
      case 'tentacle': return lv >= 3 ? { dmg: 22 * m, hold: 1.4, cd: 2.6 * 0.85, range: 144, bossHold: 0.4, lash: true } : { dmg: 22 * m, hold: 1.4, cd: 2.6, range: 120, bossHold: 0.4 };   // 사용자: 3강 쿨타임 −15%, 두 번째 가닥이 후려친다
      case 'skeleton': return lv >= 5 ? { hp: 114.45 * m * 1.5, dmg: 12.474 * m * 1.3, cd: 0.7, king: true } : { hp: 114.45 * m, dmg: 12.474 * m, cd: 0.8 };   // 사용자: −10% 뒤 +5% (109→114.45, 11.88→12.474), 5강은 「뼈의 집행자」
      case 'golem':    return { hp: 308 * m, dmg: 17.6 * m, cd: 1.3 };  // 사용자: +10%
    }
  },
  upgradeCost: (base, lv) => Math.round(base * [1.3, 2.4, 3.9, 5.4][lv - 1]),   // QA4: Lv4·5 — 칸이 다 찬 2주차부터 골드 쓸 곳
  // 같은 것을 또 사면 비싸짐 (협의체 L3: 한 가지만 도배하는 정답 조합 깨기)
  copyMarkup: 0.08, copyFree: 2,   // 3번째부터 한 개마다 +8%
  price(item, slots) { const n = slots.filter(s => s.unit && s.unit.type === item.id).length; return Math.round(item.cost * (1 + this.copyMarkup * Math.max(0, n - this.copyFree + 1))); },
  maxLv: 5,

  // 용사
  heroes: {
    warrior:  { name: '전사',     hp: 95,  speed: 70, dmg: 12, cd: 1.0, range: 0,   reward: 8,  power: 2,  h: 72, resist: { crossbow: 0.5 }, trait: '갑옷: 석궁 피해 절반' },
    archer:   { name: '궁수',     hp: 58,  speed: 76, dmg: 9,  cd: 1.0, range: 170, reward: 9,  power: 1,  h: 70, resist: { spike: 0 }, trait: '날렵함: 가시 함정 무시' },
    mage:     { name: '마법사',   hp: 52,  speed: 64, dmg: 18, cd: 1.6, range: 150, reward: 11, power: 2,  h: 74, resist: { fire: 0 }, trait: '얼음 보호막: 불꽃 면역' },
    cleric:   { name: '성직자',   hp: 64,  speed: 64, dmg: 6,  cd: 1.0, range: 0,   reward: 11, power: 1,  h: 72, noSlow: true, trait: '축복: 느려짐 무시 · 동료 치유', heal: 9, healCd: 1.5, healR: 140 },
    villager: { name: '성난 농부', hp: 34, speed: 66, dmg: 5, cd: 1.1, range: 0,  reward: 4,  power: 1,  h: 66, mob: true, trait: '쇠스랑 든 마을 사람: 약하지만 떼로 온다' },   // D-52 사용자: 처음엔 동네 사람들이
    torchbearer: { name: '횃불잡이', hp: 40, speed: 62, dmg: 6, cd: 1.1, range: 0, reward: 5,  power: 1,  h: 78, mob: true, resist: { fire: 0.5 }, trait: '횃불: 불꽃 함정 피해 절반' },
    rogue:    { name: '도적',     hp: 46,  speed: 104, dmg: 8, cd: 0.7, range: 0,   reward: 10, power: 1,  h: 68, dodge: 1, steal: 25, trait: '첫 함정 회피 · 왕좌에서 25G 훔침' },   // D-50 1바퀴
    sapper:   { name: '공병',     hp: 72,  speed: 64, dmg: 6,  cd: 1.2, range: 0,   reward: 12, power: 1,  h: 67, disarm: 6, trait: '해체: 함정·포탑을 6초 끈다' },
    bard:     { name: '음유시인', hp: 60,  speed: 62, dmg: 0,  cd: 1.0, range: 0,   reward: 14, power: 1,  h: 73, aura: { r: 160, spd: 1.25 }, trait: '노래: 주변 용사 +25% 속도' },
    exorcist: { name: '퇴마사',   hp: 80,  speed: 56, dmg: 5,  cd: 1.4, range: 0,   reward: 14, power: 1,  h: 72, purge: { r: 140, k: 0.3, cd: 1.0 }, trait: '정화: 140px 안 해골병이 1초마다 HP 30%를 잃고 다시 일어나지 못한다' },
    climber:  { name: '등반가',   hp: 54,  speed: 90, dmg: 7,  cd: 0.9, range: 0,   reward: 11, power: 1,  h: 67, climb: true, trait: '등반: 1층 가운데에서 밧줄로 2층에 내려간다 (함정 절반을 건너뜀)' },
    shieldbearer: { name: '방패병', hp: 170, speed: 50, dmg: 10, cd: 1.3, range: 0,  reward: 14, power: 2,  h: 76, resist: { crossbow: 0.25, eye: 0.4 }, cover: 0.55, trait: '탑 방패: 석궁·눈 포탑 피해 크게 줄임 · 뒤 동료도 가림' },
    champion: { name: '새벽의 용사', hp: 1900, speed: 46, dmg: 34, cd: 1.0, range: 0, reward: 0,  power: 12, h: 104, boss: true, noSlow: true, trait: '왕좌에 닿으면 패배! (1주차만 HP −8)' },
  },
  // 초반은 완만, 후반은 가파르게 (R1 시뮬로 정함)
  hpMult: d => 1 + 0.3 * (d - 1) + 0.12 * (d - 1) * (d - 1),   /* AAA-c2 #2 */   // AAA-c1 #1: 4~6일째에도 새는 용사가 있게 (전엔 7일째 보스 한 방뿐)   // QA6 난이도

  // 하루치 용사 목록 (결정적: 같은 날은 늘 같은 구성)
  // 판마다 다른 웨이브: 런 시드 + 날짜로 그날의 「행군 테마」를 뽑는다 (협의체 L3, 상용화 1순위)
  // seed가 없으면 예전 고정 순서(시뮬 비교용)
  waveThemes: [
    { id: 'mixed',   name: '뒤섞인 무리',   w: { warrior: 3, archer: 2, cleric: 1, mage: 1 } },
    { id: 'iron',    name: '강철 행군',     w: { warrior: 6, archer: 1, cleric: 1, mage: 0 } },
    { id: 'arrows',  name: '화살비',        w: { warrior: 2, archer: 5, cleric: 1, mage: 1 } },
    { id: 'vigil',   name: '성스러운 철야', w: { warrior: 3, archer: 0, cleric: 4, mage: 1 } },
    { id: 'arcane',  name: '마도 폭풍',     w: { warrior: 2, archer: 1, cleric: 1, mage: 5 } },
    { id: 'mob',     name: '성난 마을 사람들', w: { villager: 3, torchbearer: 2 }, need: 'villager', mob: true },
    { id: 'shadows', name: '그림자 습격',   w: { warrior: 2, archer: 1, rogue: 5 }, need: 'rogue' },
    { id: 'sabotage', name: '해체 작업조',   w: { sapper: 4, warrior: 2, archer: 2 }, need: 'sapper' },
    { id: 'song', name: '행진곡',        w: { bard: 2, warrior: 3, rogue: 2, archer: 1 }, need: 'bard' },
    { id: 'purge', name: '정화의 행렬',   w: { exorcist: 3, warrior: 3, cleric: 1, archer: 1 }, need: 'exorcist' },
    { id: 'ascent', name: '밧줄과 갈고리', w: { climber: 4, rogue: 2, warrior: 2 }, need: 'climber' },
    { id: 'bulwark', name: '방패의 벽',     w: { shieldbearer: 3, archer: 3, cleric: 2, mage: 1 }, need: 'shieldbearer' },
  ],
  mobDay(d, wk) { return (wk || 1) === 1 && d <= 3 && DATA.heroReady('villager'); },   // D-52: 1주차 1~3일은 동네 사람들이 먼저
  waveTheme(d, seed, wk, real) {
    if (seed != null && this.mobDay(d, wk)) return this.waveThemes.find(t => t.id === 'mob');
    if (seed == null || d <= 1) return this.waveThemes[0];
    { const rd = real != null ? real : d, fx = (wk || 1) === 1 && rd === 5 ? 'sabotage' : (wk || 1) === 2 && rd === 3 ? 'song' : null;   /* final #1: 실제 날짜로 */ if (fx) { const t = this.waveThemes.find(t => t.id === fx); if (t && (!t.need || DATA.heroReady(t.need))) return t; } }   // fun-c2 #4: 새 적이 꼭 나오는 날
    const r = DATA.rng(seed * 31 + d * 7919 + (wk || 1) * 104729)();   /* fun-c2v: 주마다 같은 웨이브가 반복되던 것 */
    const ok = this.waveThemes.filter(t => (t.id !== 'vigil' || d >= 3) && (t.id !== 'arcane' || d >= 4) && (t.id !== 'shadows' || d >= 3) && (t.id !== 'bulwark' || d >= 5) && (t.id !== 'sabotage' || d >= 4) && (t.id !== 'purge' || d >= 4) && (t.id !== 'ascent' || d >= 3) && (t.id !== 'song' || d >= 5) && (!t.need || DATA.heroReady(t.need)) && !t.mob);
    return ok[Math.floor(r * ok.length)];
  },
  heroReady(t) { return typeof IMG === 'undefined' || typeof document === 'undefined' || !document.createElement || !!(IMG[t] && IMG[t].ok) || !!(typeof RIGS !== 'undefined' && RIGS[t]); },   // 새 적은 그림이 들어온 뒤에만 나온다
  rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  wave(d, seed, wk, real) {
    if (seed != null && this.mobDay(d, wk)) {   // 1~2일: 마을 사람만(조금 더 많이), 3일: 마을 사람 절반 + 전사·궁수
      const rnd = DATA.rng(seed * 17 + d * 811), n = 8 + 3 * d, list = [];   /* fun-c2 #3: 11·14·17명 */
      for (let i = 0; i < n; i++) list.push(d === 3 && i % 2 === 1 ? (rnd() < 0.6 ? 'warrior' : 'archer') : (rnd() < 0.6 ? 'villager' : 'torchbearer'));
      return list;
    }
    const allowed = { warrior: 1, archer: 2, cleric: 3, mage: 4, rogue: 3, shieldbearer: 5, villager: 1, torchbearer: 1, sapper: 4, bard: 3, exorcist: 4, climber: 3 };   /* fun-c2v: 2주 3일 음유시인이 막혀 있었다 */
    // 1~2일은 한 명 적게, 4일째부터 하루 2명씩 더
    const n = 3 + d * 2 - (d <= 2 ? 1 : 0) + Math.max(0, d - 3) * 2;
    const list = [];
    if (seed == null) {
      const order = ['warrior', 'warrior', 'archer', 'warrior', 'cleric', 'mage', 'archer', 'warrior', 'mage', 'cleric'];
      let i = 0;
      while (list.length < n) { const t = order[i % order.length]; i++; if (allowed[t] <= d) list.push(t); }
    } else {
      const th = this.waveTheme(d, seed, wk, real), rnd = DATA.rng(seed * 131 + d * 104729);
      const pool = Object.entries(th.w).filter(([t, w]) => w > 0 && (allowed[t] <= d || (t === th.need && DATA.heroReady(t))));   /* final2 #1: 테마의 주인공은 순환 날짜와 상관없이 */
      const tot = pool.reduce((a, [, w]) => a + w, 0);
      if (!pool.length) pool.push(['warrior', 1]);   // 빈 목록이면 무한 반복이 되던 것 (안전장치)
      while (list.length < n) { let x = rnd() * (tot || 1); for (const [t, w] of pool) { x -= w; if (x <= 0) { list.push(t); break; } } }
      // 첫 두 명은 근접(전사)이 앞장서게 → 대열이 자연스럽다
      list.sort((a, b) => (a === 'warrior' ? 0 : 1) - (b === 'warrior' ? 0 : 1) || rnd() - 0.5);
    }
    if (d === 7) list.push('champion');
    return list;
  },
  spawnGap: 1.7, spawnGapEarly: 1.2,   // FUN-c1 #7: 1~3일은 더 빨리 몰려온다

  // 포로 우리 (docs/wp/HORROR/spec.md A)
  prison: { chance: 0.50, max: 3, ransom: 12, energy: 3, drainEvery: 60, drainHp: 1, drainTime: 1.6 },   // 사용자: 마왕이 주기적으로 포로의 생기를 빨고, 다 빨린 포로는 해골병이 된다   // 협의체 R3
  gore: { on: true },   // 사용자 D-33: 고어 켜기/끄기
  monsterRules: { splitBlade: { chance: 0.40, dmg: 40, reach: 150, bossMul: 0.5, kx: 18 }, skeletonRevive: { t: 5, hp: 1.0 }, boneKing: { beam: { cd: 6, charge: 0.55, fire: 0.35, mul: 1.6, len: 640 }, prison: { cd: 5, range: 320, hold: 1.8, bossHold: 0.5, mul: 0.6 }, grav: { cd: 7.5, range: 200, lift: 0.5, mul: 1.4, stun: 0.7, bossStun: 0.2 } } /* 사용자: 해골병 5강 변신 — 빔·뼈 감옥·중력 손짓 */, tentacleDrain: { chance: 0.10, pull: 0.5, time: 2.6 } /* 사용자: 10% 확률로 잡아가 피를 빤다 */, golemRangedResist: 0.4 },   // 협의체 R3 (사용자 +10% 위에 추가)
  // 공포 연출 B1~B4 전체 스위치
  horror: { on: true },

  // 카메오 아군 (사용자 작품 「Amigos Paraíso」의 캐릭터). 하루 한 번씩 자동 등장
  cameo: {
    doctor: { fromDay: 3, floor: 1, x: 560, knives: 3, knifeDmg: 30, fogT: 6, fogSlow: 0.4, madT: 1.4, meltT: 1.3, riseT: 0.8,   // 사용자: 메스 맞으면 미쳐 녹고 해골병으로 부활
      line: '안개가… 진찰해 드리죠.', lineEn: 'The fog… will see you now.' },
    ronin:  { fromDay: 5, floor: 2, dash: 240, dmg: 52, hpFrac: 0.3, bossDmg: 128, team: 3, gap: 58, delay: 0.22,   // 사용자: 로닌은 늘 3인 1조, 한 명씩은 약하게
      line: '…흥. 너무 느려.', lineEn: '…Hmph. Too slow.' },
  },

  lines: {
    prisonCaught: ['잠깐, 여기 보물 방 아니잖아!', '변호사 불러 줘!', '그래도 여긴 따뜻하네…'],
    prisonSweep:  ['영광 찾으러 왔지 걸레질하러 온 게 아닌데.', '뼈를 누가 이렇게 흘리고 다녀?!'],
    prisonTickle: ['히히— 안 돼— 그만— 다 말할게!', '뭘 말해? 나 아무것도 몰라!'],
    prisonWake:   ['안 잤어! 완전 깨어 있었어!'],
    lordLecture:  ['그리고 내 통치 삼백 년째, 나는 생각했지…', '제12장: 내 왕좌가 너희 것보다 나은 이유.', '너… 자니? 내 연설 중에?!', '몸값이 또 늦네. 역시나.'],
    lordSpiral:   '누가 인테리어 바꿨어? 나선 주문한 기억 없는데.',
    lordEyes:     '…난 하나만 샀는데.',
    glimpse: { 3: ['lord', '…누가 뒷문 열어 놨냐?'], 5: ['lord', '안 무서워. 내 던전인데. 아마도.'], 7: ['both', '방금 그거 봤어?! 꺼내 줘!', '뭘 봐. 아무것도 없어. 다시 자.'] },
    warrior:  ['보물은 내 거다!', '마왕, 각오해라!', '계단이 너무 많아…'],
    villager: ['마왕을 몰아내자!', '내 양을 돌려 놔라!', '다들 쇠스랑 들어!'],
    torchbearer: ['불을 붙여라!', '어둠 따위 무섭지 않아… 아마도.', '횃불을 높이 들어!'],
    rogue:    ['쉿… 금고는 어디지?', '함정? 나한텐 안 통해.', '왕좌 밑에 금화가 있다던데.'],
    shieldbearer: ['방패 뒤로 붙어!', '화살쯤이야.', '한 걸음씩, 천천히.'],
    exorcist: ['더러운 뼈들이여, 흙으로!', '이 던전에 빛을.', '향 냄새가 싫으냐?'],
    climber: ['계단은 겁쟁이나 쓰는 거지.', '밧줄 단단히!', '위에서 내려간다!'],
    sapper: ['함정은 내게 맡겨.', '설계가 엉망이군.', '나사 하나만 풀면…'],
    bard: ['라~ 용사들의 노래를!', '박자 맞춰, 진군!', '이 곡은 마왕을 위한 진혼곡~'],
    archer:   ['조용히… 조용히…', '저 눈, 날 보고 있어?', '화살 몇 개 남았지?'],
    mage:     ['이 던전, 냄새가 지독하군.', '함정 따위 다 보인다!', '마나가… 부족해…'],
    cleric:   ['다들 다치지 마세요~', '빛이 함께하길!', '저 치료 말고도 할 줄 알아요!'],
    champion: ['새벽이 왔다, 마왕!', '일곱 번째 아침이다!'],
    die:      ['엄마…', '다음엔 꼭…', '이건 반칙이야!', '보물… 한 번만 보고 싶었는데…', '집에 갈래…'],
    lordNight:['후후… 오늘 밤도 꾸며 볼까.', '용사 놈들, 내일은 어림없다.', '골드가… 좀 모자라는군.', '왕좌가 좀 딱딱하네.'],
    lordHurt: ['으윽! 내 보물!', '감히 여기까지?!', '아야… 아니, 하나도 안 아프다!'],
  },
};
