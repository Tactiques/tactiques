(function(){
let C = null, STUDENTS = [], TRACKS = [], SUBJ = [], GROUPS = [], CUTOFF = 26, cur = null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null;
}
function msg(t){ const m = document.getElementById('lkMsg'); if (m) m.textContent = t; }
let SEL_MONTH = null;
function CM(){ return SEL_MONTH || ym(); }
function monthList(){
  const out = []; const d = new Date();
  for (let i = -6; i <= 2; i++) { const x = new Date(d.getFullYear(), d.getMonth()+i, 1); out.push(x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')); }
  return out;
}
function ym(){ const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0'); }
function period(){ // من يوم بعد القفل في الشهر السابق حتى القفل في الشهر الحالي
  const d = new Date(); let y = d.getFullYear(), m = d.getMonth();
  let end = new Date(y, m, CUTOFF), start = new Date(y, m-1, CUTOFF+1);
  if (d.getDate() > CUTOFF) { end = new Date(y, m+1, CUTOFF); start = new Date(y, m, CUTOFF+1); }
  return { start: start.toISOString().slice(0,10), end: end.toISOString().slice(0,10) };
}
const LKG = {};
const LINK = {
  filter(){
    const q = document.getElementById('lkQ').value.trim().toLowerCase();
    const lv = (document.getElementById('lkLevel') || {}).value || 'TC';
    const inLevel = st => lv === 'TC' ? /^TC/i.test(st.level)
      : lv === '1Bac' ? /^1Bac/i.test(st.level)
      : /^2Bac|^2BIOF/i.test(st.level);
    const list = STUDENTS.filter(s => inLevel(s) && (!q || s.name.toLowerCase().includes(q))).slice(0, 300);
    document.getElementById('lkList').innerHTML = list.map(s => `<option value="${s.id}">${esc(s.name)} (${esc(s.level)})</option>`).join('');
  },
  async pick(){
    const sid = +document.getElementById('lkList').value; if (!sid) return;
    cur = STUDENTS.find(s => s.id === sid);
    const rows = await api('GET', '/rest/v1/student_subjects?student_id=eq.' + sid + '&select=id,group_subject_id,active,start_month,end_month');
    const adj = await api('GET', '/rest/v1/monthly_adjustments?month=eq.' + CM() + '&select=student_subject_id,amount');
    const activeIds = rows.filter(r => r.active).map(r => r.id);
    const pays = activeIds.length ? await api('GET', '/rest/v1/payments?student_subject_id=in.(' + activeIds.join(',') + ')&cover_month=eq.' + CM() + '&select=id,student_subject_id,amount') : [];
    const lk = x => String(x || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const base = k => (k.startsWith('2BIOF') ? '2BAC' : k);
    const levelTracks = TRACKS.filter(t => base(lk(cur.level)).startsWith(base(lk(t.level))));
    const tIds = cur.track_id ? [cur.track_id] : [];
    const levelOpts = [...new Set(STUDENTS.map(x => x.level))].sort().map(l => `<option ${l===cur.level?'selected':''}>${esc(l)}</option>`).join('');
    const trackOpts = `<option value="">اختر الشعبة</option>` + levelTracks.map(t => `<option value="${t.id}" ${t.id===cur.track_id?'selected':''}>${esc(t.name)}</option>`).join('');
    const mOpts = monthList().map(m => `<option ${m===CM()?'selected':''}>${m}</option>`).join('');
    const selectors = `<div class="row"><label>الشهر: <select onchange="LINK.setMonth(this.value)">${mOpts}</select></label> <label>القسم: <select onchange="LINK.setLevel(this.value)">${levelOpts}</select></label>
      <label>الشعبة: <select onchange="LINK.setTrack(this.value)">${trackOpts}</select></label></div>`;
    const subs = SUBJ.filter(x => tIds.includes(x.track_id));
    const groupsHere = GROUPS.filter(g => tIds.includes(g.track_id));
    const groupChecks = groupsHere.map(g => {
      const gsIds = subs.filter(x => x.group_id === g.id).map(x => x.id);
      const allOn = gsIds.length > 0 && gsIds.every(id => rows.some(r => r.group_subject_id === id && r.active));
      return `<label class="gchk"><input type="checkbox" ${allOn?'checked':''} onchange="LINK.group(${g.id},this.checked)"> ${esc(g.name)}</label>`;
    }).join(' ');
    const payIds = rows.filter(r => r.active).map(r => r.id);
    document.getElementById('lkBody').innerHTML = `<h3>${esc(cur.name)} <button class="del" onclick="LINK.editName()">تصحيح الاسم</button></h3>${selectors}
      ${!cur.track_id ? '<p class="note">اختر الشعبة لتظهر مواد هذه الشعبة فقط</p>' : ''}
      <h4>الأفواج</h4><div class="groups">${groupChecks || '<span class="note">لا توجد أفواج في هذا المستوى</span>'}</div>
      <h4>المواد</h4>
      <p class="note">الشهر الحالي: ${CM()}. المادة المفعّلة تحمل سعرها الافتراضي. الضغط على السعر يعطي تغيير سعر لهذا الشهر فقط.</p>
      <table><tr><th class="n">المسار</th><th>المادة</th><th>الفوج</th><th>الأستاذ</th><th>السعر</th><th>مفعّلة</th><th>المتبقي لهذا الشهر</th><th>الحالة لهذا الشهر</th><th>تسجيل دفعة</th></tr>
      ${subs.map(x => {
        const t = levelTracks.find(t => t.id === x.track_id) || {};
        const g = GROUPS.find(g => g.id === x.group_id) || {};
        const r = rows.find(r => r.group_subject_id === x.id);
        const on = !!(r && r.active);
        const a = r ? adj.find(a => a.student_subject_id === r.id) : null;
        const price = a ? a.amount : x.default_price;
        return `<tr><td class="n">${esc(t.name)}</td><td>${esc(x.subject)}</td><td>${esc(g.name||'-')}</td><td>${esc(x.teacher_id||'-')}</td>
          <td><button class="del" onclick="LINK.price(${x.id},${price},${r?r.id:0})">${Number(price).toLocaleString('en-US')}${a?' *':''}</button></td>
          <td><input type="checkbox" ${on?'checked':''} onchange="LINK.toggle(${x.id},this.checked,${r?r.id:0})"></td>
          ${(() => { const paid = pays.filter(p => p.student_subject_id === (r && r.id)).reduce((a,p) => a + Number(p.amount), 0);
            if (!r || !r.active) return '<td class="note">-</td><td class="note">-</td><td class="note">-</td>';
            const rcn = ((pays.find(p => p.student_subject_id === r.id) || {}).receipt_no) || '';
            const st = (paid >= price ? '<span class="ok">مؤدّى</span>' : (paid > 0 ? '<span class="warn">جزئي ' + paid + '</span>' : '<span class="bad">غير مؤدّى</span>')) + (rcn ? ' <span class="note">وصل ' + rcn + '</span>' : '');
            const lastPays = pays.filter(p => p.student_subject_id === r.id);
            const cancelBtns = lastPays.map(p => `<button class="del" onclick="LINK.cancelPay(${p.id})">إلغاء دفعة ${Number(p.amount)}</button>`).join(' ');
            const remain = Math.max(0, price - paid);
            return `<td><b>${remain.toLocaleString('en-US')}</b></td><td>${st}</td><td><input type="number" id="pay${r.id}" value="${Math.max(0, price - paid)}" style="width:90px"> <button class="go" onclick="LINK.pay(${r.id})">تسجيل</button><div>${cancelBtns}</div></td>`; })()}
          </tr>`;
      }).join('') || '<tr><td colspan="6" class="note">لا توجد مواد لهذا المستوى بعد</td></tr>'}</table><div class="row" style="margin-top:12px"><input id="rcpt" maxlength="4" inputmode="numeric" placeholder="رقم الوصل (4 أرقام)" style="width:180px"><button class="go" onclick="LINK.confirmPay(${JSON.stringify(payIds)})">تأكيد الدفع لكل المواد</button></div>`;
  },
  async toggle(gsId, on, ssId){
    try {
      const cm = CM(), p = period();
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
  setMonth(v){ SEL_MONTH = v; LINK.pick(); },
  async editName(){
    try {
      const nn = prompt('الاسم الكامل الصحيح للتلميذ:', cur.name);
      if (!nn || !nn.trim() || nn.trim() === cur.name) return;
      await api('PATCH', '/rest/v1/students?id=eq.' + cur.id, { name: nn.trim() }, 'return=minimal');
      STUDENTS = await api('GET', '/rest/v1/students?select=id,name,level,track_id&order=name&limit=2000');
      msg('تم تصحيح الاسم'); LINK.filter(); LINK.pick();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async setTrack(v){
    try {
      await api('PATCH', '/rest/v1/students?id=eq.' + cur.id, { track_id: v ? +v : null }, 'return=minimal');
      STUDENTS = await api('GET', '/rest/v1/students?select=id,name,level,track_id&order=name&limit=2000');
      msg('تم حفظ الشعبة'); LINK.pick();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async setLevel(v){
    try {
      await api('PATCH', '/rest/v1/students?id=eq.' + cur.id, { level: v, track_id: null }, 'return=minimal');
      STUDENTS = await api('GET', '/rest/v1/students?select=id,name,level,track_id&order=name&limit=2000');
      msg('تم حفظ القسم'); LINK.filter(); LINK.pick();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  rcpt(){
    const v = (document.getElementById('rcpt') || {}).value || '';
    if (!/^[0-9]{4}$/.test(v.trim())) { throw new Error('أدخل رقم الوصل (4 أرقام) قبل تأكيد الدفع'); }
    return v.trim();
  },
  async pay(ssId){
    try {
      const v = +document.getElementById('pay' + ssId).value || 0;
      if (v <= 0) { msg('أدخل مبلغاً صحيحاً'); return; }
      const rc = LINK.rcpt();
      const d = new Date().toISOString().slice(0,10);
      await api('POST', '/rest/v1/payments', { student_subject_id: ssId, cover_month: CM(), paid_on: d, amount: v, note: '', receipt_no: rc }, 'return=minimal');
      msg('تم تسجيل الدفعة'); LINK.pick();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async confirmPay(ids){
    try {
      const rc = LINK.rcpt();
      const d = new Date().toISOString().slice(0,10), rows = [];
      (ids || []).forEach(id => {
        const el = document.getElementById('pay' + id); const v = el ? +el.value : 0;
        if (v > 0) rows.push({ student_subject_id: id, cover_month: CM(), paid_on: d, amount: v, note: '', receipt_no: rc });
      });
      if (!rows.length) { msg('لا توجد مبالغ مدخلة للتأكيد'); return; }
      await api('POST', '/rest/v1/payments', rows, 'return=minimal');
      msg('تم تأكيد دفع ' + rows.length + ' مادة'); LINK.pick();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async cancelPay(id){
    if (!confirm('إلغاء هذه الدفعة نهائياً؟ سيُسجَّل الإلغاء في سجل العمليات.')) return;
    try {
      await api('DELETE', '/rest/v1/payments?id=eq.' + id, undefined, 'return=minimal');
      msg('تم إلغاء الدفعة'); LINK.pick();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async group(gid, on){
    try {
      const subsG = SUBJ.filter(x => x.group_id === gid);
      const rows = await api('GET', '/rest/v1/student_subjects?student_id=eq.' + cur.id + '&select=id,group_subject_id,active');
      const cm = CM(), p = period();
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
      if (v.trim() === '') await api('DELETE', '/rest/v1/monthly_adjustments?student_subject_id=eq.' + ssId + '&month=eq.' + CM(), undefined, 'return=minimal');
      else await api('POST', '/rest/v1/monthly_adjustments?on_conflict=student_subject_id,month', { student_subject_id: ssId, month: CM(), amount: +v || 0, reason: 'استثناء' }, 'resolution=merge-duplicates,return=minimal');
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
    <select id="lkLevel" onchange="LINK.filter()"><option value="TC">TC</option><option value="1Bac">1Bac</option><option value="2Bac">2Bac</option></select>
    <input id="lkQ" placeholder="ابحث عن التلميذ بالاسم" oninput="LINK.filter()">
    <select id="lkList" size="6" style="width:100%" onchange="LINK.pick()"></select>
    <div id="lkBody"></div><div id="lkMsg" class="msg"></div></div>`);
  LINK.filter();
};
})();
