(function(){
let C = null, ENR = [], CLS = {};
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const inList = a => 'in.(' + a.map(x => '"' + String(x).replace(/"/g,'') + '"').join(',') + ')';
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null;
}
function msg(t){ const m = document.getElementById('sMsg'); if (m) m.textContent = t; }
function body(){ return document.getElementById('sBody'); }
function monthOptions(){
  const out = []; const d = new Date();
  for (let i = -5; i <= 1; i++) { const x = new Date(d.getFullYear(), d.getMonth()+i, 1); out.push(x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')); }
  return out.reverse();
}
const TABS = [['st','حالة الخلاص'],['ls','الدروس والملفات'],['at','غيابي'],['ms','مراسلة الأستاذ أو المسيّر']];
const STU = {
  go(k){ ({ st: STU.status, ls: STU.lessons, at: STU.att, ms: STU.msgs })[k](); },
  async load(){
    ENR = await api('GET', '/rest/v1/enrollments?student_id=eq.' + C.studentId + '&price=gt.0&select=id,class_id,price');
    const cids = [...new Set(ENR.map(e => e.class_id))];
    const cl = cids.length ? await api('GET', '/rest/v1/classes?id=' + encodeURIComponent(inList(cids)) + '&select=id,level,subject,teacher_id') : [];
    cl.forEach(c => CLS[c.id] = c);
  },
  async status(){
    const opts = monthOptions();
    const ym = (document.getElementById('sm') || {}).value || opts[opts.length-1];
    body().innerHTML = `<h3>حالة الخلاص</h3>
      <select id="sm" onchange="STU.status()">${opts.map(o=>`<option ${o===ym?'selected':''}>${o}</option>`).join('')}</select>
      <div id="sst">جاري التحميل...</div>`;
    const ss = await api('GET', '/rest/v1/student_subjects?student_id=eq.' + C.studentId + '&active=eq.true&select=id,group_subject_id');
    const gids = ss.map(x => x.group_subject_id);
    const gs = gids.length ? await api('GET', '/rest/v1/group_subjects?id=' + encodeURIComponent('in.(' + gids.join(',') + ')') + '&select=id,subject,default_price') : [];
    const ssIds = ss.map(x => x.id);
    const adj = ssIds.length ? await api('GET', '/rest/v1/monthly_adjustments?student_subject_id=' + encodeURIComponent('in.(' + ssIds.join(',') + ')') + '&month=eq.' + ym + '&select=student_subject_id,amount') : [];
    const pays = ssIds.length ? await api('GET', '/rest/v1/payments?student_subject_id=' + encodeURIComponent('in.(' + ssIds.join(',') + ')') + '&cover_month=eq.' + ym + '&select=student_subject_id,amount,receipt_no') : [];
    const legacyPays = ENR.length ? await api('GET', '/rest/v1/payments?enrollment_id=' + encodeURIComponent('in.(' + ENR.map(e => e.id).join(',') + ')') + '&cover_month=eq.' + ym + '&select=enrollment_id,amount,receipt_no') : [];
    const rowFor = (name, price, paid, rc) => {
      const st = paid >= price ? '<span class="ok">مؤدّى</span>' : (paid > 0 ? '<span class="warn">جزئي</span>' : '<span class="bad">غير مؤدّى</span>');
      return `<tr><td class="n">${esc(name)}</td><td>${Number(price).toLocaleString('en-US')}</td><td>${Number(paid).toLocaleString('en-US')}</td><td>${st}${rc ? ' <span class="note">وصل ' + rc + '</span>' : ''}</td><td>${Number(Math.max(0, price - paid)).toLocaleString('en-US')}</td></tr>`;
    };
    const newRows = ss.map(x => {
      const g = gs.find(y => y.id === x.group_subject_id) || {};
      const a = adj.find(y => y.student_subject_id === x.id);
      const price = a ? Number(a.amount) : Number(g.default_price || 0);
      const ps = pays.filter(p => p.student_subject_id === x.id);
      const paid = ps.reduce((t,p) => t + Number(p.amount), 0);
      return rowFor(g.subject || '-', price, paid, (ps[0] || {}).receipt_no);
    });
    const oldRows = ENR.map(e => {
      const c = CLS[e.class_id] || {};
      const ps = legacyPays.filter(p => p.enrollment_id === e.id);
      const paid = ps.reduce((t,p) => t + Number(p.amount), 0);
      return rowFor((c.level || '') + ' - ' + (c.subject || ''), Number(e.price), paid, (ps[0] || {}).receipt_no);
    });
    const all = [...newRows, ...oldRows];
    document.getElementById('sst').innerHTML = `<table><tr><th class="n">المادة</th><th>السعر</th><th>المدفوع</th><th>الحالة</th><th>المتبقي</th></tr>${all.join('') || '<tr><td colspan="5" class="note">لا توجد مواد مفعّلة</td></tr>'}</table>`;
  },
  async lessons(){
    const cids = [...new Set(ENR.map(e => e.class_id))];
    const ls = cids.length ? await api('GET', '/rest/v1/lessons?class_id=' + encodeURIComponent(inList(cids)) + '&order=lesson_date.desc&select=id,title,body,exercises,video_url,pdf_url,lesson_date,teacher_id,class_id') : [];
    body().innerHTML = `<h3>الدروس والملفات (${ls.length})</h3>` + (ls.map(l => {
      const c = CLS[l.class_id] || {};
      return `<div class="card"><b>${esc(l.title)}</b> <span class="note">- ${esc(l.teacher_id)} - ${esc(c.level)} ${esc(c.subject)} - ${esc(l.lesson_date)}</span>
        <div style="white-space:pre-wrap;margin-top:6px">${esc(l.body)}</div>
        ${l.exercises ? `<div style="white-space:pre-wrap;margin-top:6px"><b>التمارين:</b>\n${esc(l.exercises)}</div>` : ''}
        ${l.video_url ? `<div><a href="${esc(l.video_url)}" target="_blank" rel="noopener">فتح الفيديو</a></div>` : ''}
        ${l.pdf_url ? `<div><button class="go" onclick="STU.file('${esc(l.pdf_url)}')">تحميل الملف</button></div>` : ''}</div>`;
    }).join('') || '<p class="note">لا توجد دروس بعد.</p>');
  },
  async file(path){
    try {
      const r = await fetch(C.url + '/storage/v1/object/sign/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'Content-Type':'application/json' }, body: JSON.stringify({ expiresIn: 600 }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.message || r.status);
      window.open(C.url + '/storage/v1' + j.signedURL, '_blank');
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async att(){
    const rows = await api('GET', '/rest/v1/attendance?student_id=eq.' + C.studentId + '&select=class_id,session_date,session_time,status&order=session_date.desc&limit=300');
    const v = rows.filter(r => r.status === 'V').length, a = rows.filter(r => r.status === 'A').length;
    body().innerHTML = `<h3>غيابي</h3><div class="kpi">حضور<b>${v}</b></div><div class="kpi">غياب<b>${a}</b></div>
      <table><tr><th class="n">التاريخ</th><th>الوقت</th><th>المادة</th><th>الحالة</th></tr>
      ${rows.map(r => { const c = CLS[r.class_id] || {}; return `<tr><td>${esc(r.session_date)}</td><td>${esc(r.session_time)}</td><td>${esc(c.subject||'')}</td><td class="${r.status==='V'?'ok':'bad'}">${r.status==='V'?'حاضر':'غائب'}</td></tr>`; }).join('')}</table>`;
  },
  async msgs(){
    const teachers = [...new Set(Object.values(CLS).map(c => c.teacher_id).filter(Boolean))];
    body().innerHTML = `<h3>مراسلة الأستاذ أو المسيّر</h3>
      <select id="smt" onchange="STU.thread()">${teachers.map(t=>`<option>${esc(t)}</option>`).join('')}</select>
      <div id="smth"></div>`;
    STU.thread();
  },
  async thread(){
    const t = document.getElementById('smt').value; if (!t) return;
    const rows = await api('GET', '/rest/v1/messages?student_id=eq.' + C.studentId + '&teacher_id=eq.' + encodeURIComponent(t) + '&order=created_at&select=from_role,body,created_at');
    const files = await api('GET', '/rest/v1/assignments?student_id=eq.' + C.studentId + '&teacher_id=eq.' + encodeURIComponent(t) + '&select=kind,title,file_path,created_at,uploader_role&order=created_at');
    const items = [
      ...rows.map(r => ({ t: r.created_at, html: `<div class="bubble ${r.from_role==='student'?'me':'them'}">${esc(r.body)}</div>` })),
      ...files.map(f => ({ t: f.created_at, html: `<div class="bubble ${f.uploader_role==='student'?'me':'them'}"><b>${f.kind==='homework'?'فرض':(f.kind==='correction'?'تصحيح':'إجابتي')}</b>: ${esc(f.title||'')}
        <div><button class="go" onclick="STU.openFile('${esc(f.file_path)}')">فتح الملف</button></div></div>` }))
    ].sort((a,b) => (a.t||'') < (b.t||'') ? -1 : 1);
    document.getElementById('smth').innerHTML = items.map(i => i.html).join('') +
      `<div class="card" style="background:#fff7f3">
        <input id="smtx" placeholder="اكتب رسالة (اختياري)">
        <div class="row"><input id="sTitle" placeholder="عنوان الإجابة (اختياري)"><input type="file" id="sFile"></div>
        <button class="go" onclick="STU.sendAll()">إرسال</button></div>`;
  },
  async openFile(path){
    try {
      const r = await fetch(C.url + '/storage/v1/object/sign/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'Content-Type':'application/json' }, body: JSON.stringify({ expiresIn: 600 }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.message || r.status);
      window.open(C.url + '/storage/v1' + j.signedURL, '_blank');
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async sendAll(){
    try {
      const text = document.getElementById('smtx').value.trim();
      const f = document.getElementById('sFile').files[0];
      if (!text && !f) { msg('اكتب رسالة أو اختر ملفاً'); return; }
      const t = document.getElementById('smt').value;
      if (text) await api('POST', '/rest/v1/messages', { teacher_id: t, student_id: C.studentId, from_role: 'student', body: text }, 'return=minimal');
      if (f) {
        const uid = JSON.parse(atob(C.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub;
        const path = uid + '/' + Date.now() + '-' + f.name.replace(/[^A-Za-z0-9._-]/g,'_');
        const r = await fetch(C.url + '/storage/v1/object/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'x-upsert':'true', 'Content-Type': f.type || 'application/octet-stream' }, body: f });
        if (!r.ok) throw new Error('رفع الملف: ' + (await r.text()));
        await api('POST', '/rest/v1/assignments', { teacher_id: t, student_id: C.studentId, kind: 'submission', title: document.getElementById('sTitle').value.trim(), file_path: path, uploader_id: uid, uploader_role: 'student' }, 'return=minimal');
      }
      STU.thread();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async sendFile(){
    try {
      const f = document.getElementById('sFile').files[0]; if (!f) { msg('اختر ملفاً'); return; }
      const t = document.getElementById('smt').value;
      const uid = JSON.parse(atob(C.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub;
      const path = uid + '/' + Date.now() + '-' + f.name.replace(/[^A-Za-z0-9._-]/g,'_');
      const r = await fetch(C.url + '/storage/v1/object/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'x-upsert':'true', 'Content-Type': f.type || 'application/octet-stream' }, body: f });
      if (!r.ok) throw new Error('رفع الملف: ' + (await r.text()));
      await api('POST', '/rest/v1/assignments', { teacher_id: t, student_id: C.studentId, kind: 'submission', title: document.getElementById('sTitle').value.trim(),
        file_path: path, uploader_id: uid, uploader_role: 'student' }, 'return=minimal');
      STU.thread();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async send(){
    const text = document.getElementById('smtx').value.trim(); if (!text) return;
    const t = document.getElementById('smt').value;
    try { await api('POST', '/rest/v1/messages', { teacher_id: t, student_id: C.studentId, from_role: 'student', body: text }, 'return=minimal'); STU.thread(); }
    catch(e){ msg('خطأ: ' + e.message); }
  }
};
window.STU = STU;
window.openStudent = async function(cfg){
  C = cfg;
  const tabs = TABS.map(([k,l]) => `<button onclick="STU.go('${k}')">${l}</button>`).join('');
  document.getElementById('homeBox').insertAdjacentHTML('beforeend', `<div class="card"><h2>حسابي</h2><div class="mtabs">${tabs}</div><div id="sMsg" class="msg"></div><div id="sBody"></div></div>`);
  try {
    const st = await api('GET', '/rest/v1/students?id=eq.' + C.studentId + '&select=name,level');
    if (st && st[0]) {
      const h = document.getElementById('hello');
      if (h) h.textContent = 'مرحباً: ' + st[0].name + ' - ' + st[0].level;
    }
  } catch(e) {}
  await STU.load();
  STU.status();
};
})();
