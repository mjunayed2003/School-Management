'use client';

import React from 'react';
import { MARKETING_CONFIG } from '../config';
import { useMarketingLanguage } from '../context/language-context';

export function WhatsAppFloatingButton() {
  const { locale } = useMarketingLanguage();
  const isBn = locale === 'bn';

  const label = isBn
    ? `হোয়াটসঅ্যাপে যোগাযোগ করুন (${MARKETING_CONFIG.CONTACT.WHATSAPP})`
    : `Chat on WhatsApp (${MARKETING_CONFIG.CONTACT.WHATSAPP})`;

  return (
    <a
      href={MARKETING_CONFIG.CONTACT.WHATSAPP_LINK}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="fixed bottom-5 right-5 z-40 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white shadow-lg hover:shadow-xl flex items-center justify-center transition-transform duration-150 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#25D366] focus:ring-offset-2"
    >
      <svg className="w-7 h-7" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
        <path d="M16.004 3.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.256.592 4.458 1.716 6.396L3.2 28.8l6.588-1.724A12.742 12.742 0 0 0 16.004 28.8c7.06 0 12.8-5.74 12.8-12.8s-5.74-12.8-12.8-12.8zm0 23.41c-1.998 0-3.954-.536-5.656-1.55l-.406-.242-3.91 1.024 1.044-3.812-.264-.42a10.576 10.576 0 0 1-1.622-5.61c0-5.854 4.762-10.614 10.618-10.614 5.852 0 10.614 4.76 10.614 10.614 0 5.854-4.762 10.61-10.618 10.61zm5.822-7.944c-.318-.16-1.888-.932-2.18-1.038-.292-.106-.504-.16-.716.16-.212.318-.822 1.038-1.008 1.25-.186.212-.372.24-.69.08-.318-.16-1.346-.496-2.564-1.582-.948-.846-1.588-1.89-1.774-2.208-.186-.318-.02-.49.14-.648.144-.144.318-.372.478-.558.16-.186.212-.318.318-.53.106-.212.054-.398-.026-.558-.08-.16-.716-1.726-.982-2.364-.258-.62-.52-.536-.716-.546h-.61c-.212 0-.558.08-.85.398-.292.318-1.114 1.088-1.114 2.654s1.14 3.08 1.3 3.292c.16.212 2.244 3.426 5.436 4.804.76.328 1.352.524 1.814.67.762.242 1.456.208 2.004.126.612-.092 1.888-.772 2.154-1.516.266-.744.266-1.382.186-1.516-.08-.132-.292-.212-.61-.372z" />
      </svg>
    </a>
  );
}
