import { BASE_DOMAINS } from '@/lib/host-config';

/**
 * Platform Marketing Site Configuration
 * Base domain allowlist and platform support contact channels.
 */
export const MARKETING_CONFIG = {
  // Allowlist of base domains that serve the platform's marketing site
  BASE_DOMAINS,

  // Platform support contact details (never hardcoded in components)
  CONTACT: {
    PHONE: process.env.NEXT_PUBLIC_SUPPORT_PHONE || '+880 1886-177667',
    PHONE_HREF: `tel:${(process.env.NEXT_PUBLIC_SUPPORT_PHONE || '+8801886177667').replace(/[\s-]/g, '')}`,
    WHATSAPP: process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '+880 1886-177667',
    WHATSAPP_LINK: process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP_LINK || 'https://wa.me/8801886177667',
    EMAIL: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'info@softdhara.com',
    ADDRESS_EN: 'Behind New Millennium School, Bangalipur Nijpara, Saidpur, Nilphamari, Bangladesh',
    ADDRESS_BN: 'নিউ মিলেনিয়াম স্কুলের পিছনে, বাঙ্গালীপুর নিজপাড়া, সৈয়দপুর, নীলফামারী, বাংলাদেশ',
    MAPS_URL: 'https://www.google.com/maps/place/SoftDhara/@25.7788024,88.9079358,18z',
    MAPS_PLUS_CODE: 'QWH5+G6H, Saidpur',
  },

  // Social & branding links
  META: {
    APP_NAME_EN: 'Smart Education Management Platform',
    APP_NAME_BN: 'স্মার্ট এডুকেশন ম্যানেজমেন্ট প্ল্যাটফর্ম',
    SLOGAN_BN: 'বাংলাদেশের শিক্ষাপ্রতিষ্ঠান ব্যবস্থাপনার আধুনিক, নিরাপদ ও পূর্ণাঙ্গ প্ল্যাটফর্ম',
    SLOGAN_EN: 'Modern, Secure & Complete Multi-tenant Education Management for Bangladesh',
  },
} as const;
