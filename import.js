(function(){
const LBL = [
 ['teachers','ملف الأساتذة (data_teachers.json)'],['classes','ملف الأقسام (data_classes.json)'],
 ['students','ملف التلاميذ (data_students.json)'],['enr1','الاشتراكات الجزء 1 (data_enr_1.json)'],
 ['enr2','الاشتراكات الجزء 2 (data_enr_2.json)'],['pay1','الدفعات الجزء 1 (data_pay_1.json)'],
 ['pay2','الدفعات الجزء 2 (data_pay_2.json)'],['pay3','الدفعات الجزء 3 (data_pay_3.json)']];
let C = null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function log(t){ const el = document.getElementById('impLog'); el.textContent += t + '\n'; }
async function send(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(path + ' ' + r.status + ' ' + (await r.text()));
}
async function batch(table, rows, conflict){
  for (let i = 0; i < rows.length; i += 300) {
    const q = conflict ? '?on_conflict=' + conflict : '';
    await send('POST', '/rest/v1/' + table + q, rows.slice(i, i + 300), conflict ? 'resolution=merge-duplicates,return=minimal' : 'return=minimal');
  }
  log(table + ': ' + rows.length);
}
function readFile(input){
  return new Promise((res, rej) => {
    const f = input.files[0]; if (!f) { res(null); return; }
    const r = new FileReader(); r.onload = () => { try { res(JSON.parse(r.result)); } catch(e){ rej(new Error('ملف غير صالح: ' + f.name)); } };
    r.onerror = () => rej(new Error('تعذّر قراءة الملف')); r.readAsText(f);
  });
}
async function run(){
  document.getElementById('impLog').textContent = '';
  try {
    const get = k => document.getElementById('f_' + k);
    const T = await readFile(get('teachers'));
    const CL = await readFile(get('classes'));
    const ST = await readFile(get('students'));
    const EN = [...(await readFile(get('enr1')) || []), ...(await readFile(get('enr2')) || [])];
    const PY = [...(await readFile(get('pay1')) || []), ...(await readFile(get('pay2')) || []), ...(await readFile(get('pay3')) || [])];
    if (T) await batch('teachers', T.map(t => ({ id: t, name: t, active: true })), 'id');
    if (CL) await batch('classes', CL.map(c => ({ id: c.id, level: c.level, subject: c.subject, teacher_id: c.teacher, rate: c.rate })), 'id');
    if (ST) await batch('students', ST, 'id');
    if (EN.length) await batch('enrollments', EN, 'id');
    if (PY.length) {
      await send('DELETE', '/rest/v1/payments?id=gt.0', undefined, 'return=minimal');
      await batch('payments', PY.map(p => ({ enrollment_id: p.enrollment_id, cover_month: p.cover_month, paid_on: p.paid_on, amount: p.amount, note: p.note || '' })));
    }
    log('تم الاستيراد بنجاح.');
  } catch(e){ log('خطأ: ' + e.message); }
}
window.openImport = function(cfg){
  C = cfg;
  const card = document.getElementById('homeBox');
  card.insertAdjacentHTML('beforeend', `<div class="card"><h2>استيراد البيانات (المسؤول)</h2>
    <p class="note">اختر الملفات من هاتفك، ثم اضغط استيراد. الملفات بالترتيب من الأعلى إلى الأسفل.</p>
    ${LBL.map(([k,t]) => `<div class="row"><span style="min-width:200px">${t}</span><input type="file" id="f_${k}" accept=".json,application/json"></div>`).join('')}
    <button class="go" onclick="run()">استيراد</button>
    <pre id="impLog" style="white-space:pre-wrap;font-size:13px;background:#f0f3f9;padding:10px;border-radius:8px"></pre></div>`);
  window.run = run;
};
})();
