(function(){
let C = null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
function log(t){ const el = document.getElementById('i2Log'); if (el) el.textContent += t + '\n'; }
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(path + ' ' + r.status + ' ' + t); return t ? JSON.parse(t) : null;
}
async function all(path){ // الصفحات: الخادم يحدّ الصفوف بـ 1000
  const out = [];
  for (let o = 0; ; o += 1000) {
    const p = await api('GET', path + '&limit=1000&offset=' + o);
    out.push(...p); if (p.length < 1000) break;
  }
  return out;
}
function readJson(id){
  return new Promise((res, rej) => {
    const f = document.getElementById(id).files[0]; if (!f) { res(null); return; }
    const r = new FileReader();
    r.onload = () => { try { res(JSON.parse(r.result)); } catch(e){ rej(new Error('ملف غير صالح: ' + f.name)); } };
    r.onerror = () => rej(new Error('تعذّر قراءة الملف')); r.readAsText(f);
  });
}
// هل يناسب سطر الملف الجديد مستوى التلميذ القديم (المستوى والشعبة)؟ لمطابقة المكرر الاسم
function fits(old, t){
  old = String(old || ''); const tr = String(t.track || '').toLowerCase();
  if (old.startsWith('1Bac')) return t.level === '1Bac' && (old === '1Bac' || tr === old.slice(5).toLowerCase());
  if (old === '2BIOF') return t.level === '2Bac' && tr.endsWith('biof');
  if (old === '2Bac-T') return t.level === '2Bac' && (tr === 'stm' || tr === 'ste');
  if (old === '2Bac-SM') return t.level === '2Bac' && tr === 'sm';
  if (old === '2Bac-ECO') return t.level === '2Bac' && tr === 'eco';
  return t.level === old;
}
// خطة نقية: لا تكتب شيئاً
function buildPlan(S, T, db){
  const tk = new Set(db.tracks.map(t => t.level + '|' + t.name));
  const newTracks = [], seenT = new Set();
  [...S.map(x => [x.level, x.track]), ...T.map(x => [x.level, x.track])].forEach(([l, n]) => {
    const k = l + '|' + n; if (!l || !n || seenT.has(k)) return; seenT.add(k);
    if (!tk.has(k)) newTracks.push({ level: l, name: n });
  });
  const gk = new Set(db.groups.map(g => g.track_id + '|' + g.name));
  const trackById = new Map(db.tracks.map(t => [t.id, t.level + '|' + t.name]));
  const existingG = new Set(db.groups.map(g => trackById.get(g.track_id) + '|' + g.name));
  const newGroups = [], seenG = new Set();
  S.forEach(x => { if (!x.group) return; const k = x.level + '|' + x.track + '|' + x.group;
    if (seenG.has(k)) return; seenG.add(k); if (!existingG.has(k)) newGroups.push({ level: x.level, track: x.track, name: x.group }); });
  // مطابقة التلاميذ
  const used = new Set(), match = new Map();
  const byName = new Map();
  db.students.forEach(s => { const k = norm(s.name); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(s); });
  T.forEach((t, i) => { const c = (byName.get(norm(t.name)) || []).find(s => !used.has(s.id) && fits(s.level, t));
    if (c) { used.add(c.id); match.set(i, c); } });
  // اسم مكرر = تلميذ واحد في مستويين: يبقى سطر واحد (المطابق لمستواه القديم أو الأول)، والباقي يُذكر فقط
  const idxByName = new Map(); T.forEach((t, i) => { const k = norm(t.name); if (!idxByName.has(k)) idxByName.set(k, []); idxByName.get(k).push(i); });
  const skip = new Set(), alsoIn = [];
  idxByName.forEach(idx => { if (idx.length < 2) return;
    let prim = idx.find(i => match.has(i)); if (prim === undefined) prim = idx[0];
    idx.forEach(i => { if (i !== prim) { skip.add(i); alsoIn.push(T[prim].name + ': ' + T[prim].track + ' + ' + T[i].track); } }); });
  T.forEach((t, i) => { if (match.has(i) || skip.has(i)) return; const c = (byName.get(norm(t.name)) || []).find(s => !used.has(s.id));
    if (c) { used.add(c.id); match.set(i, c); } });
  let maxId = db.students.reduce((a, s) => Math.max(a, s.id), 0);
  const students = T.map((t, i) => { if (skip.has(i)) return null; const s = match.get(i);
    return s ? { id: s.id, name: s.name, level: t.level, remote: s.remote, registration: s.registration, reg_paid_on: s.reg_paid_on, _track: t.track, _kind: 'upd', _lvlChanged: s.level !== t.level }
             : { id: ++maxId, name: t.name, level: t.level, remote: false, registration: 0, reg_paid_on: null, _track: t.track, _kind: 'new' }; }).filter(Boolean);
  // مقارنة الهيكل الموجود بما في الملف
  const groupById = new Map(db.groups.map(g => [g.id, g]));
  const fileSub = new Set(S.map(x => x.level + '|' + x.track + '|' + (x.group || '') + '|' + x.subject));
  const dbSub = new Set(db.subs.map(s => { const g = groupById.get(s.group_id); return trackById.get(s.track_id) + '|' + (g ? g.name : '') + '|' + s.subject; }));
  const newSubs = [...fileSub].filter(k => !dbSub.has(k));
  const orphanSubs = [...dbSub].filter(k => !fileSub.has(k));
  const fileGroups = new Set(S.filter(x => x.group).map(x => x.level + '|' + x.track + '|' + x.group));
  const orphanGroups = db.groups.map(g => trackById.get(g.track_id) + '|' + g.name).filter(k => !fileGroups.has(k));
  const orphanTracks = db.tracks.map(t => t.level + '|' + t.name).filter(k => !seenT.has(k));
  return { newTracks, newGroups, newSubs, orphanSubs, orphanGroups, orphanTracks, students, alsoIn, untouched: db.students.filter(s => !used.has(s.id)).length, S };
}
async function loadDb(){
  return {
    tracks: await all('/rest/v1/tracks?select=id,level,name&order=id'),
    groups: await all('/rest/v1/groups?select=id,track_id,name&order=id'),
    subs: await all('/rest/v1/group_subjects?select=id,track_id,group_id,subject&order=id'),
    students: await all('/rest/v1/students?select=*&order=id')
  };
}
async function plan(){
  const S = await readJson('i2s'), T = await readJson('i2t');
  if (!Array.isArray(S) || !Array.isArray(T)) throw new Error('اختر ملف الهيكل وملف التلاميذ');
  const db = await loadDb();
  return { P: buildPlan(S, T, db), db };
}
const I2 = {
  async preview(){
    document.getElementById('i2Log').textContent = '';
    try {
      const { P, db } = await plan();
      const upd = P.students.filter(s => s._kind === 'upd'), nw = P.students.filter(s => s._kind === 'new');
      log('مسارات جديدة: ' + P.newTracks.length + ' (الموجودة: ' + db.tracks.length + ')');
      log('أفواج جديدة: ' + P.newGroups.length + ' (الموجودة: ' + db.groups.length + ')');
      log('مواد جديدة تُنشأ: ' + P.newSubs.length + ' من ' + P.S.length + ' سطراً في الملف (الموجودة في القاعدة: ' + db.subs.length + ')');
      const sh = (a, n) => a.slice(0, n).join(' ، ') + (a.length > n ? ' ... (+' + (a.length - n) + ')' : '');
      log('\nالمسارات الجديدة: ' + (sh(P.newTracks.map(t => t.level + '/' + t.name), 20) || '-'));
      log('الأفواج الجديدة: ' + (sh(P.newGroups.map(g => g.level + '/' + g.track + '/' + g.name), 25) || '-'));
      log('\nفي القاعدة وغير موجودة في الملف (لا تُمسّ، وقد تكون تكراراً بتسمية قديمة):');
      log('  مسارات: ' + (sh(P.orphanTracks, 20) || '-'));
      log('  أفواج: ' + P.orphanGroups.length + ' ' + (sh(P.orphanGroups, 25)));
      log('  مواد: ' + P.orphanSubs.length + ' ' + (sh(P.orphanSubs, 25)) + '\n');
      log('تلاميذ موجودون يُحدَّث مستواهم ومسارهم: ' + upd.length + ' (منهم تغيّر المستوى: ' + upd.filter(s => s._lvlChanged).length + ')');
      log('تلاميذ جدد يُنشؤون: ' + nw.length);
      log('تلاميذ في القاعدة غير مذكورين في الملف (لا يُمسّون): ' + P.untouched);
      if (P.alsoIn.length) log('تلاميذ في مسارين (يُحفظ تلميذ واحد، ومواد المسار الآخر تُربط من شاشة الربط): ' + P.alsoIn.join(' | '));
      log('\nلا شيء كُتب بعد. اضغط تنفيذ الاستيراد للحفظ.');
    } catch(e){ log('خطأ: ' + e.message); }
  },
  async run(){
    document.getElementById('i2Log').textContent = '';
    const btn = document.getElementById('i2Run'); btn.disabled = true;
    try {
      const { P, db } = await plan();
      let tracks = db.tracks;
      if (P.newTracks.length) { const r = await api('POST', '/rest/v1/tracks', P.newTracks, 'return=representation'); tracks = tracks.concat(r); }
      log('المسارات: +' + P.newTracks.length);
      const tid = (l, n) => (tracks.find(t => t.level === l && t.name === n) || {}).id;
      let groups = db.groups;
      if (P.newGroups.length) { const r = await api('POST', '/rest/v1/groups', P.newGroups.map(g => ({ track_id: tid(g.level, g.track), name: g.name })), 'return=representation'); groups = groups.concat(r); }
      log('الأفواج: +' + P.newGroups.length);
      const gid = (t, n) => n ? (groups.find(g => g.track_id === t && g.name === n) || {}).id : null;
      const have = new Set(db.subs.map(s => s.track_id + '|' + (s.group_id || 0) + '|' + s.subject));
      const rows = [];
      P.S.forEach(x => { const t = tid(x.level, x.track), g = gid(t, x.group) || null; const k = t + '|' + (g || 0) + '|' + x.subject;
        if (have.has(k)) return; have.add(k);
        rows.push({ track_id: t, group_id: g, subject: x.subject, teacher_id: null, default_price: x.price, rate: x.rate }); });
      for (let i = 0; i < rows.length; i += 100) await api('POST', '/rest/v1/group_subjects', rows.slice(i, i + 100), 'return=minimal');
      log('المواد: +' + rows.length);
      const st = P.students.map(s => ({ id: s.id, name: s.name, level: s.level, remote: s.remote, registration: s.registration, reg_paid_on: s.reg_paid_on, track_id: tid(s.level, s._track) }));
      for (let i = 0; i < st.length; i += 200) await api('POST', '/rest/v1/students?on_conflict=id', st.slice(i, i + 200), 'resolution=merge-duplicates,return=minimal');
      log('التلاميذ: ' + st.length + ' (جدد: ' + P.students.filter(s => s._kind === 'new').length + ')');
      log('تم الاستيراد بنجاح. أسند الأساتذة من شاشة هيكل المؤسسة.');
    } catch(e){ log('خطأ: ' + e.message); }
    btn.disabled = false;
  },
  _plan: buildPlan
};
window.I2 = I2;
window.openImport2 = function(cfg){
  C = cfg;
  document.getElementById('homeBox').insertAdjacentHTML('beforeend', `<div class="card"><h2>استيراد الهيكل الجديد والتلاميذ (المسؤول)</h2>
    <p class="note">من ملف Tactiques_2: اختر new_structure.json ثم new_students.json. اضغط معاينة أولاً، ثم تنفيذ. التنفيذ لا يحذف شيئاً ولا يكرر الموجود.</p>
    <div class="row"><span style="min-width:200px">ملف الهيكل (new_structure.json)</span><input type="file" id="i2s" accept=".json,application/json"></div>
    <div class="row"><span style="min-width:200px">ملف التلاميذ (new_students.json)</span><input type="file" id="i2t" accept=".json,application/json"></div>
    <div class="row"><button class="del" onclick="I2.preview()">معاينة</button><button class="go" id="i2Run" onclick="I2.run()">تنفيذ الاستيراد</button></div>
    <pre id="i2Log" style="white-space:pre-wrap;font-size:13px;background:#f0f3f9;padding:10px;border-radius:8px"></pre></div>`);
};
})();
