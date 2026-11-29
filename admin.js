
(function(){
let C = null, TEACHERS = [], STUDENTS = [];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[c]));

async function api(method, path, body){
  const h = {
    apikey: C.key,
    Authorization: 'Bearer ' + C.token,
    'Content-Type': 'application/json'
  };

  const r = await fetch(C.url + path, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const t = await r.text();

  if(!res.ok){
  throw new Error(
    (j.error || j.message || 'HTTP '+res.status) +
    (j.details ? ' | Details: '+j.details : '') +
    (j.detected_role ? ' | Role: '+j.detected_role : '') +
    (j.email ? ' | Email: '+j.email : '') +
    (j.auth_user_id ? ' | User ID: '+j.auth_user_id : '')
  );
}

  return t ? JSON.parse(t) : null;
}

function msg(t, good=false){
  const m = document.getElementById('aMsg');

  if(m){
    m.textContent=t;
    m.className='msg ' + (good?'ok':'');
  }
}

function roleLabel(role){
  return ({
    teacher:'أستاذ',
    student:'تلميذ',
    manager:'مسيّر',
    admin:'مسؤول'
  })[role] || role;
}

const ADM = {

  roleChanged(){
    const r = document.getElementById('aRole')?.value;

    document.getElementById('aTeacherWrap').style.display =
      r === 'teacher' ? '' : 'none';

    document.getElementById('aStudentWrap').style.display =
      r === 'student' ? '' : 'none';

    document.getElementById('aManagerWrap').style.display =
      r === 'manager' ? '' : 'none';
  },

  async create(){

    const btn = document.getElementById('aCreateBtn');
    const r = document.getElementById('aRole').value;
    const pass = document.getElementById('aPass').value;

    let email = '';

    const body = {
      role:r,
      password:pass
    };

    if(r === 'teacher'){

      body.teacher_id =
        document.getElementById('aTeacherSel').value;

      const slug =
        (window.TEACHER_SLUG||{})[body.teacher_id];

      if(!slug){
        msg('الأستاذ غير موجود في قائمة أسماء الدخول');
        return;
      }

      email = slug + '@tactiques.local';

    } else if(r === 'student'){

      body.student_id = Number(
        document.getElementById('aStudentSel').value
      );

      if(!body.student_id){
        msg('اختر التلميذ');
        return;
      }

      email = 's' + body.student_id + '@tactiques.local';

    } else if(r === 'manager'){

      const uname =
        document.getElementById('aManagerUser')
          .value.trim().toLowerCase();

      if(!/^[a-z0-9._-]{3,32}$/.test(uname)){
        msg('اسم المستخدم يجب أن يكون 3 إلى 32 حرفاً أو رقماً');
        return;
      }

      email = uname + '@tactiques.local';
    }

    body.email = email;

    if(pass.length < 6){
      msg('كلمة المرور يجب أن تتكون من 6 أحرف على الأقل');
      return;
    }

    btn.disabled=true;
    btn.textContent='جارٍ إنشاء الحساب...';
    msg('');

    try{

      const res = await fetch(
        C.url + '/functions/v1/create-account',
        {
          method:'POST',
          headers:{
            apikey:C.key,
            Authorization:'Bearer '+C.token,
            'Content-Type':'application/json'
          },
          body:JSON.stringify(body)
        }
      );

      let j={};

      try{
        j=await res.json();
      }catch(_){}

      if(!res.ok){

        // عرض تفاصيل التشخيص القادمة من Edge Function
        let errorMessage =
          j.error || j.message || ('HTTP '+res.status);

        if(j.details){
          errorMessage += ' | التفاصيل: ' + j.details;
        }

        if(j.detected_role){
          errorMessage += ' | الدور المكتشف: ' + j.detected_role;
        }

        if(j.email){
          errorMessage += ' | البريد: ' + j.email;
        }

        if(j.auth_user_id){
          errorMessage += ' | User ID: ' + j.auth_user_id;
        }

        throw new Error(errorMessage);
      }

      msg('تم إنشاء الحساب بنجاح',true);

      document.getElementById('aPass').value='';

      await ADM.list();

    }catch(e){

      msg('تعذّر إنشاء الحساب: '+e.message);

      console.error('Create account error:',e);

    }finally{

      btn.disabled=false;
      btn.textContent='إنشاء الحساب';
    }
  },

  async list(){

    const target=document.getElementById('aList');

    if(!target)return;

    target.innerHTML=
      '<p class="note">جارٍ تحميل الحسابات...</p>';

    try{

      const rows=await api(
        'GET',
        '/rest/v1/profiles?select=user_id,role,teacher_id,student_id&order=role'
      );

      const smap=new Map(
        STUDENTS.map(s=>[String(s.id),s])
      );

      target.innerHTML=`
      <div style="overflow:auto">
        <table>
          <thead>
            <tr>
              <th>الدور</th>
              <th>الاسم / المعرف</th>
              <th>معرف الحساب</th>
            </tr>
          </thead>
          <tbody>
          ${rows.map(p=>{

            let label =
              p.teacher_id
              ? String(p.teacher_id)
              : p.student_id
              ? ((smap.get(String(p.student_id))?.name || 'تلميذ')
                  +' — '+p.student_id)
              : 'حساب إداري';

            return `
              <tr>
                <td>${esc(roleLabel(p.role))}</td>
                <td>${esc(label)}</td>
                <td style="font-size:11px;direction:ltr">
                  ${esc(p.user_id)}
                </td>
              </tr>`;
          }).join('')}
          </tbody>
        </table>
      </div>
      <p class="note">عدد الحسابات: ${rows.length}</p>`;

    }catch(e){

      target.innerHTML=
        '<p class="bad">فشل تحميل القائمة: '+esc(e.message)+'</p>';
    }
  }
};

window.TEACHER_SLUG = {
  "رشيد":"rachid",
  "حمزة":"hamza",
  "منصف":"mansef",
  "دهبي":"dahbi",
  "معاد":"moad",
  "أحمد":"ahmed",
  "المغربي":"maghribi",
  "سعيد":"said",
  "دوا":"dewa",
  "ساخي":"sakhi",
  "فؤاد":"fouad",
  "أمين":"amine",
  "خالد":"khaled",
  "شهبوب":"shahboub"
};

window.openAdminAccounts=async function(cfg){

  C=cfg;

  try{

    TEACHERS=await api(
      'GET',
      '/rest/v1/teachers?select=id&order=id'
    );

    STUDENTS=await api(
      'GET',
      '/rest/v1/students?select=id,name,level&order=name&limit=2000'
    );

  }catch(e){

    console.error(e);

    alert('تعذر تحميل البيانات: '+e.message);

    return;
  }

  const card=document.getElementById('homeBox');

  if(document.getElementById('adminAccountsCard'))return;

  card.insertAdjacentHTML('beforeend',`
    <div class="card" id="adminAccountsCard"
         style="margin-top:16px">

      <h2>إدارة الحسابات</h2>

      <p class="note">
        إنشاء حسابات الأساتذة والتلاميذ والمسيّرين
        من داخل التطبيق.
      </p>

      <label>نوع الحساب</label>

      <select id="aRole"
        onchange="ADMACC.roleChanged()"
        style="width:100%">

        <option value="teacher">أستاذ</option>
        <option value="student">تلميذ</option>
        <option value="manager">مسيّر</option>
      </select>

      <div id="aTeacherWrap">
        <label>الأستاذ</label>

        <select id="aTeacherSel" style="width:100%">
          ${TEACHERS.map(t=>`
            <option value="${esc(t.id)}">
              ${esc(t.id)}
            </option>
          `).join('')}
        </select>
      </div>

      <div id="aStudentWrap" style="display:none">
        <label>التلميذ</label>

        <select id="aStudentSel" style="width:100%">
          ${STUDENTS.map(s=>`
            <option value="${esc(s.id)}">
              ${esc(s.name)}
              ${s.level?' — '+esc(s.level):''}
              (بصمة ${esc(s.id)})
            </option>
          `).join('')}
        </select>
      </div>

      <div id="aManagerWrap" style="display:none">
        <label>اسم دخول المسيّر</label>

        <input id="aManagerUser"
          placeholder="مثال: omar"
          autocomplete="off"
          style="width:100%">
      </div>

      <label>كلمة المرور</label>

      <input id="aPass"
        type="password"
        placeholder="6 أحرف على الأقل"
        autocomplete="new-password"
        style="width:100%">

      <button class="go"
        id="aCreateBtn"
        onclick="ADMACC.create()"
        style="width:100%">
        إنشاء الحساب
      </button>

      <div id="aMsg" class="msg" role="status"></div>

      <h3>الحسابات الموجودة</h3>

      <button class="del" onclick="ADMACC.list()">
        تحديث القائمة
      </button>

      <div id="aList"></div>
    </div>
  `);

  window.ADMACC=ADM;

  ADM.roleChanged();

  await ADM.list();
};

})();
