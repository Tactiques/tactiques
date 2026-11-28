(function(){
let C = null, TEACHERS = [], STUDENTS = [];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function api(method, path, body){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null;
}
function msg(t){ const m = document.getElementById('aMsg'); if (m) m.textContent = t; }
const ADM = {
  roleChanged(){
    const r = document.getElementById('aRole').value;
    document.getElementById('aTeacher').style.display = r === 'teacher' ? '' : 'none';
    document.getElementById('aStudent').style.display = r === 'student' ? '' : 'none';
    document.getElementById('aEmail').style.display = r === 'manager' ? '' : 'none';
    document.getElementById('aUser').style.display = r === 'manager' ? '' : 'none';
  },
  async create(){
    const r = document.getElementById('aRole').value;
    const pass = document.getElementById('aPass').value;
    let email = document.getElementById('aEmail').value.trim();
    const uname = document.getElementById('aUser').value.trim().toLowerCase();
    if (r === 'manager') { if (!/^[a-z0-9._-]{3,}$/.test(uname)) { msg('اسم الدخول بالحروف اللاتينية (3 أحرف على الأقل)'); return; } email = uname + '@tactiques.local'; }
    const body = { role: r, password: pass };
    if (r === 'teacher') { body.teacher_id = document.getElementById('aTeacherSel').value; email = (window.TEACHER_SLUG||{})[body.teacher_id] + '@tactiques.local'; }
    if (r === 'student') { body.student_id = +document.getElementById('aStudentSel').value; email = 's' + body.student_id + '@tactiques.local'; }
    body.email = email;
    if (!email || !pass || email.startsWith('undefined')) { msg('أكمل البيانات'); return; }
    try {
      const res = await fetch(C.url + '/functions/v1/create-account', {
        method: 'POST', headers: { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || res.status);
      msg('تم إنشاء الحساب' + (r === 'student' ? ' (دخول التلميذ برقم بصمته)' : r === 'teacher' ? ' (دخول الأستاذ باسمه)' : ''));
      ADM.list();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async list(){
    const rows = await api('GET', '/rest/v1/profiles?select=user_id,role,teacher_id,student_id&order=role');
    document.getElementById('aList').innerHTML = `<table><tr><th class="n">الدور</th><th class="n">المعرّف</th></tr>
      ${rows.map(p => `<tr><td>${esc(p.role)}</td><td class="n">${esc(p.teacher_id || p.student_id || p.user_id)}</td></tr>`).join('')}</table>`;
  }
};
window.TEACHER_SLUG = {"رشيد": "rachid", "حمزة": "hamza", "منصف": "mansef", "دهبي": "dahbi", "معاد": "moad", "أحمد": "ahmed", "المغربي": "maghribi", "سعيد": "said", "دوا": "dewa", "ساخي": "sakhi", "فؤاد": "fouad", "أمين": "amine", "خالد": "khaled", "شهبوب": "shahboub"};
window.openAdminAccounts = async function(cfg){
  C = cfg;
  TEACHERS = await api('GET', '/rest/v1/teachers?select=id&order=id');
  STUDENTS = await api('GET', '/rest/v1/students?select=id,name,level&order=name&limit=2000');
  const card = document.getElementById('homeBox');
  card.insertAdjacentHTML('beforeend', `<div class="card"><h2>إنشاء الحسابات (المسؤول)</h2>
    <select id="aRole" onchange="ADMACC.roleChanged()"><option value="teacher">أستاذ</option><option value="student">تلميذ</option><option value="manager">مسيّر</option></select>
    <div id="aTeacher"><select id="aTeacherSel">${TEACHERS.map(t=>`<option>${esc(t.id)}</option>`).join('')}</select></div>
    <div id="aStudent" style="display:none"><select id="aStudentSel">${STUDENTS.map(s=>`<option value="${s.id}">${esc(s.name)} (${esc(s.level)}) - ${s.id}</option>`).join('')}</select></div>
    <input id="aUser" placeholder="اسم دخول المسيّر بالإنجليزية (مثل omar)" style="display:none">
    <input id="aEmail" type="email" placeholder="البريد الإلكتروني (للمسيّر فقط)" style="display:none">
    <input id="aPass" type="password" placeholder="كلمة مرور مؤقتة">
    <button class="go" onclick="ADMACC.create()">إنشاء الحساب</button>
    <div id="aMsg" class="msg"></div>
    <h3>الحسابات الموجودة</h3><div id="aList"></div></div>`);
  window.ADMACC = ADM;
  ADM.list();
};
})();
