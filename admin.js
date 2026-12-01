(function(){
let C = null, TEACHERS = [], STUDENTS = [], HAS = new Set();
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const PREFIX = { '2BIOF':'bf2', 'TC':'tc', '1Bac':'1b', '2Bac-T':'bt2', '2Bac-SM':'sm2' };
function prefixOf(level){
  if (PREFIX[level]) return PREFIX[level];
  return level.replace(/[^A-Za-z0-9]/g,'').toLowerCase().slice(0,3) || 'st';
}
function msg(t){ const m = document.getElementById('aMsg'); if (m) m.textContent = t; }
function bmsg(t){ const m = document.getElementById('bMsg'); if (m) m.textContent = t; }
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null;
}
async function callFn(body){
  const res = await fetch(C.url + '/functions/v1/create-account', {
    method: 'POST', headers: { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || res.status);
  return j;
}
const ADM = {
  roleChanged(){
    const r = document.getElementById('aRole').value;
    document.getElementById('aTeacher').style.display = r === 'teacher' ? '' : 'none';
    document.getElementById('aUser').style.display = (r === 'manager' || r === 'admin') ? '' : 'none';
    document.getElementById('aEmail').style.display = 'none';
    document.getElementById('aStudent').style.display = r === 'student' ? '' : 'none';
  },
  async create(){
    const r = document.getElementById('aRole').value;
    const pass = document.getElementById('aPass').value;
    const body = { role: r, password: pass };
    if (r === 'teacher') {
      body.teacher_id = document.getElementById('aTeacherSel').value;
      body.email = (window.TEACHER_SLUG||{})[body.teacher_id] + '@tactiques.local';
    } else if (r === 'admin') {
      const u = document.getElementById('aUser').value.trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,}$/.test(u)) { msg('اسم الدخول بالإنجليزية (3 أحرف على الأقل)'); return; }
      body.email = u + '@tactiques.local';
    } else if (r === 'manager') {
      const u = document.getElementById('aUser').value.trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,}$/.test(u)) { msg('اسم الدخول بالإنجليزية (3 أحرف على الأقل)'); return; }
      body.email = u + '@tactiques.local';
    } else {
      body.student_id = +document.getElementById('aStudentSel').value;
      body.email = document.getElementById('aStudentUser').value.trim().toLowerCase() + '@tactiques.local';
    }
    if (!body.password) { msg('أدخل كلمة المرور'); return; }
    try { await callFn(body); msg('تم إنشاء الحساب'); ADM.list(); }
    catch(e){ msg('خطأ: ' + e.message); }
  },
  async addTeacher(){
    const name = document.getElementById('nTName').value.trim();
    const user = document.getElementById('nTUser').value.trim().toLowerCase();
    const pass = document.getElementById('nTPass').value;
    if (!name) { msg('اكتب اسم الأستاذ'); return; }
    if (!/^[a-z0-9._-]{3,}$/.test(user)) { msg('اسم الدخول بالإنجليزية (3 أحرف على الأقل)'); return; }
    if (!pass || pass.length < 6) { msg('كلمة المرور 6 أحرف على الأقل'); return; }
    try {
      await api('POST', '/rest/v1/teachers', { id: name, name: name, active: true }, 'return=minimal');
      await callFn({ role: 'teacher', teacher_id: name, email: user + '@tactiques.local', password: pass });
      msg('تمت إضافة ' + name + ' وإنشاء حسابه باسم الدخول ' + user);
      ADM.list();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async list(){
    const rows = await api('POST', '/rest/v1/rpc/list_accounts', {});
    const RL = { admin:'مسؤول', manager:'مسيّر', teacher:'أستاذ', student:'تلميذ' };
    window.ACC_ROWS = rows;
    ADM.renderAccounts(rows);
  },
  renderAccounts(all){
    const RL = { admin:'مسؤول', manager:'مسيّر', teacher:'أستاذ', student:'تلميذ' };
    const q = (document.getElementById('aSearch') || {}).value || '';
    const k = q.trim().toLowerCase();
    const rows = all.filter(p => !k || (p.username||'').toLowerCase().includes(k) || (p.student_name||'').toLowerCase().includes(k) || (p.teacher_id||'').toLowerCase().includes(k));
    if (!document.getElementById('aSearch')) document.getElementById('aList').innerHTML = `<input id="aSearch" placeholder="ابحث بالاسم أو اسم الدخول" oninput="ADMACC.renderAccounts(window.ACC_ROWS)" style="width:100%"><div id="aTable"></div>`;
    document.getElementById('aTable').innerHTML = `<p class="note">عدد الحسابات: ${rows.length} من ${all.length}. كلمات المرور لا تُعرض (مشفّرة)، ويمكن تغييرها بالزر.</p>
      <table><tr><th class="n">الدور</th><th class="n">اسم الدخول</th><th class="n">الاسم</th><th>تغيير كلمة المرور</th></tr>
      ${rows.map(p => `<tr><td>${esc(RL[p.role]||p.role)}</td><td class="n">${esc(p.username)}</td>
        <td class="n">${esc(p.student_name || p.teacher_id || '')}</td>
        <td>${p.role === 'admin' ? '-' : `<div class="row"><input type="password" id="np_${p.user_id}" placeholder="كلمة جديدة" style="width:120px"><button class="go" onclick="ADMACC.resetPass('${esc(p.username)}','${esc(p.role)}','${esc(p.teacher_id||'')}','${p.student_id||''}')">تغيير</button> <button class="go" onclick="ADMACC.rename('${p.user_id}','${esc(p.username)}')">اسم الدخول</button></div>`}</td></tr>`).join('')}</table>`;
  },
  async rename(userId, oldName){
    const nu = prompt('اسم الدخول الجديد بالإنجليزية (الحالي: ' + oldName + '):');
    if (!nu) return;
    try {
      await callFn({ action: 'rename', user_id: userId, username: nu });
      msg('تم تغيير اسم الدخول إلى ' + nu.toLowerCase()); ADM.list();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async resetPass(username, role, teacherId, studentId){
    try {
      const pass = (document.getElementById('np_' + username) || {}).value;
      const inp = [...document.querySelectorAll('input[type=password]')].find(i => i.id.startsWith('np_') && i.closest('tr') && i.closest('tr').innerHTML.includes(username));
      const newPass = inp ? inp.value : pass;
      if (!newPass || newPass.length < 6) { msg('كلمة المرور الجديدة 6 أحرف على الأقل'); return; }
      const body = { role, password: newPass, email: username + '@tactiques.local' };
      if (role === 'teacher') body.teacher_id = teacherId;
      if (role === 'student') body.student_id = +studentId;
      await callFn(body);
      msg('تم تغيير كلمة مرور ' + username);
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async showBulk(){
    const lvl = document.getElementById('bLevel').value;
    const pass = document.getElementById('bPass').value;
    const list = STUDENTS.filter(s => s.level === lvl);
    const pending = list.filter(s => !HAS.has(s.id));
    document.getElementById('bList').innerHTML = `<p class="note">${list.length} تلميذ في هذا المستوى، ${list.length - pending.length} لديهم حساب بالفعل.</p>
      <table><tr><th class="n">التلميذ</th><th>المستوى</th><th>اسم المستخدم</th></tr>
      ${pending.map(s => `<tr><td class="n">${esc(s.name)}</td><td>${esc(s.level)}</td>
        <td><input id="u${s.id}" value="${prefixOf(s.level)}${s.id}" style="width:110px"></td></tr>`).join('')}</table>
      <button class="go" onclick="ADMACC.runBulk()">إنشاء حسابات الظاهرين (${pending.length})</button>`;
    window.BULK_PASS = pass;
  },
  async runBulk(){
    const lvl = document.getElementById('bLevel').value;
    const pass = document.getElementById('bPass').value;
    if (!pass || pass.length < 6) { bmsg('كلمة المرور المؤقتة 6 أحرف على الأقل'); return; }
    const list = STUDENTS.filter(s => s.level === lvl && !HAS.has(s.id));
    let ok = 0; const errs = [];
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const u = (document.getElementById('u' + s.id).value || '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,}$/.test(u)) { errs.push(s.name + ': اسم المستخدم غير صالح'); continue; }
      bmsg('جاري الإنشاء ' + (i+1) + ' من ' + list.length + '...');
      try { await callFn({ role: 'student', student_id: s.id, email: u + '@tactiques.local', password: pass }); ok++; HAS.add(s.id); }
      catch(e){ errs.push(s.name + ': ' + e.message); }
    }
    bmsg('تم إنشاء ' + ok + ' حساباً. الأخطاء: ' + errs.length + (errs.length ? ' - ' + errs.slice(0,5).join(' | ') : ''));
    ADM.showBulk();
  }
};
window.TEACHER_SLUG = {"رشيد": "rachid", "حمزة": "hamza", "منصف": "mansef", "دهبي": "dahbi", "معاد": "moad", "أحمد": "ahmed", "المغربي": "maghribi", "سعيد": "said", "دوا": "dewa", "ساخي": "sakhi", "فؤاد": "fouad", "أمين": "amine", "خالد": "khaled", "شهبوب": "shahboub"};
window.openAdminAccounts = async function(cfg){
  C = cfg;
  TEACHERS = await api('GET', '/rest/v1/teachers?select=id&order=id');
  STUDENTS = await api('GET', '/rest/v1/students?select=id,name,level&order=name&limit=2000');
  const sp = await api('GET', '/rest/v1/profiles?select=student_id&role=eq.student');
  HAS = new Set(sp.map(p => p.student_id).filter(Boolean));
  const card = document.getElementById('homeBox');
  card.insertAdjacentHTML('beforeend', `<div class="card"><h2>إنشاء الحسابات (المسؤول)</h2>
    <h3>حساب واحد</h3>
    <div class="card" style="background:#fff7f3">
      <h4>أستاذ جديد</h4>
      <div class="row"><input id="nTName" placeholder="اسم الأستاذ (مثل سمير)">
        <input id="nTUser" placeholder="اسم الدخول بالإنجليزية (مثل samir)">
        <input type="password" id="nTPass" placeholder="كلمة مرور مؤقتة">
        <button class="go" onclick="ADMACC.addTeacher()">إضافة الأستاذ وإنشاء حسابه</button></div>
    </div>
    <select id="aRole" onchange="ADMACC.roleChanged()"><option value="teacher">أستاذ</option><option value="student">تلميذ</option><option value="manager">مسيّر</option><option value="admin">مسؤول</option></select>
    <div id="aTeacher"><select id="aTeacherSel">${TEACHERS.map(t=>`<option>${esc(t.id)}</option>`).join('')}</select></div>
    <div id="aStudent" style="display:none"><select id="aStudentSel">${STUDENTS.map(s=>`<option value="${s.id}">${esc(s.name)} (${esc(s.level)})</option>`).join('')}</select>
      <input id="aStudentUser" placeholder="اسم المستخدم (مثل bf21001)"></div>
    <input id="aUser" placeholder="اسم دخول المسيّر بالإنجليزية (مثل omar)" style="display:none">
    <input id="aEmail" style="display:none">
    <input id="aPass" type="password" placeholder="كلمة مرور مؤقتة">
    <button class="go" onclick="ADMACC.create()">إنشاء الحساب</button>
    <div id="aMsg" class="msg"></div>
    <h3>حسابات التلاميذ دفعة واحدة</h3>
    <select id="bLevel" onchange="ADMACC.showBulk()">${[...new Set(STUDENTS.map(s => s.level))].sort().map(l => `<option>${esc(l)}</option>`).join('')}</select>
    <input id="bPass" type="password" placeholder="كلمة مرور مؤقتة للجميع" oninput="">
    <button class="go" onclick="ADMACC.showBulk()">عرض التلاميذ</button>
    <div id="bList"></div>
    <div id="bMsg" class="msg"></div>
    <h3>الحسابات الموجودة</h3><div id="aList"></div></div>`);
  window.ADMACC = ADM;
  ADM.list();
};
})();
