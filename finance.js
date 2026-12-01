(function(){
let C = null;
const LG = localStorage.getItem('tqLang') === 'fr' ? 'fr' : 'ar';
const TR = {
  ar: { students:'لائحة التلاميذ', name:'الاسم', price:'السعر', title:'المالية (المسؤول)', profit:'الأرباح', expenses:'المصاريف', teachers:'حسابات الأساتذة',
        month:'الشهر', period:'الفترة', from:'من', to:'إلى', collected:'المحصّل', teacherPay:'اجرة الأساتذة',
        expTotal:'المصاريف', net:'الربح الصافي', date:'التاريخ', category:'الفئة', desc:'الوصف', amount:'المبلغ', action:'إجراء',
        del:'حذف', add:'إضافة', addExp:'إضافة مصروف', catPh:'الفئة (كراء، هاتف، نظافة...)', descPh:'وصف', amtPh:'المبلغ',
        noExp:'لا توجد مصاريف في هذه الفترة', teacher:'الأستاذ', due:'المستحق', advances:'التسبيقات', balance:'الرصيد',
        advTitle:'تسبيق لأستاذ', advBtn:'تسجيل التسبيق', advNote:'ملاحظة', confirmDel:'حذف هذا المصروف؟', pickNone:'' },
  fr: { students:'Liste des élèves', name:'Nom', price:'Prix', title:'Finances (administrateur)', profit:'Bénéfices', expenses:'Dépenses', teachers:'Comptes des professeurs',
        month:'Mois', period:'Période', from:'du', to:'au', collected:'Encaissé', teacherPay:'Rémunération des professeurs',
        expTotal:'Dépenses', net:'Bénéfice net', date:'Date', category:'Catégorie', desc:'Description', amount:'Montant', action:'Action',
        del:'Supprimer', add:'Ajouter', addExp:'Ajouter une dépense', catPh:'Catégorie (loyer, téléphone, nettoyage...)', descPh:'Description', amtPh:'Montant',
        noExp:'Aucune dépense sur cette période', teacher:'Professeur', due:'Dû', advances:'Avances', balance:'Solde',
        advTitle:'Avance à un professeur', advBtn:'Enregistrer l’avance', advNote:'Note', confirmDel:'Supprimer cette dépense ?', pickNone:'' }
};
const t = k => TR[LG][k] || TR.ar[k] || k;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num = n => Number(n || 0).toLocaleString(LG === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 2 });
async function api(method, path, body, prefer){
  const h = { apikey: C.key, Authorization: 'Bearer ' + C.token, 'Content-Type': 'application/json' };
  if (prefer) h.Prefer = prefer;
  const r = await fetch(C.url + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const tx = await r.text(); if (!r.ok) throw new Error(tx || r.status); return tx ? JSON.parse(tx) : null;
}
function msg(x){ const m = document.getElementById('fMsg'); if (m) m.textContent = x; }
function periodFor(ym){
  const [y,m] = ym.split('-').map(Number);
  const end = `${y}-${String(m).padStart(2,'0')}-26`;
  const pm = m === 1 ? [y-1,12] : [y,m-1];
  return { start: `${pm[0]}-${String(pm[1]).padStart(2,'0')}-27`, end };
}
function months(){
  // الشهر الحالي فقط: الأشهر السابقة تُقفل ولا تدخل في الحساب
  const d = new Date(); const dd = d.getDate() >= 27 ? new Date(d.getFullYear(), d.getMonth()+1, 1) : new Date(d.getFullYear(), d.getMonth(), 1);
  return [dd.getFullYear()+'-'+String(dd.getMonth()+1).padStart(2,'0')];
}
async function compute(ym){
  const p = periodFor(ym);
  const pays = await api('GET', '/rest/v1/payments?paid_on=gte.' + p.start + '&paid_on=lte.' + p.end + '&select=id,enrollment_id,student_subject_id,amount');
  const enrRate = {}, grpRate = {};
  (await api('POST', '/rest/v1/rpc/get_enrollment_rates', {})).forEach(x => enrRate[x.enrollment_id] = Number(x.rate));
  (await api('POST', '/rest/v1/rpc/get_group_rates', {})).forEach(x => grpRate[x.group_subject_id] = Number(x.rate));
  const enr = await api('GET', '/rest/v1/enrollments?select=id,class_id');
  const cls = await api('GET', '/rest/v1/classes?select=id,teacher_id');
  const ss = await api('GET', '/rest/v1/student_subjects?select=id,group_subject_id');
  const gs = await api('GET', '/rest/v1/group_subjects?select=id,teacher_id');
  const eT = {}; enr.forEach(e => { const c = cls.find(x => x.id === e.class_id); eT[e.id] = c ? c.teacher_id : null; });
  const ssG = {}; ss.forEach(x => ssG[x.id] = x.group_subject_id);
  const sT = {}; gs.forEach(g => sT[g.id] = g.teacher_id);
  const perTeacher = {}; let collected = 0, teacherPay = 0;
  pays.forEach(pm => {
    const amt = Number(pm.amount); collected += amt;
    let teacher = null, rate = 0;
    if (pm.enrollment_id) { teacher = eT[pm.enrollment_id]; rate = enrRate[pm.enrollment_id] || 0; }
    else if (pm.student_subject_id) { const g = ssG[pm.student_subject_id]; teacher = sT[g]; rate = grpRate[g] || 0; }
    const share = amt * rate; teacherPay += share;
    if (teacher) perTeacher[teacher] = (perTeacher[teacher] || 0) + share;
  });
  const exps = await api('GET', '/rest/v1/expenses?exp_date=gte.' + p.start + '&exp_date=lte.' + p.end + '&select=id,exp_date,category,description,amount&order=exp_date');
  const advs = await api('GET', '/rest/v1/advances?adv_date=gte.' + p.start + '&adv_date=lte.' + p.end + '&select=id,teacher_id,adv_date,amount,note&order=adv_date');
  const expTotal = exps.reduce((a,x) => a + Number(x.amount), 0);
  return { p, collected, teacherPay, expTotal, profit: collected - teacherPay - expTotal, perTeacher, exps, advs };
}
async function archiveFor(m){
  const a = await api('GET', '/rest/v1/archive_months?month=eq.' + m + '&select=*');
  if (!a.length) return null;
  const t = await api('GET', '/rest/v1/archive_teachers?month=eq.' + m + '&select=teacher,pay,students&order=teacher');
  const st = await api('GET', '/rest/v1/archive_students?month=eq.' + m + '&select=teacher,idx,name,price&order=teacher,idx');
  return { m: a[0], teachers: t, students: st };
}
const FN = {
  async settlements(){
    const rows = await api('GET', '/rest/v1/teacher_settlements?select=teacher,period_end,due,advances,settled&order=period_end.desc,teacher');
    document.getElementById('fBody').innerHTML = `<h3>التخليص الشهري للأساتذة</h3>
      <table><tr><th class="n">الأستاذ</th><th>نهاية الفترة</th><th>المستحق</th><th>التسبيقات</th><th>المخلّص</th></tr>
      ${rows.map(r => `<tr><td class="n">${esc(r.teacher)}</td><td>${esc(r.period_end)}</td><td>${num(r.due)}</td><td>${num(r.advances)}</td><td><b>${num(r.settled)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="note">لا توجد تخليصات بعد</td></tr>'}</table>`;
  },
  async students(ym){
    const a = await archiveFor(ym);
    if (!a) { document.getElementById('fBody').innerHTML = '<p class="note">لا يوجد أرشيف لهذا الشهر</p>'; return; }
    const byT = {}; a.students.forEach(x => (byT[x.teacher] = byT[x.teacher] || []).push(x));
    document.getElementById('fBody').innerHTML = `<h3>${t('students')} - ${esc(ym)}</h3>` + Object.keys(byT).map(tc =>
      `<h4>${esc(tc)} (${byT[tc].length})</h4><table><tr><th class="n">#</th><th class="n">${t('name')}</th><th>${t('price')}</th></tr>
       ${byT[tc].map(x => `<tr><td>${x.idx}</td><td class="n">${esc(x.name)}</td><td>${num(x.price)}</td></tr>`).join('')}</table>`).join('');
  },
  async uploadArchive(){
    try {
      const f = document.getElementById('archFile').files[0]; if (!f) { msg('اختر ملف الأرشيف'); return; }
      const data = JSON.parse(await f.text());
      const m = data.month;
      await api('DELETE', '/rest/v1/archive_students?month=eq.' + m, undefined, 'return=minimal');
      await api('DELETE', '/rest/v1/archive_teachers?month=eq.' + m, undefined, 'return=minimal');
      await api('POST', '/rest/v1/archive_months?on_conflict=month', { month: m, income: data.income, expenses: data.expenses, profit: data.profit, source: data.source }, 'resolution=merge-duplicates,return=minimal');
      await api('POST', '/rest/v1/archive_teachers', data.teachers.map(x => ({ month: m, teacher: x.teacher, pay: x.pay, students: x.students })), 'return=minimal');
      const rows = data.students.map(x => ({ month: m, teacher: x.teacher, idx: x.idx, name: x.name, price: x.price }));
      for (let i = 0; i < rows.length; i += 200) await api('POST', '/rest/v1/archive_students', rows.slice(i, i+200), 'return=minimal');
      msg('تم رفع أرشيف ' + m); FN.show();
    } catch(e){ msg('Erreur / خطأ: ' + e.message); }
  },
  async profit(ym){
    const a = await archiveFor(ym);
    if (a) { const x = a.m; document.getElementById('fBody').innerHTML = `<h3>${t('profit')} - ${esc(ym)} (أرشيف)</h3><table><tr><th class="n">${t('action')}</th><th>${t('amount')}</th></tr><tr><td class="n">${t('collected')}</td><td>${num(x.income)}</td></tr><tr><td class="n">${t('expTotal')}</td><td>${num(x.expenses)}</td></tr><tr><td class="n"><b>${t('net')}</b></td><td><b>${num(x.profit)}</b></td></tr></table>`; return; }
    const d = await compute(ym);
    document.getElementById('fBody').innerHTML = `<h3>${t('profit')} - ${esc(ym)}</h3>
      <p class="note">${t('period')}: ${t('from')} ${d.p.start} ${t('to')} ${d.p.end}</p>
      <table><tr><th class="n">${t('action')}</th><th>${t('amount')}</th></tr>
      <tr><td class="n">${t('collected')}</td><td>${num(d.collected)}</td></tr>
      <tr><td class="n">${t('teacherPay')}</td><td>${num(d.teacherPay)}</td></tr>
      <tr><td class="n">${t('expTotal')}</td><td>${num(d.expTotal)}</td></tr>
      <tr><td class="n"><b>${t('net')}</b></td><td><b>${num(d.profit)}</b></td></tr></table>`;
  },
  async expenses(ym){
    const d = await compute(ym);
    document.getElementById('fBody').innerHTML = `<h3>${t('expenses')} - ${esc(ym)}</h3>
      <table><tr><th class="n">${t('date')}</th><th class="n">${t('category')}</th><th class="n">${t('desc')}</th><th>${t('amount')}</th><th></th></tr>
      ${d.exps.map(x => `<tr><td>${esc(x.exp_date)}</td><td class="n">${esc(x.category)}</td><td class="n">${esc(x.description)}</td>
        <td>${num(x.amount)}</td><td><button class="del" onclick="FIN.delExp(${x.id},'${esc(ym)}')">${t('del')}</button></td></tr>`).join('') || `<tr><td colspan="5" class="note">${t('noExp')}</td></tr>`}</table>
      <h4>${t('addExp')}</h4>
      <div class="row"><input type="date" id="eDate" value="${new Date().toISOString().slice(0,10)}">
        <input id="eCat" placeholder="${t('catPh')}"><input id="eDesc" placeholder="${t('descPh')}">
        <input type="number" id="eAmt" placeholder="${t('amtPh')}" style="width:110px">
        <button class="go" onclick="FIN.addExp('${esc(ym)}')">${t('add')}</button></div>`;
  },
  async teachers(ym){
    const a = await archiveFor(ym);
    if (a) { document.getElementById('fBody').innerHTML = `<h3>${t('teachers')} - ${esc(ym)} (أرشيف)</h3><table><tr><th class="n">${t('teacher')}</th><th>${t('teacherPay')}</th><th>${t('students')}</th></tr>${a.teachers.map(x => `<tr><td class="n">${esc(x.teacher)}</td><td>${num(x.pay)}</td><td>${x.students}</td></tr>`).join('')}</table>`; return; }
    const d = await compute(ym);
    const teachers = await api('GET', '/rest/v1/teachers?select=id&order=id');
    document.getElementById('fBody').innerHTML = `<h3>${t('teachers')} - ${esc(ym)}</h3>
      <p class="note">${t('period')}: ${t('from')} ${d.p.start} ${t('to')} ${d.p.end}</p>
      <table><tr><th class="n">${t('teacher')}</th><th>${t('due')}</th><th>${t('advances')}</th><th>${t('balance')}</th></tr>
      ${teachers.map(tc => { const due = d.perTeacher[tc.id] || 0;
        const adv = d.advs.filter(a => a.teacher_id === tc.id).reduce((a,x) => a + Number(x.amount), 0);
        return `<tr><td class="n">${esc(tc.id)}</td><td>${num(due)}</td><td>${num(adv)}</td><td><b>${num(due-adv)}</b></td></tr>`; }).join('')}</table>
      <h4>${t('advTitle')}</h4>
      <div class="row"><select id="aT">${teachers.map(tc=>`<option>${esc(tc.id)}</option>`).join('')}</select>
        <input type="number" id="aAmt" placeholder="${t('amount')}" style="width:110px"><input id="aNote" placeholder="${t('advNote')}">
        <button class="go" onclick="FIN.addAdv('${esc(ym)}')">${t('advBtn')}</button></div>`;
  },
  async addExp(ym){
    try {
      await api('POST', '/rest/v1/expenses', { exp_date: document.getElementById('eDate').value, category: document.getElementById('eCat').value.trim() || 'عام',
        description: document.getElementById('eDesc').value.trim(), amount: +document.getElementById('eAmt').value || 0 }, 'return=minimal');
      msg(LG === 'fr' ? 'Dépense ajoutée' : 'تمت إضافة المصروف'); FN.expenses(ym);
    } catch(e){ msg('Erreur: ' + e.message); }
  },
  async delExp(id, ym){
    if (!confirm(t('confirmDel'))) return;
    try { await api('DELETE', '/rest/v1/expenses?id=eq.' + id, undefined, 'return=minimal'); FN.expenses(ym); }
    catch(e){ msg('Erreur: ' + e.message); }
  },
  async addAdv(ym){
    try {
      await api('POST', '/rest/v1/advances', { teacher_id: document.getElementById('aT').value, adv_date: new Date().toISOString().slice(0,10),
        amount: +document.getElementById('aAmt').value || 0, note: document.getElementById('aNote').value.trim() }, 'return=minimal');
      msg(LG === 'fr' ? 'Avance enregistrée' : 'تم تسجيل التسبيق'); FN.teachers(ym);
    } catch(e){ msg('Erreur: ' + e.message); }
  }
};
window.FIN = FN;
window.openFinance = function(cfg){
  C = cfg;
  const opts = months().map(m => `<option>${m}</option>`).join('');
  document.getElementById('homeBox').insertAdjacentHTML('beforeend', `<div class="card"><h2>${t('title')}</h2>
    <div class="row"><select id="fM" onchange="FIN.show()">${opts}</select>
      <select id="fK" onchange="FIN.show()"><option value="profit">${t('profit')}</option><option value="expenses">${t('expenses')}</option><option value="teachers">${t('teachers')}</option><option value="students">${t('students')}</option><option value="settlements">التخليص الشهري</option></select></div>
    <div class="row"><input type="file" id="archFile" accept=".json"><button class="go" onclick="FIN.uploadArchive()">رفع أرشيف الشهر</button></div>
    <div id="fMsg" class="msg"></div><div id="fBody"></div></div>`);
  FN.show = () => FN[document.getElementById('fK').value](document.getElementById('fM').value);
  FN.show();
};
})();
