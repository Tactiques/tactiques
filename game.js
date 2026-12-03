(function(){
let C = null, ROLE = null, MY = null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null;
}
async function rpc(name, body){ return api('POST', '/rest/v1/rpc/' + name, body || {}); }
function msg(t){ const m = document.getElementById('gMsg'); if (m) m.textContent = t; }

// ---------- احتفال: قصاصات + ضوء + صوت ----------
function celebrate(level){
  const n = level === 'strong' ? 160 : level === 'mid' ? 80 : 30;
  const cv = document.createElement('canvas');
  cv.style = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:999';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#ff5252','#ffd740','#69f0ae','#40c4ff','#e040fb','#ff9100'];
  const parts = Array.from({length:n}, () => ({ x: Math.random()*cv.width, y: -20 - Math.random()*cv.height*0.3,
    vx: (Math.random()-0.5)*4, vy: 2 + Math.random()*4, s: 6 + Math.random()*8, c: cols[Math.floor(Math.random()*cols.length)], r: Math.random()*6 }));
  let frames = 0;
  (function draw(){
    ctx.clearRect(0,0,cv.width,cv.height);
    parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.r += 0.2; ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.c; ctx.fillRect(-p.s/2, -p.s/4, p.s, p.s/2); ctx.restore(); });
    frames++;
    if (frames < 180) requestAnimationFrame(draw); else cv.remove();
  })();
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const notes = level === 'strong' ? [523,659,784,1046] : [523,659];
    notes.forEach((f,i) => { const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.15, ac.currentTime + i*0.15); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + i*0.15 + 0.3);
      o.start(ac.currentTime + i*0.15); o.stop(ac.currentTime + i*0.15 + 0.3); });
  } catch(e){}
}

