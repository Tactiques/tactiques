(function(){
let C = null;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const TN = { payments:'دفعة', student_subjects:'مادة تلميذ', monthly_adjustments:'استثناء شهر', group_subjects:'مادة في الهيكل', students:'تلميذ', enrollments:'تسجيل قديم', advances:'تسبيق أستاذ', expenses:'مصروف' };
const AN = { INSERT:'إضافة', UPDATE:'تعديل', DELETE:'حذف' };
async function api(path){
  const r = await fetch(C.url + path, { headers: { apikey: C.key, Authorization: 'Bearer ' + C.token } });
  const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : [];
}
function summary(d){
  if (!d) return '';
  const parts = [];
  ['amount','receipt_no','price','default_price','rate','month','cover_month','paid_on','active','subject','name'].forEach(k => {
    if (d[k] !== undefined && d[k] !== null) parts.push(k + ': ' + d[k]);
  });
  return parts.join(' | ');
}
const JN = {
  async load(){
    const day = document.getElementById('jDay').value || new Date().toISOString().slice(0,10);
    const next = new Date(day + 'T00:00:00'); next.setDate(next.getDate() + 1);
    const nd = next.toISOString().slice(0,10);
    const type = document.getElementById('jType').value;
    let path = '/rest/v1/journal?select=*&created_at=gte.' + day + 'T00:00:00&created_at=lt.' + nd + 'T00:00:00&order=created_at.desc&limit=500';
    if (type) path += '&table_name=eq.' + type;
    const rows = await api(path);
    document.getElementById('jBody').innerHTML = `<p class="note">عدد العمليات: ${rows.length}</p>
      <table><tr><th class="n">الوقت</th><th class="n">الحساب</th><th>الدور</th><th>العملية</th><th class="n">التفاصيل</th></tr>
      ${rows.map(r => `<tr><td>${esc((r.created_at||'').slice(11,16))}</td>
        <td class="n">${esc(r.actor_name)}</td><td>${esc(r.actor_role||'-')}</td>
        <td>${esc(AN[r.action]||r.action)} - ${esc(TN[r.table_name]||r.table_name)} (${esc(r.record_id||'')})</td>
        <td class="n" style="font-size:13px">${esc(summary(r.details))}</td></tr>`).join('') || '<tr><td colspan="5" class="note">لا توجد عمليات في هذا اليوم</td></tr>'}</table>`;
  }
};
window.JN = JN;
window.openJournal = function(cfg){
  C = cfg;
  const today = new Date().toISOString().slice(0,10);
  document.getElementById('homeBox').insertAdjacentHTML('beforeend', `<div class="card"><h2>سجل العمليات اليومية (المسؤول)</h2>
    <div class="row"><input type="date" id="jDay" value="${today}" onchange="JN.load()">
    <select id="jType" onchange="JN.load()"><option value="">كل العمليات</option>
      ${Object.keys(TN).map(k => `<option value="${k}">${esc(TN[k])}</option>`).join('')}</select></div>
    <div id="jBody"></div></div>`);
  JN.load();
};
})();
