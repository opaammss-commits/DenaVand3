/**
 * DENAVAND — Original Product Catalog (Demo Prototype Data)
 * All prices are in Iranian Toman.
 * Uses the 6 verified generated studio images + bespoke architectural SVG art presets
 * so every single product card in the Masonry Explore grid renders crisply with zero broken images.
 */

export const MATERIALS = [
  { id: 'walnut', label: 'چوب گردوی طبیعی' },
  { id: 'oak', label: 'چوب بلوط' },
  { id: 'plywood', label: 'پلای‌وود برش‌لیزری' },
  { id: 'mdf', label: 'MDF روکش چوب' },
  { id: 'acrylic', label: 'اکریلیک مات و دودی' },
  { id: 'mixed', label: 'ترکیب چوب، اکریلیک و برنج' }
];

export const INITIAL_PRODUCTS = [
  {
    id: 'dnv-101',
    code: 'DNV-WA-101',
    slug: 'damavand-ridge-wall-sculpture',
    title: 'دیوارکوب چندلایه خط‌الرأس دماوند',
    category: 'wall-art',
    material: 'mixed',
    materialLabel: 'چوب گردوی طبیعی و اکریلیک مات',
    productType: 'دیوارکوب معماری',
    price: 4850000,
    oldPrice: 5400000,
    stock: 6,
    available: true,
    featured: true,
    isNew: true,
    bestSeller: true,
    customizable: true,
    masonryRatio: 'ratio-land',
    image: '/src/assets/images/hero_denavand_wall_art_1798132419759.jpg',
    gallery: [
      { type: 'image', src: '/src/assets/images/hero_denavand_wall_art_1798132419759.jpg', alt: 'دیوارکوب چندلایه دماوند روی دیوار گچی ذغالی' },
      { type: 'image', src: '/src/assets/images/craftsmanship_laser_workshop_1798132422363.jpg', alt: 'فرآیند برش دقیق لایه‌های گردو در کارگاه دِناوند' },
      { type: 'art', preset: 'mountain-blueprint', alt: 'طرح هندسی لایه‌ها و مقیاس اثر' }
    ],
    dimensions: '۱۲۰ × ۷۵ × ۴.۵ سانتی‌متر',
    weight: '۴.۸ کیلوگرم',
    colors: [
      { name: 'گردویی و مشکی مات', hex: '#5a3d2b' },
      { name: 'بلوطی و ذغالی', hex: '#9b7b56' },
      { name: 'دودی و برنجی', hex: '#3a342e' }
    ],
    sizes: ['متوسط (۹۰×۵۵)', 'بزرگ (۱۲۰×۷۵)', 'گالری (۱۵۰×۹۵)'],
    collections: ['pick', 'new', 'popular'],
    description: 'دیوارکوب شاخص دِناوند که با ترکیب ستون‌های قاشقی تخت‌جمشید و خط‌الرأس دماوند، بازی نور و سایه را به دیوار فضاهای معاصر می‌آورد. هر لایه با دستگاه لیزر صنعتی برش خورده و با دست پرداخت و روغن‌کاری می‌شود.',
    shippingNote: 'ارسال با بسته‌بندی ایمن چوبی در سراسر ایران طی ۳ تا ۵ روز کاری.'
  },
  {
    id: 'dnv-102',
    code: 'DNV-PL-102',
    slug: 'persepolis-lattice-plaque',
    title: 'پلاک دیواری گره‌چینی تخت‌جمشید',
    category: 'plaques',
    material: 'mixed',
    materialLabel: 'چوب گردو و صفحه برنج آنتیک',
    productType: 'پلاک هنری',
    price: 3250000,
    oldPrice: null,
    stock: 9,
    available: true,
    featured: true,
    isNew: true,
    bestSeller: true,
    customizable: false,
    masonryRatio: 'ratio-tall',
    image: '/src/assets/images/product_wall_art_persepolis_1798132419761.jpg',
    gallery: [
      { type: 'image', src: '/src/assets/images/product_wall_art_persepolis_1798132419761.jpg', alt: 'پلاک دیواری گره‌چینی گردو و برنج' },
      { type: 'art', preset: 'persepolis-grid', alt: 'جزئیات هندسی گره ایرانی' }
    ],
    dimensions: '۴۰ × ۷۰ × ۲.۴ سانتی‌متر',
    weight: '۲.۱ کیلوگرم',
    colors: [
      { name: 'گردوی تیره و برنجی', hex: '#4f3524' },
      { name: 'گردوی روشن و شامپاینی', hex: '#7c593e' }
    ],
    sizes: ['۳۰×۵۵ سانتی‌متر', '۴۰×۷۰ سانتی‌متر'],
    collections: ['pick', 'popular'],
    description: 'الهام‌گرفته از هندسه متقارن معماری ایرانی، ساخته شده از شبکه برش‌لیزری چوب گردوی طبیعی روی زمینه برنج قلم‌خورده با قاب فارسی‌بر دست‌ساز.',
    shippingNote: 'آماده ارسال با یراق نصب مخفی بر روی دیوار.'
  },
  {
    id: 'dnv-103',
    code: 'DNV-CH-103',
    slug: 'aramesh-walnut-candle-set',
    title: 'ست دوعددی جاشمعی گردو و اکریلیک دودی',
    category: 'candle-holders',
    material: 'mixed',
    materialLabel: 'گردوی تراش‌خورده و اکریلیک دودی حکاکی‌شده',
    productType: 'ست جاشمعی',
    price: 1680000,
    oldPrice: 1950000,
    stock: 14,
    available: true,
    featured: true,
    isNew: false,
    bestSeller: true,
    customizable: true,
    masonryRatio: 'ratio-square',
    image: '/src/assets/images/product_candle_holder_set_1798132420420.jpg',
    gallery: [
      { type: 'image', src: '/src/assets/images/product_candle_holder_set_1798132420420.jpg', alt: 'ست جاشمعی گردو و اکریلیک دودی روشن' },
      { type: 'art', preset: 'candle-elevation', alt: 'نمای هندسی ارتفاع دو جاشمعی' }
    ],
    dimensions: 'بلند: ۱۹×۸ سانتی‌متر · کوتاه: ۱۰×۸ سانتی‌متر',
    weight: '۷۶۰ گرم',
    colors: [
      { name: 'گردو و دودی خاکستری', hex: '#594132' },
      { name: 'بلوط و کهربایی', hex: '#9c7852' }
    ],
    sizes: ['ست دوعددی', 'تک عددی بلند', 'تک عددی کوتاه'],
    collections: ['pick', 'gifts', 'popular'],
    description: 'دو استوانه با نسبت‌های متوازن که نور شمع را از میان نقوش ظریف هندسی حکاکی‌شده بر روی اکریلیک دودی عبور می‌دهند.',
    shippingNote: 'بسته‌بندی هدیه با فوم محافظ اختصاصی.'
  },
  {
    id: 'dnv-104',
    code: 'DNV-KH-104',
    slug: 'alborz-key-organizer-shelf',
    title: 'جاکلیدی دیواری طاقچه‌دار خط البرز',
    category: 'key-holders',
    material: 'oak',
    materialLabel: 'چوب بلوط، اکریلیک مشکی مات و پین برنجی',
    productType: 'نظم‌دهنده ورودی',
    price: 1490000,
    oldPrice: null,
    stock: 11,
    available: true,
    featured: true,
    isNew: true,
    bestSeller: true,
    customizable: true,
    masonryRatio: 'ratio-land',
    image: '/src/assets/images/product_key_holder_arch_1798132420560.jpg',
    gallery: [
      { type: 'image', src: '/src/assets/images/product_key_holder_arch_1798132420560.jpg', alt: 'جاکلیدی دیواری بلوط و اکریلیک با پین برنجی' },
      { type: 'art', preset: 'mountain-blueprint', alt: 'الگوی حکاکی خط کوهستان' }
    ],
    dimensions: '۳۸ × ۱۰ × ۹ سانتی‌متر',
    weight: '۹۵۰ گرم',
    colors: [
      { name: 'بلوط و مشکی مات', hex: '#9e7f5a' },
      { name: 'گردو و ذغالی', hex: '#4d3627' }
    ],
    sizes: ['۵ پین (۳۸ سانتی‌متر)', '۷ پین (۵۰ سانتی‌متر)'],
    collections: ['new', 'gifts', 'custom'],
    description: 'طاقچه کاربردی ورودی با پنج پین تراش‌خورده برنجی و حکاکی خط‌الرأس کوهستان روی لبه اکریلیک مات؛ مناسب نگهداری کلید، کارت و اشیای روزمره.',
    shippingNote: 'همراه پیچ، رولپلاک و شابلون نصب دقیق.'
  },
  {
    id: 'dnv-105',
    code: 'DNV-IH-105',
    slug: 'kashan-brass-inlay-incense',
    title: 'عودسوز عمودی گردو با خاتم برنجی',
    category: 'incense-holders',
    material: 'walnut',
    materialLabel: 'چوب گردو، اینلی برنجی و پایه اکریلیک دودی',
    productType: 'عودسوز معماری',
    price: 890000,
    oldPrice: 1050000,
    stock: 18,
    available: true,
    featured: true,
    isNew: false,
    bestSeller: true,
    customizable: true,
    masonryRatio: 'ratio-portrait',
    image: '/src/assets/images/product_incense_holder_walnut_1798132422851.jpg',
    gallery: [
      { type: 'image', src: '/src/assets/images/product_incense_holder_walnut_1798132422851.jpg', alt: 'عودسوز عمودی گردو با شیار برنجی' }
    ],
    dimensions: '۲۶ × ۷ × ۷ سانتی‌متر',
    weight: '۴۲۰ گرم',
    colors: [
      { name: 'گردویی تیره', hex: '#4a3222' },
      { name: 'گردویی طبیعی', hex: '#6f4e37' }
    ],
    sizes: ['تک سایز استاندارد'],
    collections: ['pick', 'gifts', 'popular'],
    description: 'طراحی ایستاده و مجسمه‌گون با شیار مرکزی برنجی که خاکستر عود را دقیقاً درون سینی اکریلیک دودی جمع‌آوری می‌کند.',
    shippingNote: 'مناسب عودهای چوبی استاندارد.'
  },
  {
    id: 'dnv-106',
    code: 'DNV-HD-106',
    slug: 'apadan-layered-column-relief',
    title: 'نقش‌برجسته هندسی ستون آپادانا',
    category: 'home-decor',
    material: 'plywood',
    materialLabel: 'پلای‌وود چندلایه گردویی برش‌لیزری',
    productType: 'تندیس و آبجکت',
    price: 2150000,
    oldPrice: null,
    stock: 5,
    available: true,
    featured: false,
    isNew: true,
    bestSeller: false,
    customizable: false,
    masonryRatio: 'ratio-tall',
    image: '',
    artPreset: 'column-study',
    gallery: [
      { type: 'art', preset: 'column-study', alt: 'نقش‌برجسته هندسی ستون آپادانا' },
      { type: 'image', src: '/src/assets/images/craftsmanship_laser_workshop_1798132422363.jpg', alt: 'لایه‌های برش‌خورده چوبی روی میز کار' }
    ],
    dimensions: '۳۴ × ۱۲ × ۱۲ سانتی‌متر',
    weight: '۱.۳ کیلوگرم',
    colors: [
      { name: 'گردویی طبیعی', hex: '#5f432e' },
      { name: 'مشکی کربنی', hex: '#222428' }
    ],
    sizes: ['کوچک (۲۶ سانتی‌متر)', 'استاندارد (۳۴ سانتی‌متر)'],
    collections: ['new', 'pick'],
    description: 'تفسیر مینیمال از سرستون‌های ایرانی در قالب لایه‌های پلای‌وود برش‌خورده با لیزر؛ ساخته شده برای قفسه کتاب و میز کنسول.',
    shippingNote: 'تولید محدود در سری‌های شماره‌گذاری‌شده.'
  },
  {
    id: 'dnv-107',
    code: 'DNV-PG-107',
    slug: 'custom-heritage-name-plaque',
    title: 'پلاک رومیزی شخصی‌سازی‌شده اسم و تاریخ',
    category: 'personalized',
    material: 'walnut',
    materialLabel: 'چوب گردو و اکریلیک مات',
    productType: 'هدیه سفارشی',
    price: 1180000,
    oldPrice: null,
    stock: 20,
    available: true,
    featured: false,
    isNew: false,
    bestSeller: true,
    customizable: true,
    masonryRatio: 'ratio-square',
    image: '',
    artPreset: 'monogram-plaque',
    gallery: [
      { type: 'art', preset: 'monogram-plaque', alt: 'پلاک شخصی‌سازی‌شده با حکاکی لیزری' }
    ],
    dimensions: '۲۲ × ۸ × ۳ سانتی‌متر',
    weight: '۳۸۰ گرم',
    colors: [
      { name: 'گردو و برنجی', hex: '#5a3d2b' },
      { name: 'اکریلیک مشکی و طلایی', hex: '#212226' }
    ],
    sizes: ['استاندارد (۲۲×۸)', 'مدیریتی (۲۸×۱۰)'],
    collections: ['custom', 'gifts'],
    description: 'پلاک اختصاصی با قابلیت حکاکی نام، عنوان یا تاریخ ماندگار شما به خط فارسی یا لاتین با فونت‌های تایید شده دِناوند.',
    shippingNote: 'زمان آماده‌سازی سفارش‌های شخصی‌سازی‌شده ۴ تا ۶ روز کاری.'
  },
  {
    id: 'dnv-108',
    code: 'DNV-DA-108',
    slug: 'girih-coaster-set-six',
    title: 'ست شش‌عددی زیرلیوانی گره‌چینی',
    category: 'desk-accessories',
    material: 'plywood',
    materialLabel: 'پلای‌وود با روکش گردو و پایه نمدی',
    productType: 'زیرلیوانی',
    price: 680000,
    oldPrice: 790000,
    stock: 25,
    available: true,
    featured: false,
    isNew: false,
    bestSeller: true,
    customizable: true,
    masonryRatio: 'ratio-land',
    image: '',
    artPreset: 'grid-coasters',
    gallery: [
      { type: 'art', preset: 'grid-coasters', alt: 'ست زیرلیوانی هندسی گره‌چینی' }
    ],
    dimensions: '۹.۵ × ۹.۵ سانتی‌متر (با پایه نگهدارنده)',
    weight: '۳۱۰ گرم',
    colors: [
      { name: 'گردویی', hex: '#634530' },
      { name: 'ترکیبی بلوط و گردو', hex: '#94724f' }
    ],
    sizes: ['ست ۴ عددی', 'ست ۶ عددی'],
    collections: ['gifts', 'popular'],
    description: 'شش زیرلیوانی مقاوم در برابر رطوبت و حرارت، برش‌خورده با الگوهای هندسی شش‌ضلعی ایرانی به همراه هولدر رومیزی جمع‌وجور.',
    shippingNote: 'مناسب هدیه سازمانی و خانگی.'
  },
  {
    id: 'dnv-109',
    code: 'DNV-WA-109',
    slug: 'shamsa-acoustic-wall-panel',
    title: 'تابلوی چندتکه شمسه معاصر',
    category: 'wall-art',
    material: 'mdf',
    materialLabel: 'MDF روکش بلوط با رنگ مات ضدخش',
    productType: 'تابلوی دیواری',
    price: 3950000,
    oldPrice: null,
    stock: 4,
    available: true,
    featured: false,
    isNew: true,
    bestSeller: false,
    customizable: false,
    masonryRatio: 'ratio-square',
    image: '',
    artPreset: 'shamsa-circle',
    gallery: [
      { type: 'art', preset: 'shamsa-circle', alt: 'تابلوی دایره‌ای شمسه معاصر' }
    ],
    dimensions: 'قطر ۸۰ سانتی‌متر · ضخامت ۱.۸ سانتی‌متر',
    weight: '۳.۶ کیلوگرم',
    colors: [
      { name: 'بلوط دودی', hex: '#6c5a49' },
      { name: 'ذغالی مات', hex: '#26282e' }
    ],
    sizes: ['قطر ۶۰ سانتی‌متر', 'قطر ۸۰ سانتی‌متر', 'قطر ۱۰۰ سانتی‌متر'],
    collections: ['new', 'pick'],
    description: 'بازآفرینی مدرن شمسه ایرانی با خطوط تمیز و بدون شلوغی اضافه، مناسب نشیمن‌های مینیمال و دفاتر معماری.',
    shippingNote: 'ارسال با جعبه محافظ ضربه‌گیر.'
  },
  {
    id: 'dnv-110',
    code: 'DNV-DA-110',
    slug: 'monolith-desk-organizer',
    title: 'نظم‌دهنده رومیزی ماژولار مونولیت',
    category: 'desk-accessories',
    material: 'mixed',
    materialLabel: 'چوب گردو و تیغه‌های اکریلیک مات',
    productType: 'نظم‌دهنده میز',
    price: 1520000,
    oldPrice: null,
    stock: 0,
    available: false,
    featured: false,
    isNew: false,
    bestSeller: false,
    customizable: false,
    masonryRatio: 'ratio-land',
    image: '',
    artPreset: 'desk-tray',
    gallery: [
      { type: 'art', preset: 'desk-tray', alt: 'نظم‌دهنده میز کار چوب گردو' }
    ],
    dimensions: '۳۰ × ۱۴ × ۴ سانتی‌متر',
    weight: '۷۸۰ گرم',
    colors: [
      { name: 'گردو و مشکی', hex: '#4a3527' }
    ],
    sizes: ['استاندارد'],
    collections: ['pick'],
    description: 'سینی رومیزی با تقسیم‌بندی دقیق برای خودکار، ساعت، کارت ویزیت و موبایل؛ در حال شارژ مجدد در کارگاه.',
    shippingNote: 'امکان ثبت درخواست اطلاع‌رسانی موجودی.'
  },
  {
    id: 'dnv-111',
    code: 'DNV-HD-111',
    slug: 'cyrus-acrylic-light-frame',
    title: 'قاب نوری اکریلیک طرح استوانه و هندسه',
    category: 'home-decor',
    material: 'acrylic',
    materialLabel: 'اکریلیک شفاف حکاکی‌شده و پایه چوب گردو',
    productType: 'چراغ دکوراتیو',
    price: 1920000,
    oldPrice: 2200000,
    stock: 7,
    available: true,
    featured: false,
    isNew: true,
    bestSeller: false,
    customizable: true,
    masonryRatio: 'ratio-portrait',
    image: '',
    artPreset: 'light-arch',
    gallery: [
      { type: 'art', preset: 'light-arch', alt: 'قاب نوری اکریلیک روی پایه چوبی' }
    ],
    dimensions: '۲۸ × ۲۰ × ۶ سانتی‌متر',
    weight: '۶۸۰ گرم',
    colors: [
      { name: 'نور آفتابی ۳۰۰۰K', hex: '#d4a65a' },
      { name: 'نور خنثی ۴۰۰۰K', hex: '#d9d4c7' }
    ],
    sizes: ['متوسط (۲۸×۲۰)', 'بزرگ (۳۶×۲۵)'],
    collections: ['new', 'gifts', 'custom'],
    description: 'صفحه اکریلیک با حکاکی میکرونی که نور مخفی پایه گردویی را تنها در خطوط طرح هندسی منتشر می‌کند.',
    shippingNote: 'دارای کلید لمسی تنظیم شدت نور و آداپتور کم‌مصرف.'
  },
  {
    id: 'dnv-112',
    code: 'DNV-PG-112',
    slug: 'atelier-gift-box-walnut',
    title: 'جعبه هدیه چوبی با قفل برنجی و حکاکی',
    category: 'personalized',
    material: 'walnut',
    materialLabel: 'چوب گردو و مخمل خاکستری داخلی',
    productType: 'جعبه هدیه',
    price: 1790000,
    oldPrice: null,
    stock: 10,
    available: true,
    featured: false,
    isNew: false,
    bestSeller: false,
    customizable: true,
    masonryRatio: 'ratio-square',
    image: '/src/assets/images/craftsmanship_laser_workshop_1798132422363.jpg',
    gallery: [
      { type: 'image', src: '/src/assets/images/craftsmanship_laser_workshop_1798132422363.jpg', alt: 'جزئیات ساخت جعبه‌های چوبی دِناوند' },
      { type: 'art', preset: 'monogram-plaque', alt: 'طرح درب حکاکی‌شده' }
    ],
    dimensions: '۲۵ × ۱۸ × ۸ سانتی‌متر',
    weight: '۱.۱ کیلوگرم',
    colors: [
      { name: 'گردوی طبیعی', hex: '#5b3f2c' },
      { name: 'بلوط مات', hex: '#967652' }
    ],
    sizes: ['کوچک (۲۰×۱۴)', 'متوسط (۲۵×۱۸)', 'بزرگ (۳۲×۲۴)'],
    collections: ['gifts', 'custom'],
    description: 'جعبه نگهداری و هدیه با اتصالات کام‌وزبانه دقیق، لولای مخفی و امکان حکاکی پیام شخصی روی درب.',
    shippingNote: 'ارسال با کاور پارچه‌ای محافظ.'
  },
  {
    id: 'dnv-113',
    code: 'DNV-WA-113',
    slug: 'persepolis-stair-triptych',
    title: 'سه‌لتی معاصر پله‌های تخت‌جمشید',
    category: 'wall-art',
    material: 'walnut',
    materialLabel: 'چوب گردو و MDF روکش‌دار ذغالی',
    productType: 'تابلوی سه‌لتی',
    price: 5400000,
    oldPrice: 6100000,
    stock: 3,
    available: true,
    featured: true,
    isNew: true,
    bestSeller: false,
    customizable: false,
    masonryRatio: 'ratio-tall',
    image: '/src/assets/images/product_wall_art_persepolis_1798132419761.jpg',
    gallery: [
      { type: 'image', src: '/src/assets/images/product_wall_art_persepolis_1798132419761.jpg', alt: 'نمای نزدیک نقش و بافت چوب و برنج' },
      { type: 'image', src: '/src/assets/images/hero_denavand_wall_art_1798132419759.jpg', alt: 'هماهنگی با فضاهای داخلی مدرن' }
    ],
    dimensions: 'مجموع سه‌لت: ۱۵۰ × ۸۵ سانتی‌متر',
    weight: '۶.۲ کیلوگرم',
    colors: [
      { name: 'گردو و ذغالی', hex: '#463327' },
      { name: 'بلوط و کرم سنگی', hex: '#a89275' }
    ],
    sizes: ['سه‌لتی ۱۲۰×۷۰', 'سه‌لتی ۱۵۰×۸۵'],
    collections: ['pick', 'new'],
    description: 'سه قاب هم‌راستا با ریتم پلکانی معماری پارسه؛ ساخته شده برای دیوارهای اصلی پذیرایی، لابی و دفاتر کار.',
    shippingNote: 'نصب آسان با فاصله‌گذار چوبی استاندارد.'
  },
  {
    id: 'dnv-114',
    code: 'DNV-PL-114',
    slug: 'house-number-acrylic-walnut',
    title: 'پلاک شماره ساختمان گردو و اکریلیک',
    category: 'plaques',
    material: 'acrylic',
    materialLabel: 'اکریلیک ضداشعه UV و چوب ترمووود',
    productType: 'پلاک ورودی',
    price: 960000,
    oldPrice: null,
    stock: 16,
    available: true,
    featured: false,
    isNew: false,
    bestSeller: false,
    customizable: true,
    masonryRatio: 'ratio-land',
    image: '/src/assets/images/product_key_holder_arch_1798132420560.jpg',
    gallery: [
      { type: 'image', src: '/src/assets/images/product_key_holder_arch_1798132420560.jpg', alt: 'پلاک معماری مدرن با جزئیات فلزی' }
    ],
    dimensions: '۲۴ × ۱۴ × ۱.۸ سانتی‌متر',
    weight: '۵۲۰ گرم',
    colors: [
      { name: 'مشکی مات و برنجی', hex: '#232427' },
      { name: 'ترمووود و مشکی', hex: '#63432f' }
    ],
    sizes: ['استاندارد (۲۴×۱۴)', 'بزرگ (۳۰×۱۸)'],
    collections: ['custom'],
    description: 'پلاک مدرن ورودی مقاوم در برابر رطوبت و آفتاب، با اعداد برجسته لیزری و قابلیت ثبت شماره و نام خیابان.',
    shippingNote: 'ارسال با اسپیسرهای استیل ضدزنگ.'
  }
];
