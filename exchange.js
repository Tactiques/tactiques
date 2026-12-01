(function(){
let C = null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const inL = a => 'in.(' + a.map(x => '"' + String(x).replace(/"/g,'') + '"').join(',') + ')';
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null;
}
function uid(){ return JSON.parse(atob(C.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub; }
function msg(t){ const m = document.getElementById('xMsg'); if (m) m.textContent = t; }
const KL = { homework:'فرض', submission:'إجابة التلميذ', correction:'تصحيح' };
async function openFile(path){
  try {
    const r = await fetch(C.url + '/storage/v1/object/sign/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'Content-Type':'application/json' }, body: JSON.stringify({ expiresIn: 600 }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.message || r.status);
    window.open(C.url + '/storage/v1' + j.signedURL, '_blank');
  } catch(e){ msg('خطأ: ' + e.message); }
}
async function upload(file){
  const path = uid() + '/' + Date.now() + '-' + file.name.replace(/[^A-Za-z0-9._-]/g,'_');
  const r = await fetch(C.url + '/storage/v1/object/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'x-upsert':'true', 'Content-Type': file.type || 'application/octet-stream' }, body: file });
  if (!r.ok) throw new Error('رفع الملف: ' + (await r.text()));
  return path;
}
const XC = {
  openFile,
  async teacherSend(sid){
    try {
      const f = document.getElementById('xFile').files[0];
      const kind = document.getElementById('xKind').value;
      const title = document.getElementById('xTitle').value.trim();
      if (!f) { msg('اختر ملفاً'); return; }
      const path = await upload(f);
      await api('POST', '/rest/v1/assignments', { teacher_id: C.teacherId, student_id: sid, kind, title, file_path: path, uploader_id: uid(), uploader_role: 'teacher' }, 'return=minimal');
      msg('تم الإرسال'); XC.teacherList(sid);
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async teacherList(sid){
    const rows = await api('GET', '/rest/v1/assignments?teacher_id=eq.' + encodeURIComponent(C.teacherId) + '&student_id=eq.' + sid + '&select=id,created_at,kind,title,file_path&order=created_at.desc');
    document.getElementById('xList').innerHTML = `<table><tr><th class="n">الوقت</th><th>النوع</th><th class="n">العنوان</th><th>الملف</th></tr>
      ${rows.map(r => `<tr><td>${esc((r.created_at||'').slice(0,16).replace('T',' '))}</td><td>${esc(KL[r.kind]||r.kind)}</td><td class="n">${esc(r.title)}</td>
        <td><button class="go" onclick="XCH.openFile('${esc(r.file_path)}')">فتح</button></td></tr>`).join('') || '<tr><td colspan="4" class="note">لا توجد ملفات بعد</td></tr>'}</table>`;
  },
  async teacherPick(){
    const cl = await api('GET', '/rest/v1/classes?teacher_id=eq.' + encodeURIComponent(C.teacherId) + '&select=id');
    const en = cl.length ? await api('GET', '/rest/v1/enrollments?class_id=' + encodeURIComponent(inL(cl.map(c=>c.id))) + '&price=gt.0&select=student_id') : [];
    const sids = [...new Set(en.map(e => e.student_id))];
    const studs = sids.length ? await api('GET', '/rest/v1/students?id=' + encodeURIComponent('in.(' + sids.join(',') + ')') + '&select=id,name&order=name') : [];
    document.getElementById('xBody').innerHTML = `<select id="xStu" onchange="XCH.teacherList(+this.value)">${studs.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
      <div class="row"><select id="xKind"><option value="homework">فرض</option><option value="correction">تصحيح</option></select>
      <input id="xTitle" placeholder="عنوان الفرض أو التصحيح"><input type="file" id="xFile">
      <button class="go" onclick="XCH.teacherSend(+document.getElementById('xStu').value)">إرسال للتلميذ</button></div>
      <div id="xList"></div>`;
    if (studs.length) XC.teacherList(studs[0].id);
  },
  async studentPick(){
    const en = await api('GET', '/rest/v1/enrollments?student_id=eq.' + C.studentId + '&price=gt.0&select=class_id');
    const cl = en.length ? await api('GET', '/rest/v1/classes?id=' + encodeURIComponent(inL(en.map(e=>e.class_id))) + '&select=id,teacher_id') : [];
    const teachers = [...new Set(cl.map(c => c.teacher_id).filter(Boolean))];
    const rows = await api('GET', '/rest/v1/assignments?student_id=eq.' + C.studentId + '&select=id,created_at,kind,title,file_path,teacher_id&order=created_at.desc');
    document.getElementById('xBody').innerHTML = `<h4>الفروض والتصحيحات</h4>
      <table><tr><th class="n">الوقت</th><th>النوع</th><th class="n">العنوان</th><th>الملف</th></tr>
      ${rows.map(r => `<tr><td>${esc((r.created_at||'').slice(0,16).replace('T',' '))}</td><td>${esc(KL[r.kind]||r.kind)}</td><td class="n">${esc(r.title)}</td>
        <td><button class="go" onclick="XCH.openFile('${esc(r.file_path)}')">فتح</button></td></tr>`).join('') || '<tr><td colspan="4" class="note">لا توجد ملفات بعد</td></tr>'}</table>
      <h4>إرسال إجابة للأستاذ</h4>
      <div class="row"><select id="xT">${teachers.map(t=>`<option>${esc(t)}</option>`).join('')}</select>
        <input id="xTitle" placeholder="عنوان الإجابة"><input type="file" id="xFile">
        <button class="go" onclick="XCH.studentSend()">إرسال</button></div>`;
  },
  async studentSend(){
    try {
      const f = document.getElementById('xFile').files[0];
      const t = document.getElementById('xT').value;
      if (!f) { msg('اختر ملفاً'); return; }
      const path = await upload(f);
      await api('POST', '/rest/v1/assignments', { teacher_id: t, student_id: C.studentId, kind: 'submission', title: document.getElementById('xTitle').value.trim(), file_path: path, uploader_id: uid(), uploader_role: 'student' }, 'return=minimal');
      msg('تم إرسال الإجابة للأستاذ'); XC.studentPick();
    } catch(e){ msg('خطأ: ' + e.message); }
  }
};
window.XCH = XC;
window.openExchange = async function(cfg){
  C = cfg;
  const card = document.getElementById('homeBox');
  if (C.role === 'teacher') {
    card.insertAdjacentHTML('beforeend', `<div class="card"><h2>الفروض والتصحيحات</h2><div id="xMsg" class="msg"></div><div id="xBody"></div></div>`);
    XC.teacherPick();
  } else {
    card.insertAdjacentHTML('beforeend', `<div class="card"><h2>فروضي وتصحيحاتي</h2><div id="xMsg" class="msg"></div><div id="xBody"></div></div>`);
    XC.studentPick();
  }
};
})();
