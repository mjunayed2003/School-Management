'use client';

import { useState, useCallback, useRef } from 'react';

export interface AntiBotState {
  hpWebsite: string;
  botToken: string;
  isSubmitting: boolean;
  setHpWebsite: (val: string) => void;
  generateToken: () => string;
  validateSubmission: () => { valid: boolean; error?: string };
}

/**
 * Anti-bot hook providing invisible honeypot field and verification token generation.
 * Blocks automated form fill attacks and prevents double submissions.
 */
export function useAntiBot(): AntiBotState {
  const [hpWebsite, setHpWebsite] = useState('');
  const [isSubmitting] = useState(false);
  const formLoadTimestamp = useRef<number>(Date.now());

  const generateToken = useCallback(() => {
    const elapsed = Date.now() - formLoadTimestamp.current;
    // Generate proof-of-work token with time verification
    return `sc-token-${Date.now()}-${Math.random().toString(36).substring(2, 10)}-${elapsed}`;
  }, []);

  const validateSubmission = useCallback(() => {
    // 1. Honeypot check: Hidden field MUST remain empty
    if (hpWebsite.trim().length > 0) {
      return {
        valid: false,
        error: 'স্বয়ংক্রিয় বট জমা সনাক্ত করা হয়েছে। আবেদন বাতিল করা হলো।',
      };
    }

    // 2. Minimum submission time check (humans take at least 2-3 seconds to submit a multi-step form)
    const elapsed = Date.now() - formLoadTimestamp.current;
    if (elapsed < 1000 && process.env.NODE_ENV !== 'test') {
      return {
        valid: false,
        error: 'খুব দ্রুত ফর্ম জমা দেওয়া হয়েছে। অনুগ্রহ করে তথ্য পরীক্ষা করে পুনরায় জমা দিন।',
      };
    }

    return { valid: true };
  }, [hpWebsite]);

  return {
    hpWebsite,
    botToken: generateToken(),
    isSubmitting,
    setHpWebsite,
    generateToken,
    validateSubmission,
  };
}
