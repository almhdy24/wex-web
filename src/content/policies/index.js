/**
 * Policy pages: ONE content module (Phase 5 fills in the owner's facts).
 *
 * Rules:
 * - Only facts the system itself proves are written as text (what the code collects, what the account page offers).
 * - Every business fact that is not in the settings or the owner input is a { todoOwner } block. The page renders it
 *   as a visible "TODO-OWNER" note so it cannot reach production unnoticed; listOwnerTodos() feeds the Phase 5 check.
 * - Words flagged by scripts/check-claims.mjs (guarantee, inspection, return/replace wording) are not used as claims.
 *
 * Block shapes: string (paragraph) | { list: string[] } | { todoOwner: string } | { contact: true } | { priceLock: true }
 */

/** @typedef {string|{list: string[]}|{todoOwner: string}|{contact: true}|{priceLock: true}} PolicyBlock */
/** @typedef {{id: string, heading: string, blocks: PolicyBlock[]}} PolicySection */
/** @typedef {{slug: string, path: string, title: string, intro: string, sections: PolicySection[]}} Policy */

/** @type {Record<string, Policy>} */
export const POLICIES = {
  privacy: {
    slug: 'privacy',
    path: '/privacy',
    title: 'سياسة الخصوصية',
    intro: 'توضح هذه الصفحة البيانات التي يحفظها المتجر وكيف تتحكم بها.',
    sections: [
      {
        id: 'collected',
        heading: 'البيانات التي نحفظها',
        blocks: [
          'عند إنشاء الحساب: البريد الإلكتروني والاسم، ورقم الهاتف إن أضفته.',
          'عند الطلب: المنتجات والمبالغ ونوع الاستلام ورقم الهاتف والعنوان إن اخترت التوصيل وملاحظات الطلب.',
          'عند رفع إشعار التحويل: صورة الإشعار واسم المرسل ورقم العملية إن أدخلتهما.',
          'عند تفعيل الإشعارات على الجهاز: مفتاح الإشعار الخاص بالجهاز.',
          { todoOwner: 'أكمل: هل تُستخدم أدوات تحليل أو تتبع على الموقع؟ لا نكتب شيئًا هنا قبل تأكيد ذلك.' },
        ],
      },
      {
        id: 'control',
        heading: 'تحكمك في بياناتك',
        blocks: [
          { list: [
            'تعديل الاسم ورقم الهاتف من صفحة حسابي.',
            'تنزيل نسخة من بياناتك بصيغة JSON من حسابي، الأمان.',
            'طلب حذف الحساب من حسابي، أو من صفحة حذف الحساب إن لم تكن مسجلًا للدخول.',
          ] },
          'بعد طلب الحذف تُمنح مهلة يمكنك خلالها إلغاء الطلب بتسجيل الدخول. بعد انتهاء المهلة تُحذف بياناتك الشخصية.',
          { todoOwner: 'أكمل: عدد أيام مهلة الحذف المحددة (الإعداد الحالي في النظام 14 يومًا) ومدة الاحتفاظ بسجلات الطلبات بعد إخفاء هويتها (الإعداد الحالي 365 يومًا، قيمة مؤقتة).' },
        ],
      },
      {
        id: 'sharing',
        heading: 'مشاركة البيانات',
        blocks: [
          { todoOwner: 'أكمل: الجهات التي تُشارَك معها البيانات (استضافة، بريد، إشعارات) وبلد التخزين.' },
        ],
      },
      {
        id: 'contact',
        heading: 'التواصل بشأن الخصوصية',
        blocks: [{ contact: true }],
      },
    ],
  },

  terms: {
    slug: 'terms',
    path: '/terms',
    title: 'شروط الاستخدام',
    intro: 'شروط استخدام المتجر وإتمام الطلبات.',
    sections: [
      {
        id: 'orders',
        heading: 'الطلبات والدفع',
        blocks: [
          'الدفع بالتحويل البنكي. بعد تأكيد الطلب تظهر حسابات التحويل في صفحة الطلب، ثم ترفع صورة إشعار التحويل.',
          { priceLock: true },
          'عند انتهاء مهلة تثبيت السعر دون إشعار تحويل يصبح الطلب منتهي الصلاحية، ويمكنك إعادة الطلب بالسعر الحالي.',
          'يراجع المحل إشعار التحويل، وتظهر حالة الطلب في طلباتي.',
        ],
      },
      {
        id: 'prices',
        heading: 'الأسعار',
        blocks: [
          'تُعرض الأسعار بالعملة المحلية (ج.س) وتتغير حسب سعر الصرف المحدد في المتجر. السعر الذي يظهر عند تأكيد الطلب هو السعر المثبّت.',
        ],
      },
      {
        id: 'accounts',
        heading: 'الحساب',
        blocks: [
          'تسجيل الدخول برمز يصل إلى البريد الإلكتروني أو بحساب Google. أنت مسؤول عن سرية الرمز.',
          { todoOwner: 'أكمل: شروط إيقاف الحسابات، وحدود المسؤولية، والقانون المعمول به.' },
        ],
      },
    ],
  },

  returns: {
    slug: 'returns',
    path: '/returns',
    title: 'المرتجعات والدعم بعد البيع',
    intro: 'ما يخص الأجهزة بعد استلامها.',
    sections: [
      {
        id: 'policy',
        heading: 'السياسة',
        blocks: [
          { todoOwner: 'أكمل: هل توجد مرتجعات؟ المدة، الحالات، من يتحمل التكلفة، وطريقة رد المبلغ. لا تُكتب أي مدة أو التزام قبل قرار المالك.' },
        ],
      },
      {
        id: 'after-sales',
        heading: 'الدعم بعد البيع',
        blocks: [
          { todoOwner: 'أكمل: مدة الدعم بعد البيع إن وجدت وما تشمله (الحقل في المنتج باسم warranty_days، والصياغة النهائية قرار المالك).' },
          { contact: true },
        ],
      },
    ],
  },

  delivery: {
    slug: 'delivery',
    path: '/delivery',
    title: 'الاستلام والتوصيل',
    intro: 'خياران عند إتمام الطلب: الاستلام من المحل أو التوصيل.',
    sections: [
      {
        id: 'pickup',
        heading: 'الاستلام من المحل',
        blocks: [
          'يُجهَّز الطلب بعد تأكيد التحويل، وتصلك حالة جاهز للاستلام في طلباتي والإشعارات.',
          { contact: true },
        ],
      },
      {
        id: 'delivery',
        heading: 'التوصيل',
        blocks: [
          'تظهر مناطق التوصيل ورسومها في الخطوة الثانية من تأكيد الطلب، وتُضاف الرسوم إلى الإجمالي قبل التأكيد.',
          { todoOwner: 'أكمل: مدة التوصيل لكل منطقة، وشركة التوصيل أو المندوب، وسياسة الاستلام عند تعذر الوصول.' },
        ],
      },
    ],
  },

  contact: {
    slug: 'contact',
    path: '/contact',
    title: 'اتصل بالمحل',
    intro: 'طرق التواصل مع المحل.',
    sections: [
      {
        id: 'channels',
        heading: 'التواصل',
        blocks: [
          { contact: true },
          { todoOwner: 'أكمل: ساعات الرد على الرسائل إن اختلفت عن ساعات المحل.' },
        ],
      },
    ],
  },
};

export const POLICY_LIST = Object.values(POLICIES);

/** Links shown in the account page and the footer, in one order. */
export const POLICY_LINKS = [
  { to: '/privacy', label: 'الخصوصية' },
  { to: '/terms', label: 'الشروط' },
  { to: '/returns', label: 'المرتجعات' },
  { to: '/delivery', label: 'الاستلام والتوصيل' },
  { to: '/faq', label: 'الأسئلة الشائعة' },
  { to: '/contact', label: 'اتصل بالمحل' },
  { to: '/delete-account', label: 'حذف الحساب' },
];

/** Every unresolved owner fact, for the Phase 5 release gate. */
export function listOwnerTodos() {
  const out = [];
  POLICY_LIST.forEach((p) => p.sections.forEach((s) => s.blocks.forEach((b) => {
    if (b && typeof b === 'object' && 'todoOwner' in b) out.push({ slug: p.slug, section: s.id, text: b.todoOwner });
  })));
  return out;
}
