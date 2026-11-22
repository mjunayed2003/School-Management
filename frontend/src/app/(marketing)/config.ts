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
    PHONE: process.env.NEXT_PUBLIC_SUPPORT_PHONE || '+880 1700-000000',
    WHATSAPP: process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '+880 1700-000000',
    WHATSAPP_LINK: process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP_LINK || 'https://wa.me/8801700000000',
    EMAIL: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@smartcampus.com.bd',
    ADDRESS_EN: 'Road 8A, Dhanmondi, Dhaka-1209, Bangladesh',
    ADDRESS_BN: 'রোড ৮/এ, ধানমন্ডি, ঢাকা-১২০৯, বাংলাদেশ',
  },

  // Social & branding links
  META: {
    APP_NAME_EN: 'Smart Campus Management Platform',
    APP_NAME_BN: 'স্মার্ট ক্যাম্পাস ম্যানেজমেন্ট প্ল্যাটফর্ম',
    SLOGAN_BN: 'বাংলাদেশের শিক্ষা প্রতিষ্ঠান ব্যবস্থাপনার আধুনিক, নিরাপদ ও পূর্ণাঙ্গ প্ল্যাটফর্ম',
    SLOGAN_EN: 'Modern, Secure & Complete Multi-tenant Campus Management for Bangladesh',
  },
} as const;
