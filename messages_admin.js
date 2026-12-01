(function(){
let C = null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null;
}
function msg(t){ const m = document.getElementById('mMsg'); if (m) m.textContent = t; }
const MS = {
  async show(){
    const k = document.getElementById('mKind').value;
    const body = document.getElementById('mBody');
    if (k === 'msgs') {
      const rows = await api('GET', '/rest/v1/messages?select=id,teacher_id,student_id,from_role,body,created_at&order=created_at.desc&limit=300');
      const sts = await api('GET', '/rest/v1/students?select=id,name');
      const nm = {}; sts.forEach(s => nm[s.id] = s.name);
      body.innerHTML = `<p class="note">آخر ${rows.length} رسالة</p><table><tr><th class="n">الوقت</th><th class="n">الأستاذ</th><th class="n">التلميذ</th><th>من</th><th class="n">الرسالة</th></tr>
        ${rows.map(r => `<tr><td>${esc((r.created_at||'').slice(0,16).replace('T',' '))}</td><td class="n">${esc(r.teacher_id)}</td><td class="n">${esc(nm[r.student_id]||r.student_id)}</td>
          <td>${r.from_role==='teacher'?'الأستاذ':'التلميذ'}</td><td class="n">${esc(r.body)}</td></tr>`).join('')}</table>`;
    } else {
      const rows = await api('GET', '/rest/v1/assignments?select=id,created_at,teacher_id,student_id,kind,title,file_path,uploader_role&order=created_at.desc&limit=300');
      const KL = { homework:'فرض', submission:'إجابة التلميذ', correction:'تصحيح' };
      body.innerHTML = `<table><tr><th class="n">الوقت</th><th>النوع</th><th class="n">العنوان</th><th class="n">الأستاذ</th><th>التلميذ</th><th>الملف</th></tr>
        ${rows.map(r => `<tr><td>${esc((r.created_at||'').slice(0,16).replace('T',' '))}</td><td>${esc(KL[r.kind]||r.kind)}</td><td class="n">${esc(r.title)}</td>
          <td class="n">${esc(r.teacher_id||'')}</td><td>${esc(r.student_id||'')}</td>
          <td><button class="go" onclick="MSG.open('${esc(r.file_path)}')">فتح</button></td></tr>`).join('') || '<tr><td colspan="6" class="note">لا توجد فروض بعد</td></tr>'}</table>
        <h4>رفع فرض أو تصحيح</h4>
        <div class="row"><select id="uKind"><option value="homework">فرض</option><option value="correction">تصحيح</option></select>
          <input id="uTitle" placeholder="عنوان الفرض">
          <input id="uTeacher" placeholder="الأستاذ (اسمه كما في القائمة)">
          <input id="uStudent" placeholder="رقم التلميذ (اختياري)" style="width:140px">
          <input type="file" id="uFile"><button class="go" onclick="MSG.upload()">رفع</button></div>`;
    }
  },
  async open(path){
    try {
      const r = await fetch(C.url + '/storage/v1/object/sign/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'Content-Type':'application/json' }, body: JSON.stringify({ expiresIn: 600 }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.message || r.status);
      window.open(C.url + '/storage/v1' + j.signedURL, '_blank');
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async upload(){
    try {
      const f = document.getElementById('uFile').files[0];
      if (!f) { msg('اختر ملفاً'); return; }
      const uid = JSON.parse(atob(C.token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub;
      const path = uid + '/' + Date.now() + '-' + f.name.replace(/[^A-Za-z0-9._-]/g,'_');
      const r = await fetch(C.url + '/storage/v1/object/files/' + path, { method:'POST', headers:{ apikey: C.key, Authorization:'Bearer ' + C.token, 'x-upsert':'true', 'Content-Type': f.type || 'application/octet-stream' }, body: f });
      if (!r.ok) throw new Error('رفع الملف: ' + (await r.text()));
      await api('POST', '/rest/v1/assignments', { kind: document.getElementById('uKind').value, title: document.getElementById('uTitle').value.trim(),
        teacher_id: document.getElementById('uTeacher').value.trim() || null, student_id: +document.getElementById('uStudent').value || null,
        file_path: path, uploader_id: uid, uploader_role: 'admin' }, 'return=minimal');
      msg('تم الرفع'); MS.show();
    } catch(e){ msg('خطأ: ' + e.message); }
  }
};
window.MSG = MS;
window.openMessages = async function(cfg){
  C = cfg;
  document.getElementById('homeBox').insertAdjacentHTML('beforeend', `<div class="card"><h2>الرسائل والفروض (المسؤول)</h2>
    <select id="mKind" onchange="MSG.show()"><option value="msgs">الرسائل بين الأساتذة والتلاميذ</option><option value="assign">الفروض والتصحيحات</option></select>
    <div id="mMsg" class="msg"></div><div id="mBody"></div></div>`);
  MS.show();
};
})();
