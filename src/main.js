newGame();   // QA: weeks 로드 뒤에 다시 (첫 판도 주차·점수·유산)
// main: 고정 스텝 루프·시험 손잡이
'use strict';
// ---------- 루프 (고정 스텝: 배속을 올려도 결과가 같다) ----------
const STEP = 1 / 60; let acc = 0, last = performance.now();
/* 구운 그림(캔버스)을 모두 버린다 — 다음에 그릴 때 각자 다시 만든다 */
function purgeCaches() {
  CTXL.gen++;
  const wipe = o => { for (const k in o) delete o[k]; };
  try { wipe(TINT); wipe(WARM); wipe(BRIGHT); wipe(PALE); wipe(RELIEF); } catch (e) {}
  try { DARKM = null; WALL_MOUNT_D = null; VEIL_CV = null; CAGEC = null; FLAMEC = null; MIP_BLANK = null; } catch (e) {}
  try { LB.w = null; LB.f = null; for (const k in LB) if (LB[k] && LB[k].c) LB[k] = null; } catch (e) {}
  try { for (const im of FIT_SEEN) im.__fit2 = [null, null]; } catch (e) {}
  try { rigPurge(); } catch (e) {}
  try { G.creep = G.creepOld = null; } catch (e) {}
}
const PERF = /perf/.test(location.hash) ? { u: 0, r: 0, mx: 0, l: 0 } : null;
const I18N_RAW = (s, x, y) => CanvasRenderingContext2D.prototype.fillText.call(ctx, s, x, y);
function frame(now) {
  try {
    fitWatch(); ctxWatch(now); dynRes(now - last); let real = Math.max(0, Math.min(0.1, (now - last) / 1000)); if (typeof audWatch === 'function') audWatch(); last = now; G.realDt = real; G.ambT = (G.ambT || 0) + real;   // 사용자: 배속과 상관없이 1배속으로 가는 시계 (횃불·배경 기물·달빛)
    pollPad(real);
    fxTick(real);
    let frozen = false;
    if (G.gFreeze > 0) { G.gFreeze = Math.max(0, G.gFreeze - G.fxTk); acc = 0; frozen = true; }
    else if (G.slowF > 0) { G.slowF = Math.max(0, G.slowF - G.fxTk); real *= 0.5; }
    G.slowK = G.stompArmed && G.phase === 'day' && G.screen === 'play' ? 0.25 : Math.min(1, (G.slowK || 1) + 0.1 * (G.fxTk == null ? 1 : G.fxTk));   // 풀릴 땐 8프레임에 걸쳐 원래 속도로
    real *= G.slowK;   // QA2: 발구르기 층을 고르는 동안 시간이 느려진다 (용사가 내려가 버려 헛방 방지)
    if (!frozen) acc += real;
    let guard = 0; const pf0 = PERF ? performance.now() : 0;
    while (!frozen && acc >= STEP && guard++ < 8) {
      const n = (G.screen === 'play' && G.phase === 'day' && !G.paused && !G.stompArmed) ? G.speed : 1;   // QA3: 장전 중엔 x4여도 느리게
      for (let k = 0; k < n; k++) { if (G.paused && G.phase === 'day') { G.time += STEP; break; } update(STEP); }
      acc -= STEP;
    }
    if (guard >= 8) acc = 0;
    updateVoice(real); updateMusic(real);
    const pf1 = PERF ? performance.now() : 0;
    render();
    if (PERF) { const pf2 = performance.now(); PERF.u += (pf1 - pf0 - PERF.u) * 0.05; PERF.r += (pf2 - pf1 - PERF.r) * 0.05; PERF.mx = Math.max(PERF.mx * 0.99, now - PERF.l); PERF.f = (PERF.f || 16.7) + (Math.min(200, now - PERF.l) - (PERF.f || 16.7)) * 0.05; PERF.l = now;   /* 진단 표시: 주소 끝에 #perf — 실제 기기에서 어디가 느린지 숫자로 본다 */
      ctx.save(); ctx.setTransform(RES, 0, 0, RES, 0, 0); ctx.font = 'bold 15px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; const ac = typeof AUD !== 'undefined' && AUD.ac ? 'audio ' + AUD.ac.state : 'audio -';
      const ln = [(1000 / PERF.f).toFixed(0) + 'fps  calc ' + PERF.u.toFixed(1) + '  draw ' + PERF.r.toFixed(1) + '  max ' + PERF.mx.toFixed(0) + 'ms', 'res ' + RES.toFixed(2) + '  ' + cv.width + 'x' + cv.height + '  dpr ' + (window.devicePixelRatio || 1) + '  light ' + (LITE ? 1 : 0) + '  rc ' + (typeof RC_STAT !== 'undefined' ? RC_STAT.r + '/' + RC_STAT.b : ''), 'heroes ' + G.heroes.length + '  x' + G.speed + '  cpu ' + (navigator.hardwareConcurrency || '?') + '  mem ' + (navigator.deviceMemory || '?') + '  ' + ac + '  lost ' + CTXL.lost + (CTXL.cap ? ' cap ' + CTXL.cap : ''), String(window.__lastError || '').slice(0, 70)];
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(4, 56, 560, 82); ctx.fillStyle = '#7dff9a'; ln.forEach((s, i) => I18N_RAW(s, 10, 60 + i * 19)); ctx.restore(); }
  } catch (e) { window.__lastError = String(e && e.stack || e); console.error(e); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// 시험용 손잡이 (게임 로직에는 쓰지 않음)
window.__game = { get G() { return G; }, pickBoon: i => pickBoon(i), update, startDay, startNight, place, DATA, newGame, STEP };

