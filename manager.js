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
  <button onclick="MGR.go('reg')">تسجيل تلميذ</button><button onclick="MGR.go('pay')">استخلاص دفعة</button></div>
  <div id="mgrMsg" class="msg"></div><div id="mgrBody"></div>`;
}
const MGR = {
  async open(){
    const card = document.getElementById('homeBox');
    card.insertAdjacentHTML('beforeend', `<div class="card" id="mgrBox"><h2>لوحة المسيّر</h2>${tabs()}</div>`);
    await loadBase(); MGR.go('tt');
  },
  go(t){ ({ tt: MGR.tt, reg: MGR.reg, pay: MGR.pay })[t](); },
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
      <select id="rl">${['TC','1Bac','2BIOF','2Bac-T','2Bac-SM'].map(l=>`<option>${l}</option>`).join('')}</select>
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
    const list = CLASSES.filter(c => c.level === lvl || (c.level.startsWith(lvl) && lvl === '1Bac'));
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
window.MGR = MGR;
window.openManager = function(cfg){ window.CFG = cfg; MGR.open(); };
})();
