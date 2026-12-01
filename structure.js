(function(){
let C = null, TRACKS = [], GROUPS = [], SUBJ = [], TEACH = [], HIDE_RATE = false;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null;
}
function msg(t){ const m = document.getElementById('stMsg'); if (m) m.textContent = t; }
async function reload(){
  TRACKS = await api('GET', '/rest/v1/tracks?select=id,level,name&order=level,name');
  GROUPS = await api('GET', '/rest/v1/groups?select=id,track_id,name&order=name');
  SUBJ = await api('GET', '/rest/v1/group_subjects?select=id,track_id,group_id,subject,teacher_id,default_price&order=subject');
  const rr = await api('POST', '/rest/v1/rpc/get_group_rates', {});
  const RM = {}; rr.forEach(x => RM[x.group_subject_id] = x.rate);
  SUBJ.forEach(x => x.rate = RM[x.id] ?? 0);
}
const ST = {
  levels(){ return [...new Set(TRACKS.map(t => t.level))]; },
  showLevel(){
    const lv = document.getElementById('stLevel').value;
    const list = TRACKS.filter(t => t.level === lv);
    document.getElementById('stTracks').innerHTML = `<table><tr><th class="n">المسار</th><th></th></tr>
      ${list.map(t => `<tr><td class="n"><a href="#" onclick="STRUCT.showTrack(${t.id});return false;">${esc(t.name)}</a></td>
      <td><button class="del" onclick="STRUCT.delTrack(${t.id})">حذف</button></td></tr>`).join('')}</table>
      <div class="row"><input id="stNewTrack" placeholder="اسم المسار الجديد (مثل SM)"><button class="go" onclick="STRUCT.addTrack()">إضافة مسار</button></div>`;
    document.getElementById('stGroups').innerHTML = '';
    document.getElementById('stSubjects').innerHTML = '';
  },
  async addTrack(){
    const name = document.getElementById('stNewTrack').value.trim();
    const level = document.getElementById('stLevel').value;
    if (!name) { msg('اكتب اسم المسار'); return; }
    try { await api('POST', '/rest/v1/tracks', { level, name }, 'return=minimal'); await reload(); msg('تمت إضافة المسار'); ST.showLevel(); }
    catch(e){ msg('خطأ: ' + e.message); }
  },
  async delTrack(id){
    if (!confirm('حذف المسار وكل أفواجه ومواده؟')) return;
    try { await api('DELETE', '/rest/v1/tracks?id=eq.' + id, undefined, 'return=minimal'); await reload(); ST.showLevel(); msg('تم الحذف'); }
    catch(e){ msg('خطأ: ' + e.message); }
  },
  showTrack(id){
    const groups = GROUPS.filter(g => g.track_id === id);
    const subs = SUBJ.filter(s => s.track_id === id);
    const teachOpts = (sel) => `<option value=""></option>` + TEACH.map(t => `<option ${t.id===sel?'selected':''}>${esc(t.id)}</option>`).join('');
    const groupOpts = (sel) => `<option value="">بلا فوج</option>` + groups.map(g => `<option value="${g.id}" ${g.id===sel?'selected':''}>${esc(g.name)}</option>`).join('');
    document.getElementById('stGroups').innerHTML = `<h4>الأفواج (اختيارية)</h4>
      ${groups.map(g => `<div class="row">${esc(g.name)} <button class="del" onclick="STRUCT.delGroup(${g.id},${id})">حذف</button></div>`).join('') || '<p class="note">لا توجد أفواج، المواد تعمل بدونها</p>'}
      <div class="row"><input id="stNewGroup" placeholder="اسم الفوج (مثل G1)"><button class="go" onclick="STRUCT.addGroup(${id})">إضافة فوج</button></div>`;
    document.getElementById('stSubjects').innerHTML = `<h4>المواد في هذا المسار</h4>
      <table><tr><th class="n">المادة</th><th>الفوج</th><th>الأستاذ</th><th>السعر</th>${HIDE_RATE ? '' : '<th>النسبة</th>'}<th></th></tr>
      ${subs.map(s => `<tr><td class="n">${esc(s.subject)}</td>
        <td>${groups.length ? `<select onchange="STRUCT.setGroup(${s.id},this.value,${id})">${groupOpts(s.group_id)}</select>` : '<span class="note">بلا أفواج</span>'}</td>
        <td><select onchange="STRUCT.setTeacher(${s.id},this.value)">${teachOpts(s.teacher_id)}</select></td>
        <td><input type="number" value="${s.default_price}" style="width:80px" onchange="STRUCT.setPrice(${s.id},this.value)"></td>
        ${HIDE_RATE ? '' : `<td><input type="number" step="0.05" value="${s.rate}" style="width:60px" onchange="STRUCT.setRate(${s.id},this.value)"></td>`}
        <td><button class="del" onclick="STRUCT.delSubj(${s.id},${id})">حذف</button></td></tr>`).join('')}</table>
      <div class="row"><input id="stSub" placeholder="اسم المادة (مثل Math)">
        ${groups.length ? `<select id="stSubGroup">${groupOpts(null)}</select>` : '<input type="hidden" id="stSubGroup" value="">'}
        <select id="stSubTeacher">${teachOpts('')}</select>
        <input id="stSubPrice" type="number" placeholder="السعر" style="width:80px">
        ${HIDE_RATE ? "" : '<input id="stSubRate" type="number" step="0.05" value="0.6" style="width:60px">'}
        <button class="go" onclick="STRUCT.addSubj(${id})">إضافة مادة</button></div>`;
  },
  async addGroup(trackId){
    const name = document.getElementById('stNewGroup').value.trim();
    if (!name) { msg('اكتب اسم الفوج'); return; }
    try { await api('POST', '/rest/v1/groups', { track_id: trackId, name }, 'return=minimal'); await reload(); ST.showTrack(trackId); msg('تمت إضافة الفوج'); }
    catch(e){ msg('خطأ: ' + e.message); }
  },
  async delGroup(gid, trackId){
    if (!confirm('حذف الفوج ومواده؟')) return;
    try { await api('DELETE', '/rest/v1/groups?id=eq.' + gid, undefined, 'return=minimal'); await reload(); ST.showTrack(trackId); }
    catch(e){ msg('خطأ: ' + e.message); }
  },
  async addSubj(trackId){
    const subject = document.getElementById('stSub').value.trim();
    if (!subject) { msg('اكتب اسم المادة'); return; }
    const g = document.getElementById('stSubGroup').value;
    try {
      await api('POST', '/rest/v1/group_subjects', { track_id: trackId, group_id: g ? +g : null, subject,
        teacher_id: document.getElementById('stSubTeacher').value || null,
        default_price: +document.getElementById('stSubPrice').value || 0,
        rate: HIDE_RATE ? 0.6 : (+document.getElementById('stSubRate').value || 0.6) }, 'return=minimal');
      await reload(); ST.showTrack(trackId); msg('تمت إضافة المادة');
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async setGroup(id, v, trackId){ try { await api('PATCH', '/rest/v1/group_subjects?id=eq.' + id, { group_id: v ? +v : null }, 'return=minimal'); await reload(); ST.showTrack(trackId); msg('تم حفظ الفوج'); } catch(e){ msg('خطأ: ' + e.message); } },
  async setTeacher(id, v){ try { await api('PATCH', '/rest/v1/group_subjects?id=eq.' + id, { teacher_id: v || null }, 'return=minimal'); msg('تم حفظ الأستاذ'); } catch(e){ msg('خطأ: ' + e.message); } },
  async setPrice(id, v){ try { await api('PATCH', '/rest/v1/group_subjects?id=eq.' + id, { default_price: +v || 0 }, 'return=minimal'); msg('تم حفظ السعر'); } catch(e){ msg('خطأ: ' + e.message); } },
  async setRate(id, v){ try { await api('PATCH', '/rest/v1/group_subjects?id=eq.' + id, { rate: +v || 0 }, 'return=minimal'); msg('تمت حفظ النسبة'); } catch(e){ msg('خطأ: ' + e.message); } },
  async delSubj(id, trackId){
    if (!confirm('حذف المادة؟')) return;
    try { await api('DELETE', '/rest/v1/group_subjects?id=eq.' + id, undefined, 'return=minimal'); await reload(); ST.showTrack(trackId); }
    catch(e){ msg('خطأ: ' + e.message); }
  }
};
window.STRUCT = ST;
window.openStructure = async function(cfg){
  C = cfg;
  HIDE_RATE = cfg.role === 'manager';
  await reload();
  TEACH = await api('GET', '/rest/v1/teachers?select=id&order=id');
  const levels = ST.levels();
  const card = document.getElementById('homeBox');
  card.insertAdjacentHTML('beforeend', `<div class="card"><h2>هيكل المؤسسة (المسؤول)</h2>
    <p class="note">المستوى ← المسار ← المواد. الأفواج تظهر فقط للمسارات التي تحتاجها.</p>
    <div class="row"><select id="stLevel" onchange="STRUCT.showLevel()">${levels.map(l=>`<option>${esc(l)}</option>`).join('')}</select>
      <input id="stNewLevel" placeholder="مستوى جديد (مثل 2Bac SM)"><button class="go" onclick="STRUCT.addLevel()">إضافة مستوى</button></div>
    <div id="stTracks"></div><div id="stGroups"></div><div id="stSubjects"></div>
    <div id="stMsg" class="msg"></div></div>`);
  ST.showLevel();
};
ST.addLevel = function(){
  const lv = document.getElementById('stNewLevel').value.trim();
  if (!lv) { msg('اكتب اسم المستوى'); return; }
  const sel = document.getElementById('stLevel');
  sel.insertAdjacentHTML('beforeend', `<option selected>${esc(lv)}</option>`);
  ST.showLevel();
  msg('المستوى جاهز، أضف له مساراً');
};
})();
