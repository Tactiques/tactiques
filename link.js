(function(){
// تسجيل التلاميذ بالمواد: المستوى ← التلميذ ← المواد (✅) ← تأكيد ← جدول السجلات
// بدون مسار ظاهر، وبدون أسعار أو أساتذة أو أفواج.
let C = null, STUDENTS = [], TRACKS = [], SUBJ = [], SS = [];
let LV = 'TC', cur = null, existing = [], selSubs = new Set();
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ym = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0'); };

async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null;
}
function msg(t){ const m = document.getElementById('regMsg'); if (m) m.textContent = t; }
const inLevel = (st, lv) => lv === 'TC' ? /^TC/i.test(st.level)
  : lv === '1Bac' ? /^1Bac/i.test(st.level)
  : /^2Bac|^2BIOF/i.test(st.level);
const subjectsOf = trackId => SUBJ.filter(x => x.track_id === trackId);

// ---------- الخطوة 1: المستوى وتلاميذه ----------
function showLevel(lv){
  if (lv) LV = lv;
  cur = null;
  document.querySelectorAll('#regLv button').forEach(b => b.classList.toggle('on', b.dataset.lv === LV));
  const q = (document.getElementById('regQ') || {}).value || '';
  const shown = STUDENTS.filter(s => inLevel(s, LV) && (!q || s.name.toLowerCase().includes(q.trim().toLowerCase())));
  const counts = {};
  SS.filter(r => r.active).forEach(r => { counts[r.student_id] = (counts[r.student_id] || 0) + 1; });
  document.getElementById('regStep1').innerHTML = `
    <table><tr><th>التلميذ</th><th>عدد المواد</th><th></th></tr>
    ${shown.map(s => `<tr>
      <td>${esc(s.name)}</td><td>${counts[s.id] || 0}</td>
      <td><button class="go" onclick="REGL.pick(${s.id})">تسجيل</button></td></tr>`).join('')
      || '<tr><td colspan="3" class="note">لا يوجد تلاميذ في هذا المستوى</td></tr>'}
    </table>`;
  document.getElementById('regStep2').innerHTML = '';
  showRecords();
}

// ---------- الخطوة 2: المواد بعلامة ✅ ----------
function pick(id){
  cur = STUDENTS.find(s => s.id === id);
  existing = SS.filter(r => r.student_id === id);
  if (!cur.track_id) {
    document.getElementById('regStep2').innerHTML = '<p class="note">هذا التلميذ بلا مسار مُحدَّد. يُحدَّد المسار عند إنشاء التلميذ.</p>';
    return;
  }
  drawSubjects();
}
function drawSubjects(){
  const subs = subjectsOf(cur.track_id);
  selSubs = new Set(existing.filter(r => r.active && subs.some(x => x.id === r.group_subject_id)).map(r => r.group_subject_id));
  document.getElementById('regStep2').innerHTML = `
    <h3>${esc(cur.name)}</h3>
    <div class="row"><button class="go" onclick="REGL.all()">كل المواد</button></div>
    <table>
    ${subs.map(x => `<tr>
      <td><button class="cell ${selSubs.has(x.id) ? 'ok' : 'no'}" onclick="REGL.toggle(${x.id})">${selSubs.has(x.id) ? '✅' : '⬜'}</button></td>
      <td>${esc(x.subject)}</td></tr>`).join('')}
    </table>
    <div class="row" style="margin-top:10px"><button class="go" onclick="REGL.save()">تأكيد التسجيل</button></div>`;
}
function toggle(gsId){
  selSubs.has(gsId) ? selSubs.delete(gsId) : selSubs.add(gsId);
  drawSubjects();
}
function all(){
  subjectsOf(cur.track_id).forEach(x => selSubs.add(x.id));
  drawSubjects();
}

// ---------- حفظ التسجيل ----------
async function save(){
  try {
    const cm = ym();
    const subs = subjectsOf(cur.track_id).map(x => x.id);
    const want = [...selSubs];
    const toInsert = want.filter(gs => !existing.some(r => r.group_subject_id === gs));
    if (toInsert.length) await api('POST', '/rest/v1/student_subjects',
      toInsert.map(gs => ({ student_id: cur.id, group_subject_id: gs, active: true, start_month: cm })), 'return=minimal');
    for (const r of existing.filter(r => want.includes(r.group_subject_id) && !r.active))
      await api('PATCH', '/rest/v1/student_subjects?id=eq.' + r.id, { active: true, end_month: null, start_month: cm }, 'return=minimal');
    for (const r of existing.filter(r => r.active && subs.includes(r.group_subject_id) && !want.includes(r.group_subject_id)))
      await api('PATCH', '/rest/v1/student_subjects?id=eq.' + r.id, { active: false, end_month: cm }, 'return=minimal');
    await load();
    msg('تم تأكيد تسجيل ' + cur.name + ' في ' + want.length + ' مادة');
    pick(cur.id);
    showRecords();
  } catch(e){ msg('خطأ: ' + e.message); }
}

// ---------- الخطوة 3: جدول السجلات مع فلترة بالمستوى والمادة ----------
function showRecords(){
  const subj = (document.getElementById('regSubj') || {}).value || '';
  const allSubj = [...new Set(SUBJ.map(x => x.subject))].sort();
  const rows = SS.filter(r => r.active).map(r => {
    const st = STUDENTS.find(s => s.id === r.student_id) || {};
    const gs = SUBJ.find(x => x.id === r.group_subject_id) || {};
    return { name: st.name, level: st.level, subject: gs.subject, start: r.start_month, st };
  }).filter(r => inLevel(r.st, LV) && (!subj || r.subject === subj));
  document.getElementById('regStep3').innerHTML = `
    <h3>السجلات</h3>
    <div class="row"><label>المادة: <select id="regSubj" onchange="REGL.showRecords()"><option value="">كل المواد</option>
      ${allSubj.map(s => `<option ${s === subj ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
      <span class="note">${LV} — ${rows.length} سجل</span></div>
    <table><tr><th>التلميذ</th><th>المستوى</th><th>المادة</th><th>من شهر</th></tr>
    ${rows.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.level)}</td><td>${esc(r.subject)}</td><td>${esc(r.start || '-')}</td></tr>`).join('')}
    </table>`;
}

// ---------- تحميل البيانات ----------
async function load(){
  STUDENTS = await api('GET', '/rest/v1/students?select=id,name,level,track_id&order=name&limit=2000');
  TRACKS   = await api('GET', '/rest/v1/tracks?select=id,level,name,code&order=level,name');
  SUBJ     = await api('GET', '/rest/v1/group_subjects?select=id,track_id,subject');
  SS       = await api('GET', '/rest/v1/student_subjects?select=id,student_id,group_subject_id,active,start_month,end_month&limit=10000');
}

window.REGL = { showLevel, pick, toggle, all, save, showRecords };
window.openLinks = async function(cfg){
  C = cfg;
  await load();
  document.getElementById('homeBox').insertAdjacentHTML('beforeend', `<div class="card">
    <h2>تسجيل التلاميذ بالمواد</h2>
    <div class="row" id="regLv">
      <button class="go" data-lv="TC" onclick="REGL.showLevel('TC')">TC</button>
      <button class="go" data-lv="1Bac" onclick="REGL.showLevel('1Bac')">1Bac</button>
      <button class="go" data-lv="2Bac" onclick="REGL.showLevel('2Bac')">2Bac</button>
    </div>
    <input id="regQ" placeholder="ابحث عن التلميذ بالاسم" oninput="REGL.showLevel()" style="width:100%;margin:8px 0">
    <div id="regStep1"></div><div id="regStep2"></div><div id="regStep3"></div>
    <div id="regMsg" class="msg"></div></div>`);
  showLevel(LV);
};
})();
