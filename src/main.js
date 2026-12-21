newGame();   // QA: weeks 로드 뒤에 다시 (첫 판도 주차·점수·유산)
// main: 고정 스텝 루프·시험 손잡이
'use strict';
// ---------- 루프 (고정 스텝: 배속을 올려도 결과가 같다) ----------
const STEP = 1 / 60; let acc = 0, last = performance.now();
function frame(now) {
  try {
    dynRes(now - last); let real = Math.max(0, Math.min(0.1, (now - last) / 1000)); if (typeof audWatch === 'function') audWatch(); last = now; G.realDt = real; G.ambT = (G.ambT || 0) + real;   // 사용자: 배속과 상관없이 1배속으로 가는 시계 (횃불·배경 기물·달빛)
    pollPad(real);
    fxTick(real);
    let frozen = false;
    if (G.gFreeze > 0) { G.gFreeze = Math.max(0, G.gFreeze - G.fxTk); acc = 0; frozen = true; }
    else if (G.slowF > 0) { G.slowF = Math.max(0, G.slowF - G.fxTk); real *= 0.5; }
    G.slowK = G.stompArmed && G.phase === 'day' && G.screen === 'play' ? 0.25 : Math.min(1, (G.slowK || 1) + 0.1 * (G.fxTk == null ? 1 : G.fxTk));   // 풀릴 땐 8프레임에 걸쳐 원래 속도로
    real *= G.slowK;   // QA2: 발구르기 층을 고르는 동안 시간이 느려진다 (용사가 내려가 버려 헛방 방지)
    if (!frozen) acc += real;
    let guard = 0;
    while (!frozen && acc >= STEP && guard++ < 8) {
      const n = (G.screen === 'play' && G.phase === 'day' && !G.paused && !G.stompArmed) ? G.speed : 1;   // QA3: 장전 중엔 x4여도 느리게
      for (let k = 0; k < n; k++) { if (G.paused && G.phase === 'day') { G.time += STEP; break; } update(STEP); }
      acc -= STEP;
    }
    if (guard >= 8) acc = 0;
    updateVoice(real); updateMusic(real);
    render();
  } catch (e) { window.__lastError = String(e && e.stack || e); console.error(e); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// 시험용 손잡이 (게임 로직에는 쓰지 않음)
window.__game = { get G() { return G; }, pickBoon: i => pickBoon(i), update, startDay, startNight, place, DATA, newGame, STEP };

