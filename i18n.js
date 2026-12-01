(function(){
const D = {
  'تسجيل الدخول':'Connexion','دخول':'Entrer','خروج':'Déconnexion','تغيير كلمة المرور':'Changer le mot de passe',
  'العربية':'العربية','الحساب يفتحه المسؤول. إذا لم يكن لديك حساب فاطلب من الإدارة.':'Le compte est ouvert par l’administrateur. Sans compte, demandez à l’administration.',
  'دورك:':'Votre rôle :','مرحباً:':'Bonjour :','المسؤول':'Administrateur','المسيّر':'Gestionnaire','الأستاذ':'Professeur','التلميذ':'Élève',
  'ربط التلاميذ':'Inscriptions','ربط التلاميذ بالمواد':'Inscriptions aux matières','هيكل المؤسسة':'Structure de l’établissement',
  'الحسابات':'Comptes','استيراد البيانات':'Importer les données','المالية':'Finances','الرسائل والفروض':'Messages et devoirs',
  'سجل العمليات':'Journal des opérations','إضافة':'Ajouter','حذف':'Supprimer','تغيير':'Modifier','حفظ':'Enregistrer',
  'إلغاء':'Annuler','تأكيد':'Confirmer','بحث':'Rechercher','ابحث':'Rechercher','إرسال':'Envoyer','فتح':'Ouvrir','فتح الملف':'Ouvrir le fichier',
  'تسجيل':'Enregistrer','تأكيد الدفع':'Confirmer le paiement','تأكيد الدفع لكل المواد':'Confirmer le paiement pour toutes les matières',
  'إلغاء دفعة':'Annuler un paiement','تسجيل دفعة':'Enregistrer un paiement','اسم الدخول':'Identifiant','الاسم':'Nom',
  'الدور':'Rôle','كلمة المرور':'Mot de passe','إنشاء الحساب':'Créer le compte','المستوى':'Niveau','القسم':'Classe',
  'الشعبة':'Filière','المسار':'Parcours','الفوج':'Groupe','المادة':'Matière','المواد':'Matières','السعر':'Prix',
  'المتبقي':'Reste à payer','المتبقي لهذا الشهر':'Reste à payer ce mois','الحالة':'Statut','الحالة لهذا الشهر':'Statut ce mois',
  'مؤدّى':'Payé','غير مؤدّى':'Non payé','جزئي':'Partiel','مفعّلة':'Active','الشهر':'Mois','الفترة':'Période',
  'من':'du','إلى':'au','التاريخ':'Date','الوقت':'Heure','الوصف':'Description','المبلغ':'Montant','الفئة':'Catégorie',
  'ملاحظة':'Note','عنوان':'Titre','عنوان الفرض':'Titre du devoir','عنوان الملف':'Titre du fichier','فرض':'Devoir','تصحيح':'Correction',
  'إجابة التلميذ':'Réponse de l’élève','إجابتي':'Ma réponse','اكتب رسالة':'Écrire un message','اختر ملفاً':'Choisir un fichier',
  'الأرباح':'Bénéfices','المصاريف':'Dépenses','حسابات الأساتذة':'Comptes des professeurs','المحصّل':'Encaissé',
  'اجرة الأساتذة':'Rémunération des professeurs','الربح الصافي':'Bénéfice net','التسبيقات':'Avances','الرصيد':'Solde',
  'المستحق':'Dû','إضافة مصروف':'Ajouter une dépense','تسبيق لأستاذ':'Avance à un professeur','تسجيل التسبيق':'Enregistrer l’avance',
  'حالة الخلاص':'Statut des paiements','الدروس والملفات':'Cours et fichiers','غيابي':'Mes absences','المحادثات':'Conversations',
  'مراسلة الأستاذ أو المسيّر':'Écrire au professeur ou au gestionnaire','حسابي':'Mon compte','حسابي الشهري':'Mon compte du mois',
  'تلاميذي':'Mes élèves','ملاحظات الأساتذة':'Notes des professeurs','ملاحظاتي على التلاميذ':'Mes notes sur les élèves',
  'الجدول الزمني':'Emploi du temps','الأستاذ':'Professeur','كل الحسابات':'Tous les comptes','حضور':'Présence','غياب':'Absence',
  'الكل':'Tous','عدد الحسابات':'Nombre de comptes','تم':'OK','خطأ:':'Erreur :','خطأ':'Erreur','نجاح':'Succès',
  'المسؤول':'Administrateur','الإدارة':'administration','لا توجد نتائج':'Aucun résultat','لا توجد':'Aucun',
  'تمت إضافة المادة':'Matière ajoutée','تم حفظ':'Enregistré','تم إلغاء':'Annulé','اسم الدخول بالإنجليزية':'Identifiant en lettres latines',
  'اختر الشعبة':'Choisir la filière','تم إنشاء الحساب':'Compte créé','اسم المستخدم':'Identifiant','كلمة مرور مؤقتة':'Mot de passe provisoire',
  'أدخل البريد وكلمة المرور':'Saisir l’e-mail et le mot de passe','البريد أو كلمة المرور غير صحيحة':'E-mail ou mot de passe incorrect',
  'البريد الإلكتروني':'E-mail','اسم الأستاذ أو اسم المسيّر أو رقم البصمة أو البريد':'Nom du professeur, du gestionnaire, n° d’empreinte ou e-mail',
  'كلمة جديدة':'Nouveau mot de passe','الأستاذ (اسمه كما في القائمة)':'Professeur (nom de la liste)','رقم التلميذ (اختياري)':'N° élève (facultatif)',
  'رفع':'Téléverser','رفع فرض أو تصحيح':'Téléverser un devoir ou une correction','عرض التلاميذ':'Afficher les élèves',
  'تفعيل':'Activer','إضافة مادة':'Ajouter une matière','إضافة فوج':'Ajouter un groupe','إضافة مسار':'Ajouter un parcours','إضافة مستوى':'Ajouter un niveau',
  'مستوى جديد':'Nouveau niveau','اسم الفوج':'Nom du groupe','اسم المسار':'Nom du parcours','اسم المادة':'Nom de la matière',
  'إلغاء المادة':'Annuler la matière','إلغاء الفوج':'Annuler le groupe','إلغاء الاستثناء':'Annuler l’exception',
  'السعر لهذا الشهر فقط':'Prix pour ce mois seulement','تم تسجيل الدفعة':'Paiement enregistré','تم تأكيد دفع':'Paiement confirmé pour',
  'لا توجد مواد لهذا المستوى بعد':'Aucune matière pour ce niveau','اختر تلميذاً':'Choisir un élève',
  'لا توجد دفعات في هذه الفترة':'Aucun paiement sur cette période','لا توجد عمليات في هذا اليوم':'Aucune opération ce jour',
  'الدفعات':'Paiements','الاشتراكات':'Inscriptions','التلاميذ':'Élèves','الأساتذة':'Professeurs','الأقسام':'Classes',
  'المسؤول الأول':'Administrateur principal','ابحث عن التلميذ بالاسم':'Rechercher un élève par nom',
  'ابحث بالاسم أو اسم الدخول':'Rechercher par nom ou identifiant',
  'اختر المسار':'Choisir le parcours','اختر الفوج':'Choisir le groupe','بلا فوج':'Sans groupe','بلا أفواج':'Sans groupe',
  'ملاحظات':'Notes','ملاحظات الأساتذة على التلاميذ':'Notes des professeurs sur les élèves','ملاحظات الأساتذة':'Notes des professeurs',
  'ملاحظة الأستاذ':'Note du professeur','ملاحظاتي':'Mes notes','ملاحظات على التلاميذ':'Notes sur les élèves',
  'الملاحظات':'Notes','الملاحظة':'Note','ملاحظاتي على التلاميذ':'Mes notes sur les élèves','تم حفظ الملاحظة':'Note enregistrée',
  'لوحة الأستاذ':'Espace professeur','المحادثات مع التلاميذ':'Conversations avec les élèves','حسابي المالي':'Mon compte financier',
  'الفترة المنتهية في يوم 26 من:':'Période se terminant le 26 :','المدفوع':'Payé','نسبتي':'Ma part','نصيبي':'Mon montant',
  'لا توجد أقسام مرتبطة بحسابك.':'Aucune classe liée à votre compte.','لا توجد دفعات في هذه الفترة':'Aucun paiement sur cette période',
  'المواد عندي':'Mes matières','درس جديد':'Nouveau cours','عنوان الدرس':'Titre du cours','نص الدرس':'Contenu du cours',
  'التمارين':'Exercices','رابط فيديو (YouTube أو Drive)':'Lien vidéo (YouTube ou Drive)','ملف PDF أو فيديو من جهازك:':'Fichier PDF ou vidéo de votre appareil :',
  'حفظ الدرس':'Enregistrer le cours','دروسي':'Mes cours','ملف':'Fichier','مرفوع':'Téléversé','رابط':'Lien',
  'لا توجد ملفات بعد':'Aucun fichier pour l’instant','تم حفظ الدرس':'Cours enregistré','تم تغيير كلمة مرور':'Mot de passe modifié',
  'حاضر':'Présent','غائب':'Absent','تحميل الملف':'Télécharger le fichier','لا توجد دروس بعد.':'Aucun cours pour l’instant.',
  'لا توجد مواد مفعّلة':'Aucune matière active','الدروس':'Cours','تاريخ':'Date','تلاميذي (':'Mes élèves (','المادة':'Matière',
  'اسم':'Nom','المستوى':'Niveau','اختر':'Choisir','ابحث عن اسم التلميذ':'Rechercher un élève par nom','ابحث':'Rechercher',
  'السعر الشهري':'Prix mensuel','تم تفعيل المادة':'Matière activée','تم إلغاء المادة وإبطال دفعات الفترة الحالية':'Matière annulée et paiements de la période annulés',
  'اكتب رسالة (اختياري)':'Écrire un message (facultatif)','عنوان الفرض أو التصحيح':'Titre du devoir ou de la correction',
  'عنوان الإجابة (اختياري)':'Titre de la réponse (facultatif)','اكتب رسالة أو اختر ملفاً':'Écrire un message ou choisir un fichier',
  'إرسال إجابة':'Envoyer la réponse','فتح الملف':'Ouvrir le fichier','إرسال ملف':'Envoyer un fichier',
  'إرسال للتلميذ':'Envoyer à l’élève','لا توجد ملفات بعد':'Aucun fichier pour l’instant','الفروض والتصحيحات':'Devoirs et corrections',
  'فروضي وتصحيحاتي':'Mes devoirs et corrections','إرسال إجابة للأستاذ':'Envoyer la réponse au professeur','الآن':'Maintenant',
  'المواد في هذا المسار':'Matières de ce parcours','الأفواج (اختيارية)':'Groupes (facultatifs)','المواد':'Matières'
};
const KEYS = Object.keys(D).sort((a,b) => b.length - a.length);
function tr(s){
  if (!s) return s;
  const trimmed = s.trim();
  if (!trimmed) return s;
  if (D[trimmed]) return s.replace(trimmed, D[trimmed]);
  let out = s;
  KEYS.forEach(k => { if (out.includes(k)) out = out.split(k).join(D[k]); });
  return out;
}
function translateAll(root){
  if (localStorage.getItem('tqLang') !== 'fr') return;
  const walker = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, null);
  const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(n => {
    if (n.parentNode && ['SCRIPT','STYLE','TEXTAREA'].includes(n.parentNode.tagName)) return;
    const nv = tr(n.nodeValue); if (nv !== n.nodeValue) n.nodeValue = nv;
  });
  (root || document).querySelectorAll ? (root || document).querySelectorAll('input[placeholder],button,option,th,td,h2,h3,h4,label').forEach(el => {
    if (el.placeholder) el.placeholder = tr(el.placeholder);
    if (el.tagName === 'BUTTON' || el.tagName === 'OPTION') { const v = tr(el.textContent); if (v !== el.textContent) el.textContent = v; }
  }) : null;
}
window.translateAll = translateAll;
const obs = new MutationObserver(() => translateAll(document.body));
obs.observe(document.body, { childList: true, subtree: true });
translateAll(document.body);
})();
