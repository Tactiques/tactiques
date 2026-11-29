(function () {
  let C = null;
  let TEACHERS = [];
  let STUDENTS = [];

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

  async function api(method, path, body) {
    const headers = {
      apikey: C.key,
      Authorization: 'Bearer ' + C.token,
      'Content-Type': 'application/json'
    };

    const response = await fetch(C.url + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    const text = await response.text();

    if (!response.ok) {
      throw new Error(text || ('HTTP ' + response.status));
    }

    return text ? JSON.parse(text) : null;
  }

  function msg(text, good = false) {
    const element = document.getElementById('aMsg');

    if (element) {
      element.textContent = text;
      element.className = 'msg ' + (good ? 'ok' : '');
    }
  }

  function roleLabel(role) {
    return ({
      teacher: 'أستاذ',
      student: 'تلميذ',
      manager: 'مسيّر',
      admin: 'مسؤول'
    })[role] || role;
  }

  const ADM = {

    roleChanged() {
      const role = document.getElementById('aRole')?.value;

      const teacherWrap = document.getElementById('aTeacherWrap');
      const studentWrap = document.getElementById('aStudentWrap');
      const managerWrap = document.getElementById('aManagerWrap');

      if (teacherWrap) {
        teacherWrap.style.display =
          role === 'teacher' ? '' : 'none';
      }

      if (studentWrap) {
        studentWrap.style.display =
          role === 'student' ? '' : 'none';
      }

      if (managerWrap) {
        managerWrap.style.display =
          role === 'manager' ? '' : 'none';
      }
    },

    async create() {
      const btn = document.getElementById('aCreateBtn');
      const role = document.getElementById('aRole')?.value;
      const pass = document.getElementById('aPass')?.value || '';

      if (!btn) return;

      let email = '';
      const body = {
        role: role,
        password: pass
      };

      // حساب الأستاذ
      if (role === 'teacher') {
        const teacherSelect =
          document.getElementById('aTeacherSel');

        body.teacher_id = teacherSelect?.value;

        const slug =
          (window.TEACHER_SLUG || {})[body.teacher_id];

        if (!body.teacher_id) {
          msg('اختر الأستاذ');
          return;
        }

        if (!slug) {
          msg('الأستاذ غير موجود في قائمة أسماء الدخول');
          return;
        }

        email = slug + '@tactiques.local';
      }

      // حساب التلميذ
      else if (role === 'student') {
        const studentSelect =
          document.getElementById('aStudentSel');

        body.student_id = Number(studentSelect?.value);

        if (!body.student_id) {
          msg('اختر التلميذ');
          return;
        }

        email = 's' + body.student_id + '@tactiques.local';
      }

      // حساب المسيّر
      else if (role === 'manager') {
        const managerInput =
          document.getElementById('aManagerUser');

        const username = managerInput
          ? managerInput.value.trim().toLowerCase()
          : '';

        if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
          msg('اسم المستخدم يجب أن يكون 3 إلى 32 حرفاً أو رقماً');
          return;
        }

        email = username + '@tactiques.local';
      }

      else {
        msg('نوع الحساب غير صحيح');
        return;
      }

      body.email = email;

      if (pass.length < 6) {
        msg('كلمة المرور يجب أن تتكون من 6 أحرف على الأقل');
        return;
      }

      btn.disabled = true;
      btn.textContent = 'جارٍ إنشاء الحساب...';
      msg('');

      try {
        // مهم: تعريف res هنا قبل استعمال res.ok
        const res = await fetch(
          C.url + '/functions/v1/create-account',
          {
            method: 'POST',
            headers: {
              apikey: C.key,
              Authorization: 'Bearer ' + C.token,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
          }
        );

        let j = {};

        try {
          j = await res.json();
        } catch (e) {
          j = {};
        }

        // معالجة الخطأ
        if (!res.ok) {
          throw new Error(
            (j.error || j.message || 'HTTP ' + res.status) +
            (j.details ? ' | Details: ' + j.details : '') +
            (j.detected_role
              ? ' | Role: ' + j.detected_role
              : '') +
            (j.email ? ' | Email: ' + j.email : '') +
            (j.auth_user_id
              ? ' | User ID: ' + j.auth_user_id
              : '')
          );
        }

        msg('تم إنشاء الحساب بنجاح', true);

        const passInput = document.getElementById('aPass');

        if (passInput) {
          passInput.value = '';
        }

        await ADM.list();

      } catch (e) {
        console.error('Create account error:', e);

        msg('تعذّر إنشاء الحساب: ' + e.message);

      } finally {
        btn.disabled = false;
        btn.textContent = 'إنشاء الحساب';
      }
    },

    async list() {
      const target = document.getElementById('aList');

      if (!target) return;

      target.innerHTML =
        '<p class="note">جارٍ تحميل الحسابات...</p>';

      try {
        const rows = await api(
          'GET',
          '/rest/v1/profiles?select=user_id,role,teacher_id,student_id&order=role'
        );

        const studentMap = new Map(
          STUDENTS.map(s => [String(s.id), s])
        );

        target.innerHTML = `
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
                ${rows.map(p => {
                  let label = 'حساب إداري';

                  if (p.teacher_id) {
                    label = String(p.teacher_id);
                  }

                  else if (p.student_id) {
                    const student =
                      studentMap.get(String(p.student_id));

                    label =
                      (student?.name || 'تلميذ') +
                      ' — ' +
                      p.student_id;
                  }

                  return `
                    <tr>
                      <td>${esc(roleLabel(p.role))}</td>

                      <td>${esc(label)}</td>

                      <td style="
                        font-size:11px;
                        direction:ltr;
                        word-break:break-all
                      ">
                        ${esc(p.user_id)}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <p class="note">
            عدد الحسابات: ${rows.length}
          </p>
        `;

      } catch (e) {
        console.error('Account list error:', e);

        target.innerHTML = `
          <p class="bad">
            فشل تحميل القائمة:
            ${esc(e.message)}
          </p>
        `;
      }
    }
  };

  // أسماء دخول الأساتذة
  window.TEACHER_SLUG = {
    "رشيد": "rachid",
    "حمزة": "hamza",
    "منصف": "mansef",
    "دهبي": "dahbi",
    "معاد": "moad",
    "أحمد": "ahmed",
    "المغربي": "maghribi",
    "سعيد": "said",
    "دوا": "dewa",
    "ساخي": "sakhi",
    "فؤاد": "fouad",
    "أمين": "amine",
    "خالد": "khaled",
    "شهبوب": "shahboub"
  };

  window.ADMACC = ADM;

  window.openAdminAccounts = async function (cfg) {
    C = cfg;

    try {
      TEACHERS = await api(
        'GET',
        '/rest/v1/teachers?select=id&order=id'
      );

      STUDENTS = await api(
        'GET',
        '/rest/v1/students?select=id,name,level&order=name&limit=2000'
      );

    } catch (e) {
      console.error(e);

      alert('تعذر تحميل البيانات: ' + e.message);
      return;
    }

    const card = document.getElementById('homeBox');

    if (!card) {
      console.error('homeBox not found');
      return;
    }

    if (document.getElementById('adminAccountsCard')) {
      return;
    }

    card.insertAdjacentHTML('beforeend', `
      <div class="card"
           id="adminAccountsCard"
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

          <select id="aTeacherSel"
                  style="width:100%">

            ${TEACHERS.map(t => `
              <option value="${esc(t.id)}">
                ${esc(t.id)}
              </option>
            `).join('')}

          </select>
        </div>

        <div id="aStudentWrap"
             style="display:none">

          <label>التلميذ</label>

          <select id="aStudentSel"
                  style="width:100%">

            ${STUDENTS.map(s => `
              <option value="${esc(s.id)}">
                ${esc(s.name)}
                ${s.level ? ' — ' + esc(s.level) : ''}
                (بصمة ${esc(s.id)})
              </option>
            `).join('')}

          </select>
        </div>

        <div id="aManagerWrap"
             style="display:none">

          <label>اسم دخول المسيّر</label>

          <input id="aManagerUser"
                 placeholder="مثال: saad123"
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

        <div id="aMsg"
             class="msg"
             role="status"></div>

        <h3>الحسابات الموجودة</h3>

        <button class="del"
                onclick="ADMACC.list()">

          تحديث القائمة

        </button>

        <div id="aList"></div>

      </div>
    `);

    ADM.roleChanged();

    await ADM.list();
  };

})();
