/**
 * DENAVAND — Clearly-Labeled Demo Admin & Reference Data
 * NOTE: Strictly prototype frontend data. Replace with PHP/MySQL REST API endpoints later.
 */

export const IRAN_PROVINCES = {
  'تهران': ['تهران', 'کرج', 'شهریار', 'پردیس', 'لواسان', 'دماوند'],
  'اصفهان': ['اصفهان', 'کاشان', 'نجف‌آباد', 'شاهین‌شهر'],
  'فارس': ['شیراز', 'مرودشت', 'جهرم', 'کازرون'],
  'خراسان رضوی': ['مشهد', 'نیشابور', 'سبزوار'],
  'آذربایجان شرقی': ['تبریز', 'مراغه', 'مرند'],
  'مازندران': ['ساری', 'بابل', 'آمل', 'نوشهر', 'رامسر'],
  'گیلان': ['رشت', 'بندر انزلی', 'لاهیجان'],
  'یزد': ['یزد', 'اردکان', 'میبد']
};

export const DEMO_ORDERS = [
  {
    id: 'DNV-2041',
    customer: 'سارا رادمهر',
    phone: '۰۹۱۲۳۴۵۶۷۸۹',
    city: 'تهران',
    date: '۱۴۰۵/۰۹/۲۸',
    itemsCount: 2,
    total: 6530000,
    status: 'در حال آماده‌سازی',
    statusKey: 'warning',
    items: [
      { title: 'دیوارکوب چندلایه خط‌الرأس دماوند', qty: 1, price: 4850000 },
      { title: 'ست دوعددی جاشمعی گردو و اکریلیک دودی', qty: 1, price: 1680000 }
    ]
  },
  {
    id: 'DNV-2040',
    customer: 'امیرحسین کاویانی',
    phone: '۰۹۱۳۲۲۱۴۵۱۰',
    city: 'اصفهان',
    date: '۱۴۰۵/۰۹/۲۷',
    itemsCount: 1,
    total: 3250000,
    status: 'ارسال شده',
    statusKey: 'info',
    items: [{ title: 'پلاک دیواری گره‌چینی تخت‌جمشید', qty: 1, price: 3250000 }]
  },
  {
    id: 'DNV-2039',
    customer: 'مهسا شریعتی',
    phone: '۰۹۱۷۵۵۰۹۲۳۱',
    city: 'شیراز',
    date: '۱۴۰۵/۰۹/۲۵',
    itemsCount: 3,
    total: 3060000,
    status: 'تحویل شده',
    statusKey: 'success',
    items: [
      { title: 'جاکلیدی دیواری طاقچه‌دار خط البرز', qty: 1, price: 1490000 },
      { title: 'عودسوز عمودی گردو با خاتم برنجی', qty: 1, price: 890000 },
      { title: 'ست شش‌عددی زیرلیوانی گره‌چینی', qty: 1, price: 680000 }
    ]
  },
  {
    id: 'DNV-2038',
    customer: 'رضا فرهادی',
    phone: '۰۹۱۲۸۸۷۳۴۲۰',
    city: 'تبریز',
    date: '۱۴۰۵/۰۹/۲۳',
    itemsCount: 1,
    total: 5400000,
    status: 'تحویل شده',
    statusKey: 'success',
    items: [{ title: 'سه‌لتی معاصر پله‌های تخت‌جمشید', qty: 1, price: 5400000 }]
  }
];

export const DEMO_CUSTOMERS = [
  { id: 'c-1', name: 'سارا رادمهر', email: 'sara.demo@example.ir', city: 'تهران', orders: 4, spent: 14250000, joined: '۱۴۰۵/۰۲/۱۴' },
  { id: 'c-2', name: 'امیرحسین کاویانی', email: 'amir.demo@example.ir', city: 'اصفهان', orders: 2, spent: 5400000, joined: '۱۴۰۵/۰۵/۰۳' },
  { id: 'c-3', name: 'مهسا شریعتی', email: 'mahsa.demo@example.ir', city: 'شیراز', orders: 3, spent: 7890000, joined: '۱۴۰۵/۰۴/۱۹' },
  { id: 'c-4', name: 'رضا فرهادی', email: 'reza.demo@example.ir', city: 'تبریز', orders: 1, spent: 5400000, joined: '۱۴۰۵/۰۹/۲۳' }
];

export const DEMO_COUPONS = [
  { code: 'DENAVAND10', type: 'percent', value: 10, minOrder: 1000000, active: true, note: 'تخفیف خوش‌آمدگویی (نمونه)' },
  { code: 'YALDA250', type: 'fixed', value: 250000, minOrder: 2000000, active: true, note: 'کد فصلی (نمونه)' }
];

export const DEMO_SALES_MONTHLY = [
  { month: 'تیر', value: 42 },
  { month: 'مرداد', value: 58 },
  { month: 'شهریور', value: 51 },
  { month: 'مهر', value: 74 },
  { month: 'آبان', value: 69 },
  { month: 'آذر', value: 88 }
];

