// ── 다국어 (D-54): 화면 글자·대사·자막. 음성은 영어 그대로 ──
// 코드 안의 한국어 문장이 열쇠다. 캔버스에 글자를 쓸 때(fillText·measureText) 고른 언어로 바꿔 쓴다.
// 이어 붙인 문장(예: 3 + '일째 낮 — …')은 조각마다 바꾼다. 번역표: src/i18n_data.js (tools/i18n/build.js가 만든다)
const LANGS = [['ko', '한국어'], ['en', 'English'], ['ja', '日本語'], ['zh', '简体中文'], ['es', 'Español']];
const I18N = { lang: 'ko', dict: {}, keys: [], one: [], cache: new Map() };
function setLang(l) {
  const data = typeof I18N_DATA !== 'undefined' ? I18N_DATA : {};
  if (l !== 'ko' && !data[l]) l = 'ko';
  I18N.lang = l; I18N.dict = data[l] || {}; I18N.cache.clear();
  I18N.one = Object.keys(I18N.dict).filter(k => k.trim().length === 1 && /[\uac00-\ud7a3]/.test(k)); I18N.keys = Object.keys(I18N.dict).filter(k => k.trim().length >= 2)   /* i18n-c1 #2: 한 글자 열쇠(벽·밤)가 「새벽」을 깨뜨리던 것 */.sort((a, b) => b.length - a.length);
  try { localStorage.setItem('pdl_lang', l); } catch (e) {}
  try { document.documentElement.lang = l; } catch (e) {}
  try { const rt = document.getElementById('rotT'); if (rt) rt.textContent = l === 'ko' ? '가로로 돌려 주세요' : (I18N.dict['가로로 돌려 주세요'] || 'Rotate to landscape'); const rs = document.getElementById('rotS'); if (rs) rs.textContent = l === 'ko' ? '던전은 옆으로 넓어요 · Rotate to landscape' : (I18N.dict['던전은 옆으로 넓어요'] || 'The dungeon is wide'); } catch (e) {}   // 세로 화면 전체 안내판 (DOM)
}
function tr(s) {
  if (I18N.lang === 'ko' || typeof s !== 'string' || !/[\uac00-\ud7a3]/.test(s)) return s;
  let r = I18N.cache.get(s); if (r !== undefined) return r;
  r = I18N.dict[s];
  if (r == null) { r = s; for (const k of I18N.keys) if (r.includes(k)) r = r.split(k).join(I18N.dict[k]);
    for (const k of I18N.one) if (r.includes(k)) r = r.replace(new RegExp('(?<![\uac00-\ud7a3])' + k + '(?![\uac00-\ud7a3])', 'g'), I18N.dict[k]); }   // 한 글자 열쇠(낮·밤)는 홀로 있을 때만
  if (I18N.cache.size > 4000) I18N.cache.clear();
  I18N.cache.set(s, r); return r;
}
function freeText(fn) { const f = I18N.free; I18N.free = true; try { fn(); } finally { I18N.free = f; } }   // 글 길이로 상자를 재는 곳(말풍선·알림·자막·카드)은 줄이지 않는다
function cycleLang(d) { const i = LANGS.findIndex(x => x[0] === I18N.lang); setLang(LANGS[(i + (d || 1) + LANGS.length) % LANGS.length][0]); if (typeof sfx === 'function') sfx('click'); }
(function () {   // 캔버스 글자 쓰기를 번역 거치게
  const P = CanvasRenderingContext2D.prototype, fT = P.fillText, sT = P.strokeText, mT = P.measureText;
  const fd = Object.getOwnPropertyDescriptor(P, 'font');
  ctx.fillText = function (t, x, y, w) {
    const t2 = tr(t);
    if (t2 !== t && w === undefined && !I18N.free) {   // 넘침 방지: 번역이 원래 한국어보다 넓으면, 한국어 자리 안에 들어가게 글자를 줄인다 (최소 72%, 그래도 넘치면 살짝 좁힘)
      const wK = mT.call(this, t).width, wT = mT.call(this, t2).width;
      if (wK > 16 && wT > wK * 1.08) {
        const f0 = fd.get.call(this), k = Math.max(0.72, wK * 1.08 / wT);
        fd.set.call(this, f0.replace(/(\d+(?:\.\d+)?)px/, (m, n) => (n * k).toFixed(1) + 'px'));
        const r = fT.call(this, t2, x, y, wK * 1.12); fd.set.call(this, f0); return r;
      }
    }
    return w === undefined ? fT.call(this, t2, x, y) : fT.call(this, t2, x, y, w);
  };
  ctx.strokeText = function (t, x, y, w) { return w === undefined ? sT.call(this, tr(t), x, y) : sT.call(this, tr(t), x, y, w); };
  ctx.measureText = function (t) { return mT.call(this, tr(t)); };
})();
(function () {   // 처음 언어: 저장한 것 → 주소 ?lang= → 브라우저 언어
  let l = null;
  try { l = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  try { l = l || localStorage.getItem('pdl_lang'); } catch (e) {}
  if (!l) { const n = (navigator.language || 'ko').toLowerCase(); l = n.startsWith('ko') ? 'ko' : n.startsWith('ja') ? 'ja' : n.startsWith('zh') ? 'zh' : n.startsWith('es') ? 'es' : 'en'; }
  setLang(l);
})();
// 타이틀의 언어 버튼 (마우스·터치·L 키)
const LANG_BTN = { x: 1080, y: 672, w: 184, h: 36 };
function drawLangBtn() {
  const B = LANG_BTN, name = (LANGS.find(x => x[0] === I18N.lang) || LANGS[0])[1];
  ctx.save(); ctx.fillStyle = 'rgba(10,6,18,0.75)'; roundRect(B.x, B.y, B.w, B.h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,140,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffe2a0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 17px ' + FONT;
  { const lb = name + '  ◂ ▸', tw = ctx.measureText(lb).width, isz = 22, x0 = B.x + B.w / 2 - (tw + isz + 6) / 2; if (hudIcon('globe', x0, B.y + B.h / 2, isz)) { ctx.textAlign = 'left'; P_fill(lb, x0 + isz + 6, B.y + B.h / 2 + 1); } else P_fill('🌐 ' + lb, B.x + B.w / 2, B.y + B.h / 2 + 1); } ctx.restore();
}
function P_fill(t, x, y) { CanvasRenderingContext2D.prototype.fillText.call(ctx, t, x, y); }   // 언어 이름은 번역하지 않는다
// en·es: 일본식 낫표 「」는 따옴표로 (조각으로 따로 붙는 」도)
{ const tr0 = tr; tr = function (s) { const r = tr0(s); return (I18N.lang === 'en' || I18N.lang === 'es') && typeof r === 'string' && /[「」『』]/.test(r) ? r.replace(/[「『]/g, '“').replace(/[」』]/g, '”') : r; }; }
