(function(){
const H = () => ({ apikey: CFG.key, Authorization: 'Bearer ' + CFG.token, 'Content-Type': 'application/json' });
const WD = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
let CLASSES = [], STUDENTS = [];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function api(method, path, body, prefer){
  const h = H(); if (prefer) h.Prefer = prefer;
  const r = await fetch(CFG.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(t || r.status);
  return t ? JSON.parse(t) : null;
}
function box(){ return document.getElementById('mgrBox'); }
function msg(t){ const m = document.getElementById('mgrMsg'); if (m) m.textContent = t; }

async function loadBase(){
  CLASSES = await api('GET', '/rest/v1/classes?select=id,level,subject,rate&order=level,subject');
  STUDENTS = await api('GET', '/rest/v1/students?select=id,name,level&order=name&limit=2000');
}
function tabs(){
  return `<div class="mtabs"><button onclick="MGR.go('tt')">الجدول الزمني</button>
  <button onclick="MGR.go('reg')">تسجيل تلميذ</button><button onclick="MGR.go('pay')">استخلاص دفعة</button>
  <button onclick="MGR.go('sub')">مواد التلميذ</button><button onclick="MGR.go('att')">الغياب</button><button onclick="MGR.go('nts')">ملاحظات الأساتذة</button></div>
  <div id="mgrMsg" class="msg"></div><div id="mgrBody"></div>`;
}
const MGR = {
  async open(){
    const card = document.getElementById('homeBox');
    card.insertAdjacentHTML('beforeend', `<div class="card" id="mgrBox"><h2>لوحة المسيّر</h2>${tabs()}</div>`);
    await loadBase(); MGR.go('tt');
  },
  go(t){ ({ tt: MGR.tt, reg: MGR.reg, pay: MGR.pay, sub: MGR.sub, att: MGR.att, nts: MGR.nts })[t](); },
  async tt(){
    const rows = await api('GET', '/rest/v1/timetable?select=id,weekday,start_time,end_time,room,class_id&order=weekday,start_time');
    const lbl = id => { const c = CLASSES.find(x=>x.id===id); return c ? c.level + ' - ' + c.subject : id; };
    document.getElementById('mgrBody').innerHTML = `
      <h3>إضافة حصة</h3>
      <select id="tc">${CLASSES.map(c=>`<option value="${esc(c.id)}">${esc(c.level)} - ${esc(c.subject)}</option>`).join('')}</select>
      <select id="tw">${WD.map((d,i)=>`<option value="${i}">${d}</option>`).join('')}</select>
      <input id="ts" type="time" value="18:30"> <input id="te" type="time" value="20:00">
      <input id="tr" placeholder="القاعة">
      <button class="go" onclick="MGR.addSlot()">إضافة</button>
      <h3>الحصص المسجلة (${rows.length})</h3>
      <table><tr><th>اليوم</th><th>الوقت</th><th>القسم</th><th></th></tr>
      ${rows.map(r=>`<tr><td>${WD[r.weekday]}</td><td>${r.start_time.slice(0,5)} - ${r.end_time.slice(0,5)}</td><td>${esc(lbl(r.class_id))}</td>
        <td><button class="del" onclick="MGR.delSlot(${r.id})">حذف</button></td></tr>`).join('')}</table>`;
  },
  async addSlot(){
    try {
      await api('POST', '/rest/v1/timetable', { class_id: document.getElementById('tc').value,
        weekday: +document.getElementById('tw').value, start_time: document.getElementById('ts').value,
        end_time: document.getElementById('te').value, room: document.getElementById('tr').value }, 'return=minimal');
      msg('تمت إضافة الحصة'); MGR.tt();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async delSlot(id){
    if (!confirm('حذف هذه الحصة؟')) return;
    try { await api('DELETE', '/rest/v1/timetable?id=eq.' + id, undefined, 'return=minimal'); msg('تم الحذف'); MGR.tt(); }
    catch(e){ msg('خطأ: ' + e.message); }
  },
  reg(){
    const today = new Date().toISOString().slice(0,10);
    document.getElementById('mgrBody').innerHTML = `
      <h3>تسجيل تلميذ جديد</h3>
      <input id="rn" placeholder="اسم التلميذ الكامل">
      <select id="rl" onchange="MGR.subjects()">${[...new Set(CLASSES.map(c=>c.level))].map(l=>`<option>${esc(l)}</option>`).join('')}</select>
      <label><input type="checkbox" id="rrem"> تلميذ عن بعد</label>
      <label><input type="checkbox" id="rreg" checked> واجب الانخراط 50 درهم</label>
      <h4>المواد (أدخل السعر الشهري)</h4>
      <div id="rsub"></div>
      <label>شهر أول تغطيه الدفعة: <input type="month" id="rm" value="${today.slice(0,7)}"></label>
      <label>تاريخ الأداء: <input type="date" id="rd" value="${today}"></label>
      <button class="go" onclick="MGR.saveStudent()">تسجيل</button>`;
    MGR.subjects();
  },
  subjects(){
    const lvl = document.getElementById('rl').value;
    const list = CLASSES.filter(c => c.level === lvl);
    document.getElementById('rsub').innerHTML = list.map((c,i)=>`<div class="row">
      <label><input type="checkbox" data-c="${esc(c.id)}"> ${esc(c.level)} - ${esc(c.subject)}</label>
      <input type="number" id="sp${i}" value="0" style="width:90px"></div>`).join('') || '<p>لا توجد مواد لهذا المستوى</p>';
  },
  async saveStudent(){
    const name = document.getElementById('rn').value.trim();
    const level = document.getElementById('rl').value;
    if (!name) { msg('اكتب اسم التلميذ'); return; }
    try {
      const [st] = await api('POST', '/rest/v1/students', { name, level,
        remote: document.getElementById('rrem').checked,
        registration: document.getElementById('rreg').checked ? 50 : 0,
        reg_paid_on: document.getElementById('rd').value }, 'return=representation');
      const boxes = [...document.querySelectorAll('#rsub input[type=checkbox]')];
      const enr = [];
      boxes.forEach((cb,i) => { if (cb.checked) enr.push({ student_id: st.id, class_id: cb.dataset.c,
        price: +document.getElementById('sp'+i).value || 0, rate: (CLASSES.find(c=>c.id===cb.dataset.c)||{}).rate || 0.6 }); });
      if (enr.length) await api('POST', '/rest/v1/enrollments', enr, 'return=minimal');
      const pm = document.getElementById('rm').value, pd = document.getElementById('rd').value;
      const pays = [];
      const subs = await api('GET', '/rest/v1/enrollments?student_id=eq.' + st.id + '&select=id,price');
      subs.forEach(s => { if (s.price > 0) pays.push({ enrollment_id: s.id, cover_month: pm, paid_on: pd, amount: s.price, note: 'تسجيل' }); });
      if (pays.length) await api('POST', '/rest/v1/payments', pays, 'return=minimal');
      await loadBase();
      msg('تم تسجيل ' + name + ' بالمواد والدفعة الأولى');
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  pay(){
    document.getElementById('mgrBody').innerHTML = `
      <h3>استخلاص دفعة</h3>
      <input id="ps" placeholder="ابحث عن اسم التلميذ" oninput="MGR.filterPay()">
      <select id="pst" size="6" style="width:100%"></select>
      <div id="penr"></div>
      <label>الشهر المغطى: <input type="month" id="pm" value="${new Date().toISOString().slice(0,7)}"></label>
      <label>تاريخ الأداء: <input type="date" id="pd" value="${new Date().toISOString().slice(0,10)}"></label>
      <input id="pa" type="number" placeholder="المبلغ"> <input id="pn" placeholder="ملاحظة">
      <button class="go" onclick="MGR.savePay()">تسجيل الدفعة</button>`;
    MGR.filterPay();
    document.getElementById('pst').onchange = MGR.loadEnr;
  },
  filterPay(){
    const q = document.getElementById('ps').value.trim().toLowerCase();
    document.getElementById('pst').innerHTML = STUDENTS.filter(s=>!q || s.name.toLowerCase().includes(q)).slice(0,200)
      .map(s=>`<option value="${s.id}">${esc(s.name)} (${esc(s.level)})</option>`).join('');
    MGR.loadEnr();
  },
  async loadEnr(){
    const sid = document.getElementById('pst').value;
    if (!sid) return;
    const rows = await api('GET', '/rest/v1/enrollments?student_id=eq.' + sid + '&select=id,class_id,price');
    document.getElementById('penr').innerHTML = `<select id="pe">${rows.map(r=>{
      const c = CLASSES.find(x=>x.id===r.class_id) || {}; return `<option value="${r.id}" data-p="${r.price}">${esc(c.subject||r.class_id)} - ${r.price}</option>`; }).join('')}</select>`;
    const sel = document.getElementById('pe'); if (sel) { sel.onchange = () => document.getElementById('pa').value = sel.selectedOptions[0].dataset.p; sel.onchange(); }
  },
  async savePay(){
    try {
      await api('POST', '/rest/v1/payments', { enrollment_id: +document.getElementById('pe').value,
        cover_month: document.getElementById('pm').value, paid_on: document.getElementById('pd').value,
        amount: +document.getElementById('pa').value, note: document.getElementById('pn').value }, 'return=minimal');
      msg('تم تسجيل الدفعة');
    } catch(e){ msg('خطأ: ' + e.message); }
  }
};

let CUTOFF = 26, PRICES = {};
async function loadPrices(){
  const rows = await api('GET', '/rest/v1/enrollments?select=class_id,price&limit=5000');
  const cnt = {};
  rows.forEach(r => { if (r.price > 0) { cnt[r.class_id] = cnt[r.class_id] || {}; cnt[r.class_id][r.price] = (cnt[r.class_id][r.price]||0)+1; } });
  Object.keys(cnt).forEach(cid => { let best=0, bn=-1; Object.keys(cnt[cid]).forEach(p => { if (cnt[cid][p] > bn) { bn = cnt[cid][p]; best = +p; } }); PRICES[cid] = best; });
  try { const s = await api('GET', '/rest/v1/settings?key=eq.cutoff_day&select=value'); if (s.length) CUTOFF = +s[0].value; } catch(e) {}
}
function periodStart(){ // day after cutoff of previous month
  const d = new Date(); let y = d.getFullYear(), m = d.getMonth(); // 0-based current month
  let start = new Date(y, m-1, CUTOFF+1);
  if (d.getDate() <= CUTOFF) start = new Date(y, m-2, CUTOFF+1);
  return start.toISOString().slice(0,10);
}
function periodEnd(){
  const d = new Date(); let y = d.getFullYear(), m = d.getMonth();
  let end = new Date(y, m, CUTOFF);
  if (d.getDate() > CUTOFF) end = new Date(y, m+1, CUTOFF);
  return end.toISOString().slice(0,10);
}
Object.assign(MGR, {
  async sub(){
    await loadPrices();
    const q = '';
    document.getElementById('mgrBody').innerHTML = `
      <h3>مواد التلميذ (قديم أو جديد)</h3>
      <input id="ss" placeholder="ابحث عن اسم التلميذ" oninput="MGR.subFilter()">
      <select id="sst" size="6" style="width:100%" onchange="MGR.subLoad()"></select>
      <div id="sbox"></div>
      <p class="note">الشرح: المادة المفعّلة تحمل سعرها. السعر 0 يعني غير مفعّلة ولا تُحسب للأستاذ. تعديل السعر يعني تخفيضاً.</p>`;
    MGR.subFilter();
  },
  subFilter(){
    const q = document.getElementById('ss').value.trim().toLowerCase();
    document.getElementById('sst').innerHTML = STUDENTS.filter(s=>!q || s.name.toLowerCase().includes(q)).slice(0,200)
      .map(s=>`<option value="${s.id}">${esc(s.name)} (${esc(s.level)})</option>`).join('');
    MGR.subLoad();
  },
  async subLoad(){
    const sid = +document.getElementById('sst').value;
    if (!sid) return;
    const st = STUDENTS.find(s => s.id === sid) || {};
    const enr = await api('GET', '/rest/v1/enrollments?student_id=eq.' + sid + '&select=id,class_id,price');
    const rows = CLASSES.filter(c => c.level === st.level);
    const subjects = [...new Set(rows.map(c => c.subject))];
    const bySub = {};
    rows.forEach(c => { bySub[c.subject] = c; });
    document.getElementById('sbox').innerHTML = `<h4>${esc(st.name||'')} - ${esc(st.level||'')}</h4>
      <table><tr><th>المادة</th><th>مفعّلة</th><th>السعر الشهري</th><th></th></tr>
      ${subjects.map(sb => {
        const c = bySub[sb]; if (!c) return `<tr><td>${sb}</td><td colspan="3" class="note">غير متوفرة لهذا المستوى</td></tr>`;
        const e = enr.find(x => x.class_id === c.id);
        const price = e ? e.price : 0;
        const def = PRICES[c.id] || 0;
        return `<tr><td>${sb}</td>
          <td><input type="checkbox" ${price>0?'checked':''} onchange="MGR.subToggle(${sid},'${esc(c.id)}',this.checked,${def},${e?e.id:0})"></td>
          <td><input type="number" value="${price}" style="width:90px" onchange="MGR.subPrice(${sid},'${esc(c.id)}',this.value,${e?e.id:0})"></td>
          <td class="note">${def ? 'الافتراضي ' + def : ''}</td></tr>`;
      }).join('')}</table>`;
  },
  async subToggle(sid, classId, on, def, eid){
    try {
      if (on) {
        if (eid) await api('PATCH', '/rest/v1/enrollments?id=eq.' + eid, { price: def }, 'return=minimal');
        else await api('POST', '/rest/v1/enrollments', { student_id: sid, class_id: classId, price: def, rate: (CLASSES.find(c=>c.id===classId)||{}).rate || 0.6 }, 'return=minimal');
        msg('تم تفعيل المادة بسعر ' + def);
      } else if (eid) {
        // إلغاء المادة: إبطال دفعات الفترة الحالية وتصفير السعر
        await api('DELETE', '/rest/v1/payments?enrollment_id=eq.' + eid + '&paid_on=gte.' + periodStart() + '&paid_on=lte.' + periodEnd(), undefined, 'return=minimal');
        await api('PATCH', '/rest/v1/enrollments?id=eq.' + eid, { price: 0 }, 'return=minimal');
        msg('تم إلغاء المادة، وأُبطلت دفعات الفترة الحالية لها');
      }
      MGR.subLoad();
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async subPrice(sid, classId, val, eid){
    try {
      const p = +val || 0;
      if (eid) await api('PATCH', '/rest/v1/enrollments?id=eq.' + eid, { price: p }, 'return=minimal');
      else if (p > 0) await api('POST', '/rest/v1/enrollments', { student_id: sid, class_id: classId, price: p, rate: (CLASSES.find(c=>c.id===classId)||{}).rate || 0.6 }, 'return=minimal');
      msg('تم حفظ السعر');
      MGR.subLoad();
    } catch(e){ msg('خطأ: ' + e.message); }
  }
});


Object.assign(MGR, {
  async att(){
    const today = new Date().toISOString().slice(0,10);
    document.getElementById('mgrBody').innerHTML = `
      <h3>الغياب</h3>
      <select id="ac" onchange="MGR.attLoad()">${CLASSES.map(c=>`<option value="${esc(c.id)}">${esc(c.level)} - ${esc(c.subject)}</option>`).join('')}</select>
      <input type="date" id="ad" value="${today}" onchange="MGR.attLoad()">
      <select id="at"></select>
      <div id="alist"></div>`;
    MGR.attLoad();
  },
  async attLoad(){
    const cid = document.getElementById('ac').value;
    const date = document.getElementById('ad').value;
    if (!cid || !date) return;
    const wd = new Date(date + 'T12:00:00').getDay();
    const slots = await api('GET', '/rest/v1/timetable?class_id=eq.' + encodeURIComponent(cid) + '&weekday=eq.' + wd + '&select=start_time,end_time');
    const opts = slots.map(s => `${s.start_time.slice(0,5)}-${s.end_time.slice(0,5)}`);
    document.getElementById('at').innerHTML = opts.length ? opts.map(o=>`<option>${o}</option>`).join('') : '<option value="">لا توجد حصة في هذا اليوم</option>';
    const enr = await api('GET', '/rest/v1/enrollments?class_id=eq.' + encodeURIComponent(cid) + '&price=gt.0&select=student_id');
    const ids = enr.map(e => e.student_id);
    const existing = await api('GET', '/rest/v1/attendance?class_id=eq.' + encodeURIComponent(cid) + '&session_date=eq.' + date + '&select=student_id,session_time,status');
    const rows = STUDENTS.filter(s => ids.includes(s.id));
    window.ATT_ROWS = rows;
    document.getElementById('alist').innerHTML = `<table><tr><th class="n">التلميذ</th><th>الحالة</th></tr>
      ${rows.map(s => {
        const ex = existing.find(x => x.student_id === s.id);
        const v = ex ? ex.status : '';
        return `<tr><td>${esc(s.name)}</td><td>
          <select data-s="${s.id}"><option value=""></option><option value="V" ${v==='V'?'selected':''}>حاضر (V)</option><option value="A" ${v==='A'?'selected':''}>غائب (A)</option></select></td></tr>`;
      }).join('')}</table>
      <button class="go" onclick="MGR.attSave()">حفظ الغياب</button>`;
  },
  async attSave(){
    try {
      const cid = document.getElementById('ac').value;
      const date = document.getElementById('ad').value;
      const slot = document.getElementById('at').value;
      if (!slot) { msg('لا توجد حصة في هذا اليوم'); return; }
      const rows = [];
      document.querySelectorAll('#alist select[data-s]').forEach(sel => {
        if (sel.value) rows.push({ class_id: cid, student_id: +sel.dataset.s, session_date: date, session_time: slot, status: sel.value });
      });
      if (rows.length) await api('POST', '/rest/v1/attendance?on_conflict=class_id,student_id,session_date,session_time', rows, 'resolution=merge-duplicates,return=minimal');
      msg('تم حفظ الغياب (' + rows.length + ' تلميذ)');
    } catch(e){ msg('خطأ: ' + e.message); }
  },
  async nts(){
    try {
      const rows = await api('GET', '/rest/v1/notes?select=teacher_id,student_id,body,updated_at&order=updated_at.desc&limit=500');
      const nameOf = id => (STUDENTS.find(s=>s.id===id)||{}).name || id;
      document.getElementById('mgrBody').innerHTML = `<h3>ملاحظات الأساتذة على التلاميذ (${rows.length})</h3>
        <table><tr><th class="n">الأستاذ</th><th class="n">التلميذ</th><th class="n">الملاحظة</th></tr>
        ${rows.map(r=>`<tr><td>${esc(r.teacher_id)}</td><td class="n">${esc(nameOf(r.student_id))}</td><td class="n">${esc(r.body)}</td></tr>`).join('') || '<tr><td colspan="3" class="note">لا توجد ملاحظات</td></tr>'}</table>`;
    } catch(e){ msg('خطأ: ' + e.message + ' (تأكد من تشغيل سطر صلاحية الملاحظات)'); }
  }
});

window.MGR = MGR;
window.openManager = function(cfg){ window.CFG = cfg; MGR.open(); };
})();