export const DEFAULT_HOMEPAGE_CONFIG = {
  hero: {
    kicker: '',
    title: 'اصالت در اوج ظرافت',
    subtitle: 'طراحی و ساخت آثار دکوراتیو، پلاک‌های دیواری و اکسسوری‌های کاربردی از چوب گردوی طبیعی، اکریلیک مات و برش دقیق لیزری با الهام از معماری ایران.',
    ctaText: 'مشاهده فروشگاه',
    ctaHref: '/pages/shop.html',
    secondaryText: 'سفارش شخصی‌سازی',
    secondaryHref: '/pages/shop.html?custom=1',
    image: '/src/assets/images/hero_denavand_wall_art_1798132419759.jpg',
    caption: ''
  },
  promoBanner: {
    enabled: false,
    text: 'با کد DENAVAND10 در اولین سفارش نمونه ۱۰ درصد تخفیف محاسبه می‌شود.'
  },
  sections: [
    { id: 'masonry', title: 'کاوش در آثار دِناوند', visible: true },
    { id: 'trust', title: 'تعهدات خدمات دِناوند', visible: true }
  ]
};

export const DEFAULT_SITE_SETTINGS = {
  brandName: 'DENAVAND',
  persianName: 'دِناوند',
  slogan: 'اصالت در اوج ظرافت',
  contactEmail: 'hello@denavand.example',
  contactPhone: '۰۲۱-۰۰۰۰۰۰۰۰',
  address: 'تهران، کارگاه و استودیو طراحی دِناوند (نشانی نمونه)',
  instagram: 'denavand.studio',
  shippingCost: 145000,
  freeShippingThreshold: 3500000,
  currencyLabel: 'تومان'
};

export const DEFAULT_CUSTOMIZE_BTN_CONFIG = {
  color1: '#c6a46c',
  color2: '#f0d59c',
  color3: '#9e6b43',
  bgColor: '#17191f',
  textColor: '#faf6ee',
  speed: 3.4,
  glowIntensity: 0.72
};

export const CUSTOMIZE_BTN_PRESETS = [
  {
    name: 'طلایی دِناوند',
    color1: '#c6a46c',
    color2: '#f0d59c',
    color3: '#9e6b43',
    bgColor: '#17191f',
    textColor: '#faf6ee'
  },
  {
    name: 'مسی و کهربایی',
    color1: '#d97745',
    color2: '#f3b778',
    color3: '#8f4426',
    bgColor: '#1c1512',
    textColor: '#fff5ec'
  },
  {
    name: 'زمردی و طلایی',
    color1: '#3fa380',
    color2: '#d6b877',
    color3: '#216954',
    bgColor: '#111a17',
    textColor: '#f3faf6'
  },
  {
    name: 'آبی لاجوردی',
    color1: '#4f86c6',
    color2: '#9cc4ee',
    color3: '#2f5289',
    bgColor: '#121720',
    textColor: '#f2f7fd'
  },
  {
    name: 'رزگلد گرم',
    color1: '#d48d84',
    color2: '#f4c7be',
    color3: '#9e5d56',
    bgColor: '#1c1516',
    textColor: '#fdf4f2'
  }
];

export const DEFAULT_TRUST_MODAL_CONFIG = {
  triggerText: 'خرید مطمئن از دِناوند',
  modalTitle: 'خرید مطمئن از دِناوند',
  modalSubtitle: 'اطلاعات اعتبار، مجوزها و ضمانت‌های خرید از کارگاه و فروشگاه رسمی دِناوند.',
  items: [
    {
      id: 'trust-enamad',
      icon: 'shield',
      title: 'نماد اعتماد الکترونیکی (اینماد)',
      description: 'برای اطمینان از اعتبار و مجوز فعالیت فروشگاه دِناوند، می‌توانید استعلام رسمی نماد الکترونیکی را در سایت اینماد مشاهده کنید.',
      linkLabel: 'مشاهده در سایت اینماد',
      linkUrl: '',
      badgeImageUrl: '',
      enabled: true
    },
    {
      id: 'trust-instagram',
      icon: 'instagram',
      title: 'صفحه اینستاگرام دِناوند',
      description: 'نمونه‌کارها، پشت‌صحنه ساخت آثار در کارگاه و نظرات مشتریان واقعی را در صفحه رسمی اینستاگرام ما ببینید.',
      linkLabel: 'مشاهده صفحه اینستاگرام',
      linkUrl: 'https://instagram.com/denavand.studio',
      badgeImageUrl: '',
      enabled: true
    },
    {
      id: 'trust-packaging',
      icon: 'box',
      title: 'بسته‌بندی ایمن و ضمانت سلامت',
      description: 'تمامی آثار با فوم محافظ اختصاصی و کارتن مقاوم ارسال می‌شوند و در صورت آسیب‌دیدگی در مسیر، بدون هزینه مجدداً ارسال خواهند شد.',
      linkLabel: '',
      linkUrl: '',
      badgeImageUrl: '',
      enabled: true
    },
    {
      id: 'trust-workshop',
      icon: 'check',
      title: 'ساخت مستقیم در کارگاه دِناوند',
      description: 'تمامی محصولات بدون واسطه، با متریال درجه‌یک و کنترل کیفیت دقیق پیش از بسته‌بندی و ارسال ساخته می‌شوند.',
      linkLabel: '',
      linkUrl: '',
      badgeImageUrl: '',
      enabled: true
    },
    {
      id: 'trust-support',
      icon: 'phone',
      title: 'پشتیبانی و مشاوره پیش از خرید',
      description: 'اگر درباره ابعاد، رنگ چوب، نحوه نصب یا شخصی‌سازی سوالی دارید، تیم دِناوند پیش و پس از سفارش همراه شماست.',
      linkLabel: 'تماس با کارگاه',
      linkUrl: '/pages/contact.html',
      badgeImageUrl: '',
      enabled: true
    },
    {
      id: 'trust-payment',
      icon: 'lock',
      title: 'پرداخت امن و پیگیری سفارش',
      description: 'پرداخت از طریق درگاه بانکی امن انجام می‌شود و کد رهگیری مرسوله پس از تحویل به پست برای شما ارسال می‌گردد.',
      linkLabel: '',
      linkUrl: '',
      badgeImageUrl: '',
      enabled: true
    }
  ]
};

