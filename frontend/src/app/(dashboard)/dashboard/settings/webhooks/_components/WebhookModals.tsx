'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { AlertTriangleIcon } from '@/components/ui/icons';
import {
  AVAILABLE_EVENTS,
  DEFAULT_EVENTS,
  INPUT_CLASS,
  LABEL_CLASS,
  OUTLINE_BTN_CLASS,
  PRIMARY_BTN_CLASS,
  validateWebhookUrl,
  type WebhookEndpointItem,
} from './types';

type Bi = (en: string, bn: string) => string;

export interface CreateWebhookPayload {
  url: string;
  events: string[];
  description?: string;
}

interface CreateWebhookModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  locale: 'en' | 'bn';
  bi: Bi;
  onClose: () => void;
  onSubmit: (payload: CreateWebhookPayload) => Promise<string | null>;
}

export function CreateWebhookModal({
  isOpen,
  isSubmitting,
  locale,
  bi,
  onClose,
  onSubmit,
}: CreateWebhookModalProps) {
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>(DEFAULT_EVENTS);
  const [urlError, setUrlError] = useState<string | null>(null);

  const toggleEvent = (id: string) =>
    setSelectedEvents((prev) => (prev.includes(id) ? prev.filter((e) => e !== id) : [...prev, id]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);

    const validationErr = validateWebhookUrl(url, bi);
    if (validationErr) {
      setUrlError(validationErr);
      return;
    }
    if (selectedEvents.length === 0) {
      setUrlError(
        bi('Please select at least one event.', 'অনুগ্রহ করে কমপক্ষে একটি ইভেন্ট নির্বাচন করুন।'),
      );
      return;
    }

    const errMsg = await onSubmit({
      url: url.trim(),
      events: selectedEvents,
      ...(description.trim() ? { description: description.trim() } : {}),
    });

    if (errMsg) {
      setUrlError(errMsg);
    } else {
      setUrl('');
      setDescription('');
      setSelectedEvents(DEFAULT_EVENTS);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={bi('Register New Webhook Endpoint', 'নতুন ওয়েবহুক এন্ডপয়েন্ট নিবন্ধন')}
      size="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-xs">
        <div>
          <label htmlFor="epUrl" className={LABEL_CLASS}>
            {bi('HTTPS Endpoint URL', 'HTTPS এন্ডপয়েন্ট ইউআরএল')}
          </label>
          <input
            id="epUrl"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://your-server.com/api/webhooks"
            className={`${INPUT_CLASS} font-mono`}
          />
          {urlError ? (
            <p className="text-[11px] text-red-600 mt-1 font-medium" role="alert">
              {urlError}
            </p>
          ) : (
            <p className="text-[10px] text-slate-400 mt-1">
              {bi(
                'Only valid public HTTPS URLs are accepted (loopback and private IPs are blocked).',
                'শুধুমাত্র বৈধ পাবলিক HTTPS ইউআরএল গ্রহণযোগ্য (লুপব্যাক ও প্রাইভেট আইপি নিষিদ্ধ)।',
              )}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="epDesc" className={LABEL_CLASS}>
            {bi('Description / Purpose', 'বিবরণ / উদ্দেশ্য')}
          </label>
          <input
            id="epDesc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={bi(
              'e.g., Auto-sync fee data with ERP system',
              'যেমন: ইআরপি সিস্টেমে ফি ডাটা অটো-সিঙ্ক',
            )}
            className={INPUT_CLASS}
          />
        </div>

        <fieldset>
          <legend className={LABEL_CLASS}>{bi('Subscribed Events', 'সাবস্ক্রাইবকৃত ইভেন্টসমূহ')}</legend>
          <div className="space-y-2 p-2.5 bg-slate-50 border border-slate-200">
            {AVAILABLE_EVENTS.map((evt) => (
              <label
                key={evt.id}
                className="flex items-center gap-2 text-slate-700 cursor-pointer py-0.5"
              >
                <input
                  type="checkbox"
                  checked={selectedEvents.includes(evt.id)}
                  onChange={() => toggleEvent(evt.id)}
                  className="accent-[#2E7D32]"
                />
                <span className="text-xs">{locale === 'bn' ? evt.labelBn : evt.labelEn}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
            {bi('Cancel', 'বাতিল')}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className={PRIMARY_BTN_CLASS}
            data-testid="submit-create-webhook-btn"
          >
            {isSubmitting
              ? bi('Saving...', 'সংরক্ষণ হচ্ছে...')
              : bi('Save Endpoint', 'এন্ডপয়েন্ট সংরক্ষণ করুন')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface ShowOnceSecretModalProps {
  secret: string;
  bi: Bi;
  onClose: () => void;
}

export function ShowOnceSecretModal({ secret, bi, onClose }: ShowOnceSecretModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(secret).catch(() => {});
    setCopied(true);
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={bi('Webhook Signing Secret (Shown Once)', 'ওয়েবহুক সাইনিং সিক্রেট (একবারই দেখানো হবে)')}
      size="md"
    >
      <div className="space-y-4 text-xs" data-testid="show-once-webhook-secret-dialog">
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
          <AlertTriangleIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            {bi(
              'Copy this HMAC-SHA256 signing secret now. Once closed, it will be cleared from memory.',
              'এই HMAC-SHA256 সাইনিং সিক্রেটটি এখনই কপি করে সংরক্ষণ করুন। উইন্ডো বন্ধ করলে এটি মেমরি থেকে মুছে যাবে।',
            )}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={secret}
            data-testid="webhook-plaintext-secret-value"
            className="w-full p-2.5 bg-slate-900 text-emerald-400 font-mono text-xs rounded-none select-all border border-slate-800"
          />
          <button
            type="button"
            onClick={handleCopy}
            className={`${PRIMARY_BTN_CLASS} shrink-0`}
            data-testid="copy-webhook-secret-btn"
          >
            {copied ? bi('Copied', 'কপি হয়েছে') : bi('Copy', 'কপি')}
          </button>
        </div>
        <div className="flex justify-end pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className={`${OUTLINE_BTN_CLASS} bg-slate-900 text-white hover:bg-slate-800`}
            data-testid="close-webhook-secret-dialog-btn"
          >
            {bi('I have saved it', 'আমি সংরক্ষণ করেছি')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

interface ConfirmRotateSecretModalProps {
  endpoint: WebhookEndpointItem;
  isSubmitting: boolean;
  bi: Bi;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmRotateSecretModal({
  endpoint,
  isSubmitting,
  bi,
  onClose,
  onConfirm,
}: ConfirmRotateSecretModalProps) {
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={bi(`Rotate Webhook Secret - ${endpoint.url}`, `ওয়েবহুক সিক্রেট রোটেট - ${endpoint.url}`)}
    >
      <div className="space-y-4 text-xs">
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-[11px] leading-relaxed flex items-start gap-2">
          <AlertTriangleIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            {bi(
              'Rotating the signing secret immediately issues a new HMAC-SHA256 secret for this endpoint. Update your receiver configuration right away.',
              'সিক্রেট রোটেট করলে এই এন্ডপয়েন্টের জন্য নতুন HMAC-SHA256 সিক্রেট ইস্যু হবে। দ্রুত আপনার রিসিভার সার্ভারে নতুন সিক্রেট আপডেট করুন।',
            )}
          </span>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
          <button type="button" onClick={onClose} className={OUTLINE_BTN_CLASS}>
            {bi('Cancel', 'বাতিল')}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void onConfirm()}
            className={PRIMARY_BTN_CLASS}
            data-testid="confirm-rotate-webhook-secret-btn"
          >
            {isSubmitting
              ? bi('Rotating...', 'রোটেট হচ্ছে...')
              : bi('Issue New Secret', 'নতুন সিক্রেট ইস্যু করুন')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
