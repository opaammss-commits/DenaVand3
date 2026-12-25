/**
 * DENAVAND — Product Categories
 * Structured for future PHP/MySQL `categories` table.
 */

export const INITIAL_CATEGORIES = [
  {
    id: 'wall-art',
    slug: 'wall-art',
    name: 'تابلو و دیوارکوب',
    description: 'آثار دیواری چندلایه با الهام از معماری هخامنشی و خطوط کوهستان، برش دقیق لیزری روی چوب گردو و اکریلیک مات.',
    image: '/src/assets/images/hero_denavand_wall_art_1798132419759.jpg',
    layoutClass: 'cat-tile--wide',
    parentId: null,
    order: 1,
    filterAttributes: ['dimensions', 'material', 'style']
  },
  {
    id: 'plaques',
    slug: 'plaques',
    name: 'پلاک‌های چوبی',
    description: 'پلاک‌های هنری با حکاکی لیزری، ترکیب برنج آنتیک و چوب طبیعی برای فضاهای معماری و ورودی.',
    image: '/src/assets/images/product_wall_art_persepolis_1798132419761.jpg',
    layoutClass: 'cat-tile--tall',
    parentId: null,
    order: 2,
    filterAttributes: ['material', 'personalized']
  },
  {
    id: 'candle-holders',
    slug: 'candle-holders',
    name: 'جاشمعی',
    description: 'جاشمعی‌های مینیمال از چوب گردوی تراش‌خورده و اکریلیک دودی با نقوش هندسی ایرانی.',
    image: '/src/assets/images/product_candle_holder_set_1798132420420.jpg',
    layoutClass: 'cat-tile--std',
    parentId: null,
    order: 3,
    filterAttributes: ['material', 'setSize']
  },
  {
    id: 'key-holders',
    slug: 'key-holders',
    name: 'جاکلیدی دیواری',
    description: 'نظم‌دهنده‌های دیواری ورودی با طاقچه ظریف و پین‌های برنجی، حکاکی شده با خط‌الرأس دماوند.',
    image: '/src/assets/images/product_key_holder_arch_1798132420560.jpg',
    layoutClass: 'cat-tile--std',
    parentId: null,
    order: 4,
    filterAttributes: ['material', 'mountType']
  },
  {
    id: 'incense-holders',
    slug: 'incense-holders',
    name: 'عودسوز',
    description: 'عودسوزهای معماری از چوب گردو و سینی اکریلیک دودی برای لحظه‌های آرامش و رایحه.',
    image: '/src/assets/images/product_incense_holder_walnut_1798132422851.jpg',
    layoutClass: 'cat-tile--std',
    parentId: null,
    order: 5,
    filterAttributes: ['material', 'form']
  },
  {
    id: 'personalized',
    slug: 'personalized',
    name: 'هدیه و سفارشی',
    description: 'آثار شخصی‌سازی‌شده با حکاکی نام، تاریخ یا طراحی اختصاصی برای هدیه‌های ماندگار.',
    image: '/src/assets/images/craftsmanship_laser_workshop_1798132422363.jpg',
    layoutClass: 'cat-tile--wide',
    parentId: null,
    order: 6,
    filterAttributes: ['personalized', 'material']
  },
  {
    id: 'home-decor',
    slug: 'home-decor',
    name: 'اکسسوری دکوراتیو',
    description: 'تندیس‌ها و آبجکت‌های رومیزی از ترکیب پلای‌وود، MDF روکش‌دار و اکریلیک شفاف و مات.',
    image: '',
    artPreset: 'column-study',
    layoutClass: 'cat-tile--half',
    parentId: null,
    order: 7,
    filterAttributes: ['material', 'style']
  },
  {
    id: 'desk-accessories',
    slug: 'desk-accessories',
    name: 'لوازم کاربردی چوبی',
    description: 'استندها، زیرلیوانی‌های هندسی و نظم‌دهنده‌های دقیق میز کار با پرداخت دست‌ساز.',
    image: '',
    artPreset: 'grid-coasters',
    layoutClass: 'cat-tile--half',
    parentId: null,
    order: 8,
    filterAttributes: ['material', 'setSize']
  }
];