// ---------- شاشة التلميذ ----------
const PLAY = {
  async list(){
    const st = await api('GET', '/rest/v1/game_stages?select=id,order_no,title,description,video_url,opens_on&order=order_no');
    const lb = await rpc('track_leaderboard');
    document.getElementById('gBody').innerHTML = `
      <h3>مراحلي</h3>
      ${st.map(s => `<div class="card"><b>${s.order_no}. ${esc(s.title)}</b><div class="note">${esc(s.description)}</div>
        ${s.video_url ? `<div><a href="${esc(s.video_url)}" target="_blank" rel="noopener">▶ شاهد الدرس</a></div>` : ''}
        <button class="go" onclick="GAME.play(${s.id},'${esc(s.title)}')">ابدأ الكويز</button></div>`).join('') || '<p class="note">لا توجد مراحل مفتوحة بعد</p>'}
      <h3>الترتيب في مساري</h3>
      <table><tr><th>#</th><th class="n">الاسم</th><th>النقاط</th></tr>
      ${lb.map((r,i) => `<tr style="${r.is_me?'background:#fff3c4;font-weight:bold':''}"><td>${i+1}</td><td class="n">${esc(r.display_name)}</td><td>${r.points}</td></tr>`).join('')}</table>`;
  },
  async play(stageId, title){
    try {
      const qs = await rpc('get_stage_questions', { p_stage: stageId });
      if (!qs.length) { msg('لا توجد أسئلة لهذه المرحلة بعد'); return; }
      document.getElementById('gBody').innerHTML = `<h3>${esc(title)}</h3>
        ${qs.map((q,i) => `<div class="card"><b>${i+1}. ${esc(q.question)}</b>
          ${q.options.map((o,j) => `<label style="display:block;padding:6px"><input type="radio" name="q${i}" value="${j}"> ${esc(o)}</label>`).join('')}</div>`).join('')}
        <button class="go" onclick="GAME.submit(${stageId}, ${qs.length})">إرسال الإجابات</button>`;
    } catch(e){ msg('خطأ: ' + e.message); }
  }
};
const GAME = {
  play: PLAY.play,
  async submit(stageId, n){
    try {
      const answers = [];
      for (let i = 0; i < n; i++) { const r = document.querySelector('input[name="q' + i + '"]:checked'); answers.push(r ? +r.value : null); }
      const res = await rpc('submit_attempt', { p_stage: stageId, p_answers: answers });
      const pct = res.total ? res.score / res.total : 0;
      celebrate(pct >= 0.8 ? 'strong' : pct >= 0.5 ? 'mid' : 'soft');
      msg(`النتيجة ${res.score} من ${res.total} | المحاولة ${res.attempt} | نقاطك ${res.points}`);
      setTimeout(() => PLAY.list(), 1500);
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  list: PLAY.list
};
window.GAME = GAME;

// ---------- شاشة الإدارة (المسؤول والمسيّر) ----------
const MGR = {
  async list(){
    const trs = await api('GET', '/rest/v1/tracks?select=id,level,name&order=level,name');
    const st = await api('GET', '/rest/v1/game_stages?select=id,track_id,order_no,title,opens_on&order=order_no');
    document.getElementById('gBody').innerHTML = `
      <h4>مرحلة جديدة</h4>
      <div class="row"><select id="gTrack">${trs.map(t=>`<option value="${t.id}">${esc(t.level)} - ${esc(t.name)}</option>`).join('')}</select>
        <input type="number" id="gOrder" value="1" style="width:70px" placeholder="الترتيب">
        <input id="gTitle" placeholder="عنوان الدرس"><input id="gVideo" placeholder="رابط الفيديو">
        <input type="date" id="gOpen" value="${new Date().toISOString().slice(0,10)}"></div>
      <textarea id="gDesc" placeholder="وصف مختصر" style="width:100%"></textarea>
      <button class="go" onclick="GAME.addStage()">إضافة المرحلة</button>
      <h4>المراحل الموجودة</h4>
      <table><tr><th>#</th><th class="n">العنوان</th><th>يفتح يوم</th><th></th></tr>
      ${st.map(s => `<tr><td>${s.order_no}</td><td class="n">${esc(s.title)}</td><td>${esc(s.opens_on)}</td>
        <td><button class="go" onclick="GAME.addQ(${s.id})">أسئلة</button> <button class="del" onclick="GAME.delStage(${s.id})">حذف</button></td></tr>`).join('')}</table>
      <div id="gQ"></div>`;
  },
  async addStage(){
    try {
      await api('POST', '/rest/v1/game_stages', { track_id: +document.getElementById('gTrack').value, order_no: +document.getElementById('gOrder').value || 1,
        title: document.getElementById('gTitle').value.trim(), video_url: document.getElementById('gVideo').value.trim(),
        description: document.getElementById('gDesc').value.trim(), opens_on: document.getElementById('gOpen').value }, 'return=minimal');
      msg('تمت إضافة المرحلة'); MGR.list();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async delStage(id){
    if (!confirm('حذف المرحلة وأسئلتها ومحاولاتها؟')) return;
    try { await api('DELETE', '/rest/v1/game_stages?id=eq.' + id, undefined, 'return=minimal'); MGR.list(); }
    catch(e){ msg('خطأ: ' + e.message); }
  },
  async addQ(stageId){
    const qs = await api('GET', '/rest/v1/stage_questions?stage_id=eq.' + stageId + '&select=id,order_no,question,options,correct_index,points&order=order_no');
    document.getElementById('gQ').innerHTML = `<h4>أسئلة المرحلة</h4>
      <table><tr><th>#</th><th class="n">السؤال</th><th>الخيارات (بفاصلة)</th><th>رقم الصحيح (0 يبدأ)</th><th></th></tr>
      ${qs.map(q => `<tr><td>${q.order_no}</td><td class="n">${esc(q.question)}</td><td class="n">${esc(q.options.join(' | '))}</td><td>${q.correct_index}</td>
        <td><button class="del" onclick="GAME.delQ(${q.id},${stageId})">حذف</button></td></tr>`).join('')}</table>
      <div class="row"><input type="number" id="qOrder" value="${qs.length+1}" style="width:60px">
        <input id="qText" placeholder="السؤال"><input id="qOpts" placeholder="الخيار1, الخيار2, الخيار3, الخيار4" style="width:260px">
        <input type="number" id="qCorrect" value="0" style="width:60px" placeholder="الصحيح">
        <button class="go" onclick="GAME.saveQ(${stageId})">إضافة السؤال</button></div>`;
  },
  async saveQ(stageId){
    try {
      const opts = document.getElementById('qOpts').value.split(',').map(x => x.trim()).filter(Boolean);
      const c = +document.getElementById('qCorrect').value;
      if (opts.length < 2 || c < 0 || c >= opts.length) { msg('تحقق من الخيارات ورقم الإجابة الصحيحة'); return; }
      await api('POST', '/rest/v1/stage_questions', { stage_id: stageId, order_no: +document.getElementById('qOrder').value || 1,
        question: document.getElementById('qText').value.trim(), options: opts, correct_index: c, points: 20 }, 'return=minimal');
      msg('تمت إضافة السؤال'); MGR.addQ(stageId);
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async delQ(id, stageId){
    try { await api('DELETE', '/rest/v1/stage_questions?id=eq.' + id, undefined, 'return=minimal'); MGR.addQ(stageId); }
    catch(e){ msg('خطأ: ' + e.message); }
  }
};
GAME.addStage = MGR.addStage; GAME.delStage = MGR.delStage; GAME.addQ = MGR.addQ; GAME.saveQ = MGR.saveQ; GAME.delQ = MGR.delQ;

window.openGame = async function(cfg){
  C = cfg; ROLE = cfg.role;
  document.getElementById('homeBox').insertAdjacentHTML('beforeend', `<div class="card"><h2>${ROLE === 'student' ? 'اللعبة والدروس' : 'إدارة اللعبة'}</h2>
    <div id="gMsg" class="msg"></div><div id="gBody"></div></div>`);
  if (ROLE === 'student') PLAY.list(); else MGR.list();
};
})();
