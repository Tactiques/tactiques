// تسجيل التلميذ حسب المواد (البنية الجديدة: مسار ← فوج ← مادة ← أستاذ)
// يُحمَّل بعد manager/admin، ويستعمل الدالة api(method, path, body, prefer) الموجودة في الصفحة.
(function(){
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const curMonth = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0'); };

let CATALOG = null; // { tracks, groups, gsubs }

async function loadCatalog(){
  const tracks = await api('GET', '/rest/v1/tracks?select=id,level,name,code&order=level,name');
  const groups = await api('GET', '/rest/v1/groups?select=id,track_id,name');
  const gsubs  = await api('GET', '/rest/v1/group_subjects?select=id,group_id,subject,teacher_id,default_price');
  CATALOG = { tracks, groups, gsubs };
  return CATALOG;
}

// المواد المتاحة لمسار معين: كل مادة مع فوجها وأستاذها وسعرها
function subjectsOfTrack(trackId){
  const gIds = CATALOG.groups.filter(g => g.track_id === trackId).map(g => g.id);
  return CATALOG.gsubs
    .filter(x => gIds.includes(x.group_id))
    .map(x => ({
      ...x,
      group: (CATALOG.groups.find(g => g.id === x.group_id) || {}).name || '-',
      track: CATALOG.tracks.find(t => t.id === (CATALOG.groups.find(g => g.id === x.group_id) || {}).track_id) || {}
    }));
}

// واجهة الاختيار: تُعرض داخل عنصر معيّن
// trackSelectId: قائمة المسارات الستة، containerId: مكان قائمة المواد
function render(trackSelectId, containerId){
  const sel = document.getElementById(trackSelectId);
  const box = document.getElementById(containerId);
  if (!CATALOG) { box.innerHTML = '<p>جارٍ التحميل...</p>'; return; }
  sel.innerHTML = '<option value="">اختر المسار</option>' +
    CATALOG.tracks.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
  sel.onchange = () => drawList(sel.value, box);
  box.innerHTML = '<p class="note">اختر المسار لتظهر مواده.</p>';
}
function drawList(trackId, box){
  if (!trackId) { box.innerHTML = ''; return; }
  const list = subjectsOfTrack(+trackId);
  if (!list.length) { box.innerHTML = '<p class="note">لا توجد مواد في هذا المسار بعد.</p>'; return; }
  box.innerHTML = `<table>
    <tr><th>✓</th><th>المادة</th><th>الفوج</th><th>الأستاذ</th><th>السعر</th></tr>
    ${list.map(x => `<tr>
      <td><input type="checkbox" class="reg-sub" value="${x.id}" data-price="${x.default_price}"></td>
      <td>${esc(x.subject)}</td><td>${esc(x.group)}</td><td>${esc(x.teacher_id || '-')}</td>
      <td>${Number(x.default_price).toLocaleString('en-US')}</td></tr>`).join('')}
  </table>`;
}

// حفظ: صف في student_subjects لكل مادة مختارة، يبدأ من الشهر الحالي
// (نفس منطق link.js: إن وُجد صف غير مفعّل نعيد تفعيله)
async function save(studentId){
  const ids = [...document.querySelectorAll('.reg-sub:checked')].map(cb => +cb.value);
  if (!ids.length) return { saved: 0 };
  const cm = curMonth();
  const existing = await api('GET', '/rest/v1/student_subjects?student_id=eq.' + studentId + '&select=id,group_subject_id,active');
  const rows = ids.map(gs => ({ student_id: studentId, group_subject_id: gs, active: true, start_month: cm }));
  const toInsert = rows.filter(r => !existing.some(e => e.group_subject_id === r.group_subject_id));
  const toReopen = existing.filter(e => ids.includes(e.group_subject_id) && !e.active);
  if (toInsert.length) await api('POST', '/rest/v1/student_subjects', toInsert, 'return=minimal');
  for (const e of toReopen) await api('PATCH', '/rest/v1/student_subjects?id=eq.' + e.id, { active: true, end_month: null, start_month: cm }, 'return=minimal');
  return { saved: toInsert.length + toReopen.length };
}

window.REG = { loadCatalog, render, save };
})();
