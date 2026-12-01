(function(){
let C = null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const inList = a => 'in.(' + a.map(x => '"' + String(x).replace(/"/g,'') + '"').join(',') + ')';
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(t || r.status);
  return t ? JSON.parse(t) : null;
}
function uidOf(tok){ const p = tok.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'); return JSON.parse(atob(p.padEnd(p.length + (4 - p.length % 4) % 4, '='))).sub; }
function msg(t){ const m = document.getElementById('tMsg'); if (m) m.textContent = t; }
function body(){ return document.getElementById('tBody'); }
let CLASSES = [], STUDENTS = {}, CUTOFF = 26, RATE_E = {};

async function init(){
  CLASSES = await api('GET', '/rest/v1/classes?teacher_id=eq.' + encodeURIComponent(C.teacherId) + '&select=id,level,subject');
  try { const s = await api('GET', '/rest/v1/settings?key=eq.cutoff_day&select=value'); if (s.length) CUTOFF = +s[0].value; } catch(e) {}
}
function periodFor(ym){ // period ends on CUTOFF of month ym
  const [y,m] = ym.split('-').map(Number);
  const end = `${y}-${String(m).padStart(2,'0')}-${String(CUTOFF).padStart(2,'0')}`;
  const pm = m === 1 ? [y-1, 12] : [y, m-1];
  const start = `${pm[0]}-${String(pm[1]).padStart(2,'0')}-${String(CUTOFF+1).padStart(2,'0')}`;
  return { start, end };
}
function monthOptions(){
  const out = []; const d = new Date();
  for (let i = -6; i <= 1; i++) { const x = new Date(d.getFullYear(), d.getMonth()+i, 1); out.push(x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')); }
  return out.reverse();
}
const TABS = [['acc','حسابي الشهري'],['arc','شتنبر 2026'],['stu','تلاميذي'],['msg','المحادثات'],['les','الدروس والملفات'],['nts','الملاحظات']];
function tabs(){ return `<div class="mtabs">${TABS.map(([k,l])=>`<button onclick="TCH.go('${k}')">${l}</button>`).join('')}</div><div id="tMsg" class="msg"></div><div id="tBody"></div>`; }

const TCH = {
  go(k){ ({ acc: TCH.acc, arc: TCH.arc, stu: TCH.stu, msg: TCH.msgs, les: TCH.les, nts: TCH.nts })[k](); },
  async arc(){
    const t = await api('GET', '/rest/v1/archive_teachers?month=eq.2026-09&select=pay,students');
    const st = await api('GET', '/rest/v1/archive_students?month=eq.2026-09&select=idx,name,price&order=idx');
    const pay = t.length ? Number(t[0].pay) : 0;
    body().innerHTML = `<h3>شتنبر 2026</h3>
      <div class="kpi">اجرتي<b>${pay.toLocaleString('en-US', {maximumFractionDigits:2})}</b></div>
      <div class="kpi">عدد التلاميذ<b>${st.length}</b></div>
      <table><tr><th>#</th><th class="n">التلميذ</th><th>السعر</th></tr>
      ${st.map(x => `<tr><td>${x.idx}</td><td class="n">${esc(x.name)}</td><td>${Number(x.price).toLocaleString('en-US')}</td></tr>`).join('') || '<tr><td colspan="3" class="note">لا يوجد أرشيف بعد</td></tr>'}</table>`;
  },
  async acc(){
    const opts = monthOptions();
    const ym = (document.getElementById('tm') || {}).value || opts[opts.length-1];
    body().innerHTML = `<h3>حسابي المالي</h3>
      <label>الفترة المنتهية في يوم ${CUTOFF} من: <select id="tm" onchange="TCH.acc()">${opts.map(o=>`<option ${o===ym?'selected':''}>${o}</option>`).join('')}</select></label>
      <div id="tacc">جاري الحساب...</div>`;
    const setl = await api('GET', '/rest/v1/teacher_settlements?teacher=eq.' + encodeURIComponent(C.teacherId) + '&select=period_end,due,advances,settled&order=period_end.desc&limit=12');
    const { start, end } = periodFor(ym);
    const ids = CLASSES.map(c => c.id);
    if (!ids.length) { document.getElementById('tacc').innerHTML = '<p class="note">لا توجد أقسام مرتبطة بحسابك.</p>'; return; }
    const rr = await api('POST', '/rest/v1/rpc/get_enrollment_rates', {});
    RATE_E = {}; rr.forEach(x => RATE_E[x.enrollment_id] = x.rate);
    const enr = await api('GET', '/rest/v1/enrollments?class_id=' + encodeURIComponent(inList(ids)) + '&price=gt.0&select=id,student_id,class_id');
    const eids = enr.map(e => e.id);
    const pays = eids.length ? await api('GET', '/rest/v1/payments?enrollment_id=' + encodeURIComponent(inList(eids)) + '&paid_on=gte.' + start + '&paid_on=lte.' + end + '&select=enrollment_id,amount') : [];
    const sids = [...new Set(enr.map(e => e.student_id))];
    const studs = sids.length ? await api('GET', '/rest/v1/students?id=' + encodeURIComponent(inList(sids)) + '&select=id,name') : [];
    studs.forEach(s => STUDENTS[s.id] = s.name);
    const advs = await api('GET', '/rest/v1/advances?teacher_id=eq.' + encodeURIComponent(C.teacherId) + '&adv_date=gte.' + start + '&adv_date=lte.' + end + '&select=amount,note');
    let total = 0; const lines = [];
    enr.forEach(e => {
      const paid = pays.filter(p => p.enrollment_id === e.id).reduce((a,p) => a + Number(p.amount), 0);
      if (!paid) return;
      const share = paid * Number(RATE_E[e.id] || 0); total += share;
      const c = CLASSES.find(x => x.id === e.class_id) || {};
      lines.push(`<tr><td class="n">${esc(STUDENTS[e.student_id] || e.student_id)}</td><td>${esc(c.level)} - ${esc(c.subject)}</td><td>${paid.toLocaleString('en-US')}</td><td>${Math.round((RATE_E[e.id]||0)*100)}%</td><td>${share.toLocaleString('en-US')}</td></tr>`);
    });
    const advTotal = advs.reduce((a,x) => a + Number(x.amount), 0);
    document.getElementById('tacc').innerHTML = `
      <p class="note">الفترة: من ${start} إلى ${end}</p>
      <div class="kpi">المستحق<b>${total.toLocaleString('en-US')}</b></div>
      <div class="kpi">التسبيقات<b>${advTotal.toLocaleString('en-US')}</b></div>
      <div class="kpi">الرصيد<b>${(total-advTotal).toLocaleString('en-US')}</b></div>
      <h4>التخليص الشهري</h4>
      <table><tr><th>نهاية الفترة</th><th>المستحق</th><th>التسبيقات</th><th>المخلّص</th></tr>
        ${setl.map(r => `<tr><td>${esc(r.period_end)}</td><td>${Number(r.due).toLocaleString('en-US')}</td><td>${Number(r.advances).toLocaleString('en-US')}</td><td><b>${Number(r.settled).toLocaleString('en-US')}</b></td></tr>`).join('') || '<tr><td colspan="4" class="note">لا يوجد تخليص بعد</td></tr>'}</table>
            <table><tr><th class="n">التلميذ</th><th>المادة</th><th>المدفوع</th><th>نسبتي</th><th>نصيبي</th></tr>${lines.join('') || '<tr><td colspan="5" class="note">لا توجد دفعات في هذه الفترة</td></tr>'}</table>`;
  },
  async stu(){
    const enr = await api('GET', '/rest/v1/enrollments?class_id=' + encodeURIComponent(inList(CLASSES.map(c=>c.id))) + '&price=gt.0&select=student_id,class_id');
    const sids = [...new Set(enr.map(e => e.student_id))];
    const studs = sids.length ? await api('GET', '/rest/v1/students?id=' + encodeURIComponent(inList(sids)) + '&select=id,name,level&order=name') : [];
    studs.forEach(s => STUDENTS[s.id] = s.name);
    body().innerHTML = `<h3>تلاميذي (${studs.length})</h3>
      <table><tr><th class="n">التلميذ</th><th>المستوى</th><th>المواد عندي</th></tr>
      ${studs.map(s => {
        const mine = enr.filter(e => e.student_id === s.id).map(e => { const c = CLASSES.find(x=>x.id===e.class_id)||{}; return c.subject; });
        return `<tr><td class="n">${esc(s.name)}</td><td>${esc(s.level)}</td><td>${esc(mine.join(' / '))}</td></tr>`; }).join('')}</table>`;
  },
  async msgs(){
    const enr = await api('GET', '/rest/v1/enrollments?class_id=' + encodeURIComponent(inList(CLASSES.map(c=>c.id))) + '&select=student_id');
    const sids = [...new Set(enr.map(e => e.student_id))];
    const studs = sids.length ? await api('GET', '/rest/v1/students?id=' + encodeURIComponent(inList(sids)) + '&select=id,name&order=name') : [];
    studs.forEach(s => STUDENTS[s.id] = s.name);
    body().innerHTML = `<h3>المحادثات مع التلاميذ</h3>
      <select id="mst" onchange="TCH.thread()">${studs.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
      <div id="mth"></div>`;
    TCH.thread();
  },
  async thread(){
    const sid = document.getElementById('mst').value; if (!sid) return;
    const rows = await api('GET', '/rest/v1/messages?teacher_id=eq.' + encodeURIComponent(C.teacherId) + '&student_id=eq.' + sid + '&order=created_at&select=from_role,body,created_at');
    const files = await api('GET', '/rest/v1/assignments?teacher_id=eq.' + encodeURIComponent(C.teacherId) + '&student_id=eq.' + sid + '&select=kind,title,file_path,created_at,uploader_role&order=created_at');
    const items = [
      ...rows.map(r => ({ t: r.created_at, html: `<div class="bubble ${r.from_role==='teacher'?'me':'them'}">${esc(r.body)}<div class="note">${esc((r.created_at||'').slice(0,16).replace('T',' '))}</div></div>` })),
      ...files.map(f => ({ t: f.created_at, html: `<div class="bubble ${f.uploader_role==='teacher'?'me':'them'}"><b>${f.kind==='homework'?'فرض':(f.kind==='correction'?'تصحيح':'إجابة التلميذ')}</b>: ${esc(f.title||'')}
        <div><button class="go" onclick="TCH.openFile('${esc(f.file_path)}')">فتح الملف</button></div><div class="note">${esc((f.created_at||'').slice(0,16).replace('T',' '))}</div></div>` }))
    ].sort((a,b) => (a.t||'') < (b.t||'') ? -1 : 1);
    document.getElementById('mth').innerHTML = items.map(i => i.html).join('') +
      `<div class="card" style="background:#fff7f3">
        <input id="mtx" placeholder="اكتب رسالة (اختياري)">
        <div class="row"><select id="mKind"><option value="homework">فرض</option><option value="correction">تصحيح</option></select>
        <input id="mTitle" placeholder="عنوان الفرض (اختياري)"><input type="file" id="mFile"></div>
        <button class="go" onclick="TCH.sendAll(${sid})">إرسال</button></div>`;
  },
  async openFile(path){
    try {
      const r = await fetch(C.url + '/storage/v1/object/sign/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'Content-Type':'application/json' }, body: JSON.stringify({ expiresIn: 600 }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.message || r.status);
      window.open(C.url + '/storage/v1' + j.signedURL, '_blank');
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async sendAll(sid){
    try {
      const text = document.getElementById('mtx').value.trim();
      const f = document.getElementById('mFile').files[0];
      if (!text && !f) { msg('اكتب رسالة أو اختر ملفاً'); return; }
      if (text) await api('POST', '/rest/v1/messages', { teacher_id: C.teacherId, student_id: sid, from_role: 'teacher', body: text }, 'return=minimal');
      if (f) await TCH.uploadOne(sid, f, document.getElementById('mKind').value, document.getElementById('mTitle').value.trim());
      TCH.thread();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async uploadOne(sid, f, kind, title){
    const uid = JSON.parse(atob(C.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub;
    const path = uid + '/' + Date.now() + '-' + f.name.replace(/[^A-Za-z0-9._-]/g,'_');
    const r = await fetch(C.url + '/storage/v1/object/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'x-upsert':'true', 'Content-Type': f.type || 'application/octet-stream' }, body: f });
    if (!r.ok) throw new Error('رفع الملف: ' + (await r.text()));
    await api('POST', '/rest/v1/assignments', { teacher_id: C.teacherId, student_id: sid, kind, title, file_path: path, uploader_id: uid, uploader_role: 'teacher' }, 'return=minimal');
  },
  async sendFile(sid){
    try {
      const f = document.getElementById('mFile').files[0]; if (!f) { msg('اختر ملفاً'); return; }
      const uid = JSON.parse(atob(C.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub;
      const path = uid + '/' + Date.now() + '-' + f.name.replace(/[^A-Za-z0-9._-]/g,'_');
      const r = await fetch(C.url + '/storage/v1/object/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'x-upsert':'true', 'Content-Type': f.type || 'application/octet-stream' }, body: f });
      if (!r.ok) throw new Error('رفع الملف: ' + (await r.text()));
      await api('POST', '/rest/v1/assignments', { teacher_id: C.teacherId, student_id: sid, kind: document.getElementById('mKind').value,
        title: document.getElementById('mTitle').value.trim(), file_path: path, uploader_id: uid, uploader_role: 'teacher' }, 'return=minimal');
      TCH.thread();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async send(sid){
    const text = document.getElementById('mtx').value.trim(); if (!text) return;
    try { await api('POST', '/rest/v1/messages', { teacher_id: C.teacherId, student_id: sid, from_role: 'teacher', body: text }, 'return=minimal'); TCH.thread(); }
    catch(e){ msg('خطأ: ' + e.message); }
  },
  async les(){
    body().innerHTML = `<h3>درس جديد</h3>
      <select id="lc">${CLASSES.map(c=>`<option value="${esc(c.id)}">${esc(c.level)} - ${esc(c.subject)}</option>`).join('')}</select>
      <input id="lt" placeholder="عنوان الدرس">
      <textarea id="lb" rows="4" placeholder="نص الدرس" style="width:100%"></textarea>
      <textarea id="le" rows="3" placeholder="التمارين" style="width:100%"></textarea>
      <input id="lv" placeholder="رابط فيديو (YouTube أو Drive)">
      <label>ملف PDF أو فيديو من جهازك: <input type="file" id="lf"></label>
      <button class="go" onclick="TCH.saveLesson()">حفظ الدرس</button>
      <div id="lsl"></div>`;
    TCH.lessonList();
  },
  async saveLesson(){
    try {
      let pdf = '';
      const f = document.getElementById('lf').files[0];
      if (f) {
        const path = uidOf(C.token) + '/' + Date.now() + '-' + f.name.replace(/[^A-Za-z0-9._-]/g,'_');
        const r = await fetch(C.url + '/storage/v1/object/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'x-upsert':'true', 'Content-Type': f.type || 'application/octet-stream' }, body: f });
        if (!r.ok) throw new Error('رفع الملف: ' + (await r.text()));
        pdf = path;
      }
      await api('POST', '/rest/v1/lessons', { teacher_id: C.teacherId, class_id: document.getElementById('lc').value,
        title: document.getElementById('lt').value, body: document.getElementById('lb').value,
        exercises: document.getElementById('le').value, video_url: document.getElementById('lv').value, pdf_url: pdf }, 'return=minimal');
      msg('تم حفظ الدرس'); TCH.lessonList();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async lessonList(){
    const rows = await api('GET', '/rest/v1/lessons?teacher_id=eq.' + encodeURIComponent(C.teacherId) + '&order=lesson_date.desc&select=id,title,lesson_date,class_id,pdf_url,video_url');
    document.getElementById('lsl').innerHTML = `<h4>دروسي (${rows.length})</h4><table><tr><th class="n">العنوان</th><th>التاريخ</th><th>القسم</th><th>ملف</th></tr>
      ${rows.map(r=>{ const c = CLASSES.find(x=>x.id===r.class_id)||{}; return `<tr><td class="n">${esc(r.title)}</td><td>${esc(r.lesson_date)}</td><td>${esc(c.level||'')} - ${esc(c.subject||'')}</td><td>${r.pdf_url?'مرفوع':(r.video_url?'رابط':'-')}</td></tr>`; }).join('')}</table>`;
  },
  async nts(){
    const enr = await api('GET', '/rest/v1/enrollments?class_id=' + encodeURIComponent(inList(CLASSES.map(c=>c.id))) + '&select=student_id');
    const sids = [...new Set(enr.map(e => e.student_id))];
    const studs = sids.length ? await api('GET', '/rest/v1/students?id=' + encodeURIComponent(inList(sids)) + '&select=id,name&order=name') : [];
    const notes = await api('GET', '/rest/v1/notes?teacher_id=eq.' + encodeURIComponent(C.teacherId) + '&select=student_id,body');
    body().innerHTML = `<h3>ملاحظاتي على التلاميذ</h3><table><tr><th class="n">التلميذ</th><th class="n">الملاحظة</th><th></th></tr>
      ${studs.map(s => { const n = notes.find(x=>x.student_id===s.id)||{body:''}; return `<tr><td class="n">${esc(s.name)}</td>
        <td><input id="nt${s.id}" value="${esc(n.body)}" style="width:100%"></td>
        <td><button class="go" onclick="TCH.saveNote(${s.id})">حفظ</button></td></tr>`; }).join('')}</table>`;
  },
  async saveNote(sid){
    try {
      const v = document.getElementById('nt'+sid).value.trim();
      await api('POST', '/rest/v1/notes?on_conflict=teacher_id,student_id', { teacher_id: C.teacherId, student_id: sid, body: v, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal');
      msg('تم حفظ الملاحظة');
    } catch(e){ msg('خطأ: ' + e.message); }
  }
};
window.TCH = TCH;
window.openTeacher = async function(cfg){
  C = cfg;
  const card = document.getElementById('homeBox');
  card.insertAdjacentHTML('beforeend', `<div class="card"><h2>لوحة الأستاذ</h2>${tabs()}</div>`);
  await init();
  TCH.acc();
};
})();
