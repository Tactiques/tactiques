(function(){
// ربط/تسجيل التلاميذ بالمواد: المستوى ← التلميذ ← المواد (✅) ← تأكيد التسجيل ← جدول السجلات
let C = null, STUDENTS = [], TRACKS = [], GROUPS = [], SUBJ = [], SS = [];
let LV = 'TC', cur = null, curTrack = null, existing = [], selSubs = new Set();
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
const levelTracks = lv => TRACKS.filter(t => t.level === lv);
// مادة تنتمي إلى مسار عبر فوجها
const trackOfSubj = x => x.track_id || ((GROUPS.find(g => g.id === x.group_id) || {}).track_id);
const subjectsOf = trackId => SUBJ.filter(x => trackOfSubj(x) === trackId);
const groupName = x => (GROUPS.find(g => g.id === x.group_id) || {}).name || '-';
const trackName = id => (TRACKS.find(t => t.id === id) || {}).name || '-';

// ---------- الخطوة 1: المستوى وقائمة تلاميذه ----------
function showLevel(lv){
  LV = lv; cur = null;
  document.querySelectorAll('#regLv button').forEach(b => b.classList.toggle('on', b.dataset.lv === lv));
  const list = STUDENTS.filter(s => inLevel(s, lv));
  const q = (document.getElementById('regQ') || {}).value || '';
  const shown = list.filter(s => !q || s.name.toLowerCase().includes(q.trim().toLowerCase()));
  const counts = {};
  SS.filter(r => r.active).forEach(r => { counts[r.student_id] = (counts[r.student_id] || 0) + 1; });
  document.getElementById('regStep1').innerHTML = `
    <table><tr><th>التلميذ</th><th>الشعبة</th><th>عدد المواد</th><th></th></tr>
    ${shown.map(s => `<tr>
      <td>${esc(s.name)}</td><td>${esc(trackName(s.track_id))}</td><td>${counts[s.id] || 0}</td>
      <td><button class="go" onclick="REGL.pick(${s.id})">تسجيل</button></td></tr>`).join('')
      || '<tr><td colspan="4" class="note">لا يوجد تلاميذ في هذا المستوى</td></tr>'}
    </table>`;
  document.getElementById('regStep2').innerHTML = '';
}

// ---------- الخطوة 2: المواد بعلامة ✅ ----------
async function pick(id){
  cur = STUDENTS.find(s => s.id === id);
  existing = SS.filter(r => r.student_id === id);
  curTrack = cur.track_id || (levelTracks(LV)[0] || {}).id || null;
  drawSubjects();
}
function drawSubjects(){
  const tracks = levelTracks(LV);
  const subs = curTrack ? subjectsOf(curTrack) : [];
  // المواد المفعّلة الآن لهذا المسار
  selSubs = new Set(existing.filter(r => r.active && subs.some(x => x.id === r.group_subject_id)).map(r => r.group_subject_id));
  document.getElementById('regStep2').innerHTML = `
    <h3>${esc(cur.name)}</h3>
    <div class="row"><label>الشعبة: <select onchange="REGL.setTrack(this.value)">
      ${tracks.map(t => `<option value="${t.id}" ${t.id === curTrack ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
    </select></label></div>
    <table><tr><th>✅</th><th>المادة</th><th>الفوج</th><th>الأستاذ</th><th>السعر</th></tr>
    ${subs.map(x => `<tr>
      <td><button class="cell ${selSubs.has(x.id) ? 'ok' : 'no'}" onclick="REGL.toggle(${x.id})">${selSubs.has(x.id) ? '✅' : '⬜'}</button></td>
      <td>${esc(x.subject)}</td><td>${esc(groupName(x))}</td><td>${esc(x.teacher_id || '-')}</td>
      <td>${Number(x.default_price).toLocaleString('en-US')}</td></tr>`).join('')
      || '<tr><td colspan="5" class="note">لا توجد مواد لهذه الشعبة بعد</td></tr>'}
    </table>
    <div class="row" style="margin-top:10px"><button class="go" onclick="REGL.save()">تأكيد التسجيل</button></div>`;
}
function setTrack(v){ curTrack = +v; drawSubjects(); }
function toggle(gsId){
  selSubs.has(gsId) ? selSubs.delete(gsId) : selSubs.add(gsId);
  drawSubjects();
}

// ---------- حفظ التسجيل ----------
async function save(){
  try {
    const cm = ym();
    const subs = subjectsOf(curTrack).map(x => x.id);
    const want = [...selSubs];
    // 1) مواد جديدة
    const toInsert = want.filter(gs => !existing.some(r => r.group_subject_id === gs));
    if (toInsert.length) await api('POST', '/rest/v1/student_subjects',
      toInsert.map(gs => ({ student_id: cur.id, group_subject_id: gs, active: true, start_month: cm })), 'return=minimal');
    // 2) مواد أعيد تفعيلها
    for (const r of existing.filter(r => want.includes(r.group_subject_id) && !r.active))
      await api('PATCH', '/rest/v1/student_subjects?id=eq.' + r.id, { active: true, end_month: null, start_month: cm }, 'return=minimal');
    // 3) مواد هذه الشعبة أُلغيت (تبقى مواد الشعب الأخرى كما هي)
    for (const r of existing.filter(r => r.active && subs.includes(r.group_subject_id) && !want.includes(r.group_subject_id)))
      await api('PATCH', '/rest/v1/student_subjects?id=eq.' + r.id, { active: false, end_month: cm }, 'return=minimal');
    // 4) الشعبة على بطاقة التلميذ
    if (cur.track_id !== curTrack)
      await api('PATCH', '/rest/v1/students?id=eq.' + cur.id, { track_id: curTrack }, 'return=minimal');
    await load();
    msg('تم تأكيد تسجيل ' + cur.name + ' في ' + want.length + ' مادة');
    pick(cur.id);
    showRecords();
  } catch(e){ msg('خطأ: ' + e.message); }
}

// ---------- الخطوة 3: جدول السجلات مع فلترة بالمستوى والمادة ----------
function showRecords(){
  const subj = (document.getElementById('regSubj') || {}).value || '';
  const all = [...new Set(SUBJ.map(x => x.subject))].sort();
  const rows = SS.filter(r => r.active).map(r => {
    const st = STUDENTS.find(s => s.id === r.student_id) || {};
    const gs = SUBJ.find(x => x.id === r.group_subject_id) || {};
    return { name: st.name, level: st.level, track: trackName(trackOfSubj(gs)), subject: gs.subject, group: groupName(gs), teacher: gs.teacher_id, start: r.start_month, lv: st };
  }).filter(r => inLevel(r.lv, LV) && (!subj || r.subject === subj));
  document.getElementById('regStep3').innerHTML = `
    <h3>السجلات</h3>
    <div class="row"><label>المادة: <select id="regSubj" onchange="REGL.showRecords()"><option value="">كل المواد</option>
      ${all.map(s => `<option ${s === subj ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
      <span class="note">المستوى: ${LV} — ${rows.length} سجل</span></div>
    <table><tr><th>التلميذ</th><th>المستوى</th><th>الشعبة</th><th>المادة</th><th>الفوج</th><th>الأستاذ</th><th>من شهر</th></tr>
    ${rows.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.level)}</td><td>${esc(r.track)}</td><td>${esc(r.subject)}</td>
      <td>${esc(r.group)}</td><td>${esc(r.teacher || '-')}</td><td>${esc(r.start || '-')}</td></tr>`).join('')}
    </table>`;
}

// ---------- تحميل البيانات ----------
async function load(){
  STUDENTS = await api('GET', '/rest/v1/students?select=id,name,level,track_id&order=name&limit=2000');
  TRACKS   = await api('GET', '/rest/v1/tracks?select=id,level,name,code&order=level,name');
  GROUPS   = await api('GET', '/rest/v1/groups?select=id,track_id,name');
  SUBJ     = await api('GET', '/rest/v1/group_subjects?select=id,track_id,group_id,subject,teacher_id,default_price');
  SS       = await api('GET', '/rest/v1/student_subjects?select=id,student_id,group_subject_id,active,start_month,end_month&limit=10000');
}

window.REGL = { showLevel, pick, setTrack, toggle, save, showRecords };
window.openLinks = async function(cfg){
  C = cfg;
  await load();
  document.getElementById('homeBox').insertAdjacentHTML('beforeend', `<div class="card">
    <h2>تسجيل التلاميذ بالمواد (المسؤول)</h2>
    <div class="row" id="regLv">
      <button class="go" data-lv="TC" onclick="REGL.showLevel('TC')">TC</button>
      <button class="go" data-lv="1Bac" onclick="REGL.showLevel('1Bac')">1Bac</button>
      <button class="go" data-lv="2Bac" onclick="REGL.showLevel('2Bac')">2Bac</button>
    </div>
    <input id="regQ" placeholder="ابحث عن التلميذ بالاسم" oninput="REGL.showLevel(LV)" style="width:100%;margin:8px 0">
    <div id="regStep1"></div><div id="regStep2"></div><div id="regStep3"></div>
    <div id="regMsg" class="msg"></div></div>`);
  showLevel(LV);
  showRecords();
};
})();
