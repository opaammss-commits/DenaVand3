/**
 * DENAVAND — Navigation, Collections, Trust Commitments & Footer Data
 */

export const MAIN_NAV = [
  { id: 'home', label: 'صفحه اصلی', href: '/index.html' },
  { id: 'shop', label: 'فروشگاه', href: '/pages/shop.html' },
  { id: 'new', label: 'جدیدترین‌ها', href: '/pages/shop.html?collection=new' },
  { id: 'custom', label: 'سفارشی‌سازی', href: '/pages/shop.html?custom=1' },
  { id: 'about', label: 'درباره دِناوند', href: '/pages/about.html' },
  { id: 'blog', label: 'مجله', href: '/pages/blog.html' }
];

export const CURATED_COLLECTIONS = [
  { id: 'pick', code: '01', title: 'انتخاب دِناوند', desc: 'آثار برگزیده استودیو با ترکیب متوازن چوب و هندسه.' },
  { id: 'new', code: '02', title: 'تازه‌های دِناوند', desc: 'جدیدترین طراحی‌های خط تولید محدود فصل جاری.' },
  { id: 'popular', code: '03', title: 'آثار محبوب', desc: 'پرمخاطب‌ترین آثار دکوراتیو و کاربردی در خانه‌های ایرانی.' },
  { id: 'gifts', code: '04', title: 'هدیه‌های خاص', desc: 'مجموعه‌های آماده هدیه با بسته‌بندی اختصاصی.' },
  { id: 'custom', code: '05', title: 'شخصی‌سازی‌شده', desc: 'امکان حکاکی نام، تاریخ یا طراحی اختصاصی شما.' }
];

export const TRUST_ITEMS = [
  {
    title: 'تولید مستقیم در کارگاه دِناوند',
    desc: 'تمامی آثار بدون واسطه، مستقیماً در استودیو طراحی و تولید دِناوند ساخته و کنترل کیفیت می‌شوند.'
  },
  {
    title: 'بسته‌بندی ایمن و مقاوم',
    desc: 'استفاده از فوم محافظ اختصاصی و کارتن چندلایه برای جلوگیری از آسیب در ارسال به سراسر ایران.'
  },
  {
    title: 'مشاوره قبل از سفارش سفارشی',
    desc: 'امکان بررسی ابعاد، رنگ چوب و پیش‌نمایش طرح حکاکی پیش از آغاز برش و اجرا.'
  },
  {
    title: 'شفافیت متریال و ابعاد',
    desc: 'مشخصات دقیق نوع چوب، اکریلیک، ضخامت و روش نگهداری برای هر محصول درج شده است.'
  }
];

export const FOOTER_COLUMNS = [
  {
    title: 'کاوش در دِناوند',
    links: [
      { label: 'فروشگاه کامل', href: '/pages/shop.html' },
      { label: 'آثار پرفروش', href: '/pages/shop.html?collection=popular' },
      { label: 'محصولات سفارشی', href: '/pages/shop.html?custom=1' },
      { label: 'مجله دِناوند', href: '/pages/blog.html' }
    ]
  },
  {
    title: 'خدمات مشتریان',
    links: [
      { label: 'حساب کاربری', href: '/pages/account.html' },
      { label: 'سبد خرید', href: '/pages/cart.html' },
      { label: 'علاقه‌مندی‌ها', href: '/pages/wishlist.html' },
      { label: 'تماس با ما', href: '/pages/contact.html' }
    ]
  }
];
