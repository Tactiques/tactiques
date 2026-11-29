(function(){
let C = null, TRACKS = [], GROUPS = [], SUBJ = [], TEACH = [];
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
  SUBJ = await api('GET', '/rest/v1/group_subjects?select=id,group_id,subject,teacher_id,default_price,rate&order=subject');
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
    const list = GROUPS.filter(g => g.track_id === id);
    document.getElementById('stGroups').innerHTML = `<h4>الأفواج</h4>
      ${list.map(g => `<div class="row"><a href="#" onclick="STRUCT.showGroup(${g.id});return false;">${esc(g.name)}</a>
        <button class="del" onclick="STRUCT.delGroup(${g.id},${id})">حذف</button></div>`).join('') || '<p class="note">لا توجد أفواج بعد</p>'}
      <div class="row"><input id="stNewGroup" placeholder="اسم الفوج (مثل G1 أو فوج كامل)"><button class="go" onclick="STRUCT.addGroup(${id})">إضافة فوج</button></div>`;
    document.getElementById('stSubjects').innerHTML = '';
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
  showGroup(gid){
    const list = SUBJ.filter(s => s.group_id === gid);
    const opts = (sel) => `<option value=""></option>` + TEACH.map(t => `<option ${t.id===sel?'selected':''}>${esc(t.id)}</option>`).join('');
    document.getElementById('stSubjects').innerHTML = `<h4>المواد في هذا الفوج</h4>
      <table><tr><th class="n">المادة</th><th>الأستاذ</th><th>السعر الافتراضي</th><th>النسبة</th><th></th></tr>
      ${list.map(s => `<tr><td class="n">${esc(s.subject)}</td>
        <td><select onchange="STRUCT.setTeacher(${s.id},this.value)">${opts(s.teacher_id)}</select></td>
        <td><input type="number" value="${s.default_price}" style="width:90px" onchange="STRUCT.setPrice(${s.id},this.value)"></td>
        <td><input type="number" step="0.05" value="${s.rate}" style="width:70px" onchange="STRUCT.setRate(${s.id},this.value)"></td>
        <td><button class="del" onclick="STRUCT.delSubj(${s.id},${gid})">حذف</button></td></tr>`).join('')}</table>
      <div class="row"><input id="stSub" placeholder="اسم المادة (مثل Math)"><select id="stSubTeacher">${opts('')}</select>
        <input id="stSubPrice" type="number" placeholder="السعر" style="width:90px"><input id="stSubRate" type="number" step="0.05" value="0.6" style="width:70px">
        <button class="go" onclick="STRUCT.addSubj(${gid})">إضافة مادة</button></div>`;
  },
  async addSubj(gid){
    const subject = document.getElementById('stSub').value.trim();
    if (!subject) { msg('اكتب اسم المادة'); return; }
    try {
      await api('POST', '/rest/v1/group_subjects', { group_id: gid, subject,
        teacher_id: document.getElementById('stSubTeacher').value || null,
        default_price: +document.getElementById('stSubPrice').value || 0,
        rate: +document.getElementById('stSubRate').value || 0.6 }, 'return=minimal');
      await reload(); ST.showGroup(gid); msg('تمت إضافة المادة');
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async setTeacher(id, v){ try { await api('PATCH', '/rest/v1/group_subjects?id=eq.' + id, { teacher_id: v || null }, 'return=minimal'); msg('تم حفظ الأستاذ'); } catch(e){ msg('خطأ: ' + e.message); } },
  async setPrice(id, v){ try { await api('PATCH', '/rest/v1/group_subjects?id=eq.' + id, { default_price: +v || 0 }, 'return=minimal'); msg('تم حفظ السعر'); } catch(e){ msg('خطأ: ' + e.message); } },
  async setRate(id, v){ try { await api('PATCH', '/rest/v1/group_subjects?id=eq.' + id, { rate: +v || 0 }, 'return=minimal'); msg('تمت حفظ النسبة'); } catch(e){ msg('خطأ: ' + e.message); } },
  async delSubj(id, gid){
    if (!confirm('حذف المادة من الفوج؟')) return;
    try { await api('DELETE', '/rest/v1/group_subjects?id=eq.' + id, undefined, 'return=minimal'); await reload(); ST.showGroup(gid); }
    catch(e){ msg('خطأ: ' + e.message); }
  }
};
window.STRUCT = ST;
window.openStructure = async function(cfg){
  C = cfg;
  await reload();
  TEACH = await api('GET', '/rest/v1/teachers?select=id&order=id');
  const levels = ST.levels();
  const card = document.getElementById('homeBox');
  card.insertAdjacentHTML('beforeend', `<div class="card"><h2>هيكل المؤسسة (المسؤول)</h2>
    <p class="note">المستوى ← المسار ← الفوج ← المادة (مع أستاذها وسعرها).</p>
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