export const DEFAULT_DISCOUNT_SETTINGS = {
  allowStacking: false,
  maxStackedDiscounts: 2,
  stackMode: 'sequential', // 'sequential' | 'additive'
  preventAlreadyDiscounted: true
};

export const INITIAL_DISCOUNT_CAMPAIGNS = [
  {
    id: 'cmp-welcome-10',
    title: 'تخفیف خوش‌آمدگویی دِناوند',
    description: 'کد ۱۰ درصدی نمونه برای سفارش‌های بالای ۱ میلیون تومان.',
    application: 'coupon', // 'coupon' | 'automatic'
    type: 'percent', // 'percent' | 'fixed'
    value: 10,
    maxDiscountAmount: 600000,
    scope: 'store', // 'store' | 'products' | 'categories'
    active: true,
    stackable: false,
    priority: 10,
    minOrderAmount: 1000000,
    minQuantity: 1,
    startDate: '',
    startTime: '00:00',
    endDate: '',
    endTime: '23:59',
    maxTotalUsage: 0, // 0 = unlimited
    maxUsagePerCustomer: 0,
    firstPurchaseOnly: false,
    eligibleProducts: [],
    excludedProducts: [],
    eligibleCategories: [],
    eligibleCustomers: [],
    usedCount: 0,
    totalDiscountGranted: 0,
    revenueGenerated: 0,
    ordersCount: 0,
    coupons: [
      {
        code: 'DENAVAND10',
        active: true,
        maxUsage: 0,
        usedCount: 0,
        createdAt: '2026-01-01T00:00:00.000Z'
      }
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'cmp-yalda-250',
    title: 'تخفیف فصلی یلدا',
    description: 'کسر مبلغ ثابت ۲۵۰ هزار تومان برای سفارش‌های بالای ۲ میلیون تومان.',
    application: 'coupon',
    type: 'fixed',
    value: 250000,
    maxDiscountAmount: 0,
    scope: 'store',
    active: true,
    stackable: true,
    priority: 20,
    minOrderAmount: 2000000,
    minQuantity: 1,
    startDate: '',
    startTime: '00:00',
    endDate: '',
    endTime: '23:59',
    maxTotalUsage: 50,
    maxUsagePerCustomer: 2,
    firstPurchaseOnly: false,
    eligibleProducts: [],
    excludedProducts: [],
    eligibleCategories: [],
    eligibleCustomers: [],
    usedCount: 0,
    totalDiscountGranted: 0,
    revenueGenerated: 0,
    ordersCount: 0,
    coupons: [
      {
        code: 'YALDA250',
        active: true,
        maxUsage: 50,
        usedCount: 0,
        createdAt: '2026-01-01T00:00:00.000Z'
      }
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'cmp-wallart-spring',
    title: 'کمپین زمان‌بندی‌شده دیوارکوب‌ها',
    description: 'نمونه تخفیف خودکار بدون نیاز به کد برای دسته‌بندی دیوارکوب‌ها (قابل ویرایش و فعال‌سازی).',
    application: 'automatic',
    type: 'percent',
    value: 12,
    maxDiscountAmount: 800000,
    scope: 'categories',
    active: true,
    stackable: false,
    priority: 5,
    minOrderAmount: 0,
    minQuantity: 1,
    startDate: '2027-03-21',
    startTime: '00:00',
    endDate: '2027-04-02',
    endTime: '23:59',
    maxTotalUsage: 100,
    maxUsagePerCustomer: 0,
    firstPurchaseOnly: false,
    eligibleProducts: [],
    excludedProducts: [],
    eligibleCategories: ['wall-art'],
    eligibleCustomers: [],
    usedCount: 0,
    totalDiscountGranted: 0,
    revenueGenerated: 0,
    ordersCount: 0,
    coupons: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
];
