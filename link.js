(function(){
let C = null, STUDENTS = [], TRACKS = [], SUBJ = [], GROUPS = [], CUTOFF = 26, cur = null, extraTrack = null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null;
}
function msg(t){ const m = document.getElementById('lkMsg'); if (m) m.textContent = t; }
function ym(){ // شهر الفترة: بعد يوم القفل (26) نحن في فترة الشهر التالي
  const d = new Date(); let y = d.getFullYear(), m = d.getMonth() + 1;
  if (d.getDate() > CUTOFF) { m++; if (m > 12) { m = 1; y++; } }
  return y + '-' + String(m).padStart(2,'0');
}
function fmt(d){ return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
function period(){ // من يوم بعد القفل في الشهر السابق حتى القفل في الشهر الحالي
  const d = new Date(); let y = d.getFullYear(), m = d.getMonth();
  let end = new Date(y, m, CUTOFF), start = new Date(y, m-1, CUTOFF+1);
  if (d.getDate() > CUTOFF) { end = new Date(y, m+1, CUTOFF); start = new Date(y, m, CUTOFF+1); }
  return { start: fmt(start), end: fmt(end) };
}
const LKG = {};
const LK = {
  filter(){
    const q = document.getElementById('lkQ').value.trim().toLowerCase();
    const list = STUDENTS.filter(s => !q || s.name.toLowerCase().includes(q)).slice(0, 200);
    document.getElementById('lkList').innerHTML = list.map(s => `<option value="${s.id}">${esc(s.name)} (${esc(s.level)})</option>`).join('');
  },
  async pick(){
    const sid = +document.getElementById('lkList').value; if (!sid) return;
    const prev = cur; cur = STUDENTS.find(s => s.id === sid);
    if (!prev || prev.id !== cur.id) extraTrack = null; // تلميذ جديد: نعرض مساره والمشترك، وللمسجّل في مسارين يُضاف الآخر
    const rows = await api('GET', '/rest/v1/student_subjects?student_id=eq.' + sid + '&select=id,group_subject_id,active,start_month,end_month');
    const adj = await api('GET', '/rest/v1/monthly_adjustments?month=eq.' + ym() + '&select=student_subject_id,amount');
    const lvTracks = TRACKS.filter(t => t.level === cur.level);
    const base = lvTracks.filter(t => t.id === cur.track_id || t.name === 'Commun');
    const levelTracks = cur.track_id ? base.concat(lvTracks.filter(t => t.id === extraTrack && !base.includes(t))) : lvTracks;
    const trackOpts = '<option value="">-</option>' + lvTracks.filter(t => !base.includes(t)).map(t => `<option value="${t.id}" ${t.id===extraTrack?'selected':''}>${esc(t.name)}</option>`).join('');
    const tIds = levelTracks.map(t => t.id);
    const subs = SUBJ.filter(x => tIds.includes(x.track_id));
    const groupsHere = GROUPS.filter(g => tIds.includes(g.track_id));
    const groupChecks = groupsHere.map(g => {
      const gsIds = subs.filter(x => x.group_id === g.id).map(x => x.id);
      const allOn = gsIds.length > 0 && gsIds.every(id => rows.some(r => r.group_subject_id === id && r.active));
      return `<label class="gchk"><input type="checkbox" ${allOn?'checked':''} onchange="LINK.group(${g.id},this.checked)"> ${esc(g.name)}</label>`;
    }).join(' ');
    document.getElementById('lkBody').innerHTML = `<h3>${esc(cur.name)} - ${esc(cur.level)}${(TRACKS.find(t => t.id === cur.track_id)||{}).name ? ' - ' + esc(TRACKS.find(t => t.id === cur.track_id).name) : ''}</h3>
      ${cur.track_id ? `<label>إضافة مسار آخر لهذا التلميذ: <select onchange="LINK.setTrack(this.value)">${trackOpts}</select></label>` : ''}
      <h4>الأفواج</h4><div class="groups">${groupChecks || '<span class="note">لا توجد أفواج في هذا المستوى</span>'}</div>
      <h4>المواد</h4>
      <p class="note">الشهر الحالي: ${ym()}. المادة المفعّلة تحمل سعرها الافتراضي. الضغط على السعر يعطي تغيير سعر لهذا الشهر فقط.</p>
      <table><tr><th class="n">المسار</th><th>المادة</th><th>الفوج</th><th>الأستاذ</th><th>السعر</th><th>مفعّلة</th></tr>
      ${subs.map(x => {
        const t = levelTracks.find(t => t.id === x.track_id) || {};
        const g = GROUPS.find(g => g.id === x.group_id) || {};
        const r = rows.find(r => r.group_subject_id === x.id);
        const on = !!(r && r.active);
        const a = r ? adj.find(a => a.student_subject_id === r.id) : null;
        const price = a ? a.amount : x.default_price;
        return `<tr><td class="n">${esc(t.name)}</td><td>${esc(x.subject)}</td><td>${esc(g.name||'-')}</td><td>${esc(x.teacher_id||'-')}</td>
          <td><button class="del" onclick="LINK.price(${x.id},${price},${r?r.id:0})">${Number(price).toLocaleString('en-US')}${a?' *':''}</button></td>
          <td><input type="checkbox" ${on?'checked':''} onchange="LINK.toggle(${x.id},this.checked,${r?r.id:0})"></td></tr>`;
      }).join('') || '<tr><td colspan="6" class="note">لا توجد مواد لهذا المستوى بعد</td></tr>'}</table>`;
  },
  setTrack(v){ extraTrack = v ? +v : null; LINK.pick(); },
  async toggle(gsId, on, ssId){
    try {
      const cm = ym(), p = period();
      if (on) {
        if (ssId) await api('PATCH', '/rest/v1/student_subjects?id=eq.' + ssId, { active: true, end_month: null, start_month: cm }, 'return=minimal');
        else await api('POST', '/rest/v1/student_subjects', { student_id: cur.id, group_subject_id: gsId, active: true, start_month: cm }, 'return=minimal');
        msg('تم تفعيل المادة');
      } else if (ssId) {
        if (!confirm('إلغاء هذه المادة؟ ستُلغى دفعاتها في الفترة الحالية.')) { LINK.pick(); return; }
        await api('DELETE', '/rest/v1/payments?student_subject_id=eq.' + ssId + '&paid_on=gte.' + p.start + '&paid_on=lte.' + p.end, undefined, 'return=minimal');
        await api('PATCH', '/rest/v1/student_subjects?id=eq.' + ssId, { active: false, end_month: cm }, 'return=minimal');
        msg('تم إلغاء المادة وإبطال دفعات الفترة الحالية');
      }
      LINK.pick();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async group(gid, on){
    try {
      const subsG = SUBJ.filter(x => x.group_id === gid);
      const rows = await api('GET', '/rest/v1/student_subjects?student_id=eq.' + cur.id + '&select=id,group_subject_id,active');
      const cm = ym(), p = period();
      if (on) {
        for (const x of subsG) {
          const r = rows.find(r => r.group_subject_id === x.id);
          if (!r) await api('POST', '/rest/v1/student_subjects', { student_id: cur.id, group_subject_id: x.id, active: true, start_month: cm }, 'return=minimal');
          else if (!r.active) await api('PATCH', '/rest/v1/student_subjects?id=eq.' + r.id, { active: true, end_month: null, start_month: cm }, 'return=minimal');
        }
        msg('تم تفعيل الفوج ومواده');
      } else {
        if (!confirm('إلغاء كل مواد هذا الفوج؟ ستُلغى دفعات الفترة الحالية لها.')) { LINK.pick(); return; }
        for (const x of subsG) {
          const r = rows.find(r => r.group_subject_id === x.id && r.active);
          if (!r) continue;
          await api('DELETE', '/rest/v1/payments?student_subject_id=eq.' + r.id + '&paid_on=gte.' + p.start + '&paid_on=lte.' + p.end, undefined, 'return=minimal');
          await api('PATCH', '/rest/v1/student_subjects?id=eq.' + r.id, { active: false, end_month: cm }, 'return=minimal');
        }
        msg('تم إلغاء الفوج ومواده');
      }
      LINK.pick();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async price(gsId, current, ssId){
    if (!ssId) { msg('فعّل المادة أولاً'); return; }
    const v = prompt('السعر لهذا الشهر فقط (اتركه فارغاً لإلغاء الاستثناء والعودة للسعر الافتراضي):', current);
    if (v === null) return;
    try {
      if (v.trim() === '') await api('DELETE', '/rest/v1/monthly_adjustments?student_subject_id=eq.' + ssId + '&month=eq.' + ym(), undefined, 'return=minimal');
      else await api('POST', '/rest/v1/monthly_adjustments?on_conflict=student_subject_id,month', { student_subject_id: ssId, month: ym(), amount: +v || 0, reason: 'استثناء' }, 'resolution=merge-duplicates,return=minimal');
      msg('تم حفظ السعر لهذا الشهر'); LINK.pick();
    } catch(e){ msg('خطأ: ' + e.message); }
  }
};
window.LINK = LINK;
window.openLinks = async function(cfg){
  C = cfg;
  STUDENTS = await api('GET', '/rest/v1/students?select=id,name,level,track_id&order=name&limit=2000');
  TRACKS = await api('GET', '/rest/v1/tracks?select=id,level,name');
  GROUPS = await api('GET', '/rest/v1/groups?select=id,track_id,name');
  SUBJ = await api('GET', '/rest/v1/group_subjects?select=id,track_id,group_id,subject,teacher_id,default_price');
  document.getElementById('homeBox').insertAdjacentHTML('beforeend', `<div class="card"><h2>ربط التلاميذ بالمواد (المسؤول)</h2>
    <input id="lkQ" placeholder="ابحث عن التلميذ بالاسم" oninput="LINK.filter()">
    <select id="lkList" size="6" style="width:100%" onchange="LINK.pick()"></select>
    <div id="lkBody"></div><div id="lkMsg" class="msg"></div></div>`);
  LINK.filter();
};
})();
