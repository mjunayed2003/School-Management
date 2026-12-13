import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import PublicAdmissionFormPage from '../app/(public)/admissions/page';
import PublicAdmissionStatusPage from '../app/(public)/admissions/status/page';
import { validateAndEncodeDocument } from '../lib/admissions/document-validator';
import { apiClient } from '../lib/api-client';
import { BrandingProvider } from '../lib/branding/branding-context';

// Mock next/navigation
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock('@/lib/image-compress', () => ({
  compressFileForUpload: vi.fn(async (file: File) => ({
    fileName: file.name,
    compressedSize: file.size,
    base64: 'AAAA',
    mimeType: file.type,
  })),
}));

function renderWithBranding(ui: React.ReactElement, brandingOverride?: any) {
  return render(<BrandingProvider initialBranding={brandingOverride}>{ui}</BrandingProvider>);
}

describe('Public Admission Form & Status Check Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    mockSearchParams = new URLSearchParams();
  });

  describe('1. Tenant Branding by Host & Cycle Info', () => {
    it('displays tenant branding and open cycle info with fee in BDT', async () => {
      mockSearchParams = new URLSearchParams('tenant=dhaka-ideal');

      vi.spyOn(apiClient, 'get').mockResolvedValue([
        {
          id: 'cycle-2027',
          name: 'Class 6 Admission 2027',
          nameBn: '২০২৭ শিক্ষাবর্ষে ষষ্ঠ শ্রেণিতে ভর্তি',
          academicYear: '২০২৭',
          levelName: 'মাধ্যমিক স্তর',
          openDate: '2026-11-01T00:00:00Z',
          closeDate: '2026-12-15T23:59:59Z',
          seatCount: 150,
          applicationFeePoisha: 25000, // 250.00 BDT
          requiredDocuments: ['BIRTH_CERTIFICATE', 'PHOTO'],
        },
      ]);

      renderWithBranding(<PublicAdmissionFormPage />);

      // Verify Cycle Info Card
      await waitFor(() => {
        expect(screen.getByTestId('cycle-info-card')).toBeDefined();
      });

      expect(screen.getByText('২০২৭')).toBeDefined();
      expect(screen.getByText('১৫০ টি')).toBeDefined();
      expect(screen.getByText('৳ ২৫০.০০')).toBeDefined();
    });
  });

  describe('2. Multi-Step Form Client-Side Validation', () => {
    it('blocks advancing from step 1 when required applicant fields are missing or invalid', async () => {
      renderWithBranding(<PublicAdmissionFormPage />);

      const nextBtn = screen.getByTestId('admission-next-btn');

      // Click next with empty form
      act(() => {
        fireEvent.click(nextBtn);
      });

      // Validation errors should be displayed
      expect(screen.getByText('শিক্ষার্থীর বাংলা নাম আবশ্যক')).toBeDefined();
      expect(screen.getByText('শিক্ষার্থীর ইংরেজি নাম আবশ্যক')).toBeDefined();
      expect(screen.getByText('জন্ম তারিখ প্রদান আবশ্যক')).toBeDefined();
      expect(screen.getByText('জন্ম নিবন্ধন নম্বর আবশ্যক')).toBeDefined();

      // Still on step 1
      expect(screen.getByTestId('step-1-applicant')).toBeDefined();
      expect(screen.queryByTestId('step-2-guardian')).toBeNull();

      // Fill valid step 1 data
      fireEvent.change(screen.getByLabelText(/শিক্ষার্থীর নাম \(বাংলায়\)/), {
        target: { value: 'আব্দুর রহমান' },
      });
      fireEvent.change(screen.getByLabelText(/শিক্ষার্থীর নাম \(ইংরেজিতে\)/), {
        target: { value: 'Abdur Rahman' },
      });
      fireEvent.change(screen.getByLabelText(/জন্ম তারিখ/), {
        target: { value: '2012-05-15' },
      });
      fireEvent.change(screen.getByLabelText(/জন্ম নিবন্ধন নম্বর/), {
        target: { value: '20121234567890123' },
      });

      // Advance to Step 2
      act(() => {
        fireEvent.click(nextBtn);
      });

      // Now on Step 2
      expect(screen.getByTestId('step-2-guardian')).toBeDefined();
    });

    it('blocks advancing from step 2 when guardian phone is invalid', async () => {
      renderWithBranding(<PublicAdmissionFormPage />);

      // Complete step 1
      fireEvent.change(screen.getByLabelText(/শিক্ষার্থীর নাম \(বাংলায়\)/), {
        target: { value: 'আব্দুর রহমান' },
      });
      fireEvent.change(screen.getByLabelText(/শিক্ষার্থীর নাম \(ইংরেজিতে\)/), {
        target: { value: 'Abdur Rahman' },
      });
      fireEvent.change(screen.getByLabelText(/জন্ম তারিখ/), {
        target: { value: '2012-05-15' },
      });
      fireEvent.change(screen.getByLabelText(/জন্ম নিবন্ধন নম্বর/), {
        target: { value: '20121234567890123' },
      });

      act(() => {
        fireEvent.click(screen.getByTestId('admission-next-btn'));
      });

      // In Step 2: Fill guardian name but invalid phone
      fireEvent.change(screen.getByLabelText(/অভিভাবকের নাম \(ইংরেজিতে\)/), {
        target: { value: 'Md. Rafiqul Islam' },
      });
      fireEvent.change(screen.getByLabelText(/অভিভাবকের মোবাইল নম্বর/), {
        target: { value: '12345' }, // Invalid phone
      });

      act(() => {
        fireEvent.click(screen.getByTestId('admission-next-btn'));
      });

      // Validation error for phone
      expect(screen.getByText(/সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর প্রদান করুন/)).toBeDefined();
      expect(screen.getByTestId('step-2-guardian')).toBeDefined();
      expect(screen.queryByTestId('step-3-documents')).toBeNull();
    });
  });

  describe('3. Document Upload Security & Type/Size Checks', () => {
    it('rejects files exceeding 5MB limit', async () => {
      // Mock 6MB PDF file
      const largeContent = new Uint8Array(6 * 1024 * 1024);
      // PDF magic bytes (%PDF)
      largeContent[0] = 0x25;
      largeContent[1] = 0x50;
      largeContent[2] = 0x44;
      largeContent[3] = 0x46;

      const file = new File([largeContent], 'large-document.pdf', { type: 'application/pdf' });
      const result = await validateAndEncodeDocument(file);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('৫ মেগাবাইট (5 MB) এর বেশি হতে পারবে না');
    });

    it('rejects SVG and executable files with active script risks', async () => {
      const svgFile = new File(['<svg><script>alert(1)</script></svg>'], 'image.svg', {
        type: 'image/svg+xml',
      });
      const svgResult = await validateAndEncodeDocument(svgFile);

      expect(svgResult.valid).toBe(false);
      expect(svgResult.error).toContain('SVG ফাইল সমর্থনযোগ্য নয়');

      const exeFile = new File(['MZ\x90\x00'], 'malware.exe', {
        type: 'application/x-msdownload',
      });
      const exeResult = await validateAndEncodeDocument(exeFile);

      expect(exeResult.valid).toBe(false);
      expect(exeResult.error).toContain('ফাইল আপলোড করা সম্পূর্ণ নিষিদ্ধ');
    });

    it('rejects files with fake extension but mismatched magic bytes', async () => {
      // Named .png but content is plain text
      const fakePng = new File(['This is plain text pretending to be a PNG'], 'fake.png', {
        type: 'image/png',
      });
      const result = await validateAndEncodeDocument(fakePng);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('ফাইলের অভ্যন্তরীণ গঠন অবৈধ');
    });

    it('accepts valid PDF with proper magic bytes and size', async () => {
      const validPdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]); // %PDF-1.4
      const file = new File([validPdfBytes], 'birth-cert.pdf', { type: 'application/pdf' });
      const result = await validateAndEncodeDocument(file);

      expect(result.valid).toBe(true);
      expect(result.base64).toBeDefined();
      expect(result.mimeType).toBe('application/pdf');
    });
  });

  describe('4. Success View & One-Time Tracking Code Notice', () => {
    it('displays tracking code on success and displays one-time notice', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValue({
        trackingCode: 'ADM-2027-W9K2P4',
      });

      renderWithBranding(<PublicAdmissionFormPage />);

      // Step 1
      fireEvent.change(screen.getByLabelText(/শিক্ষার্থীর নাম \(বাংলায়\)/), {
        target: { value: 'আব্দুর রহমান' },
      });
      fireEvent.change(screen.getByLabelText(/শিক্ষার্থীর নাম \(ইংরেজিতে\)/), {
        target: { value: 'Abdur Rahman' },
      });
      fireEvent.change(screen.getByLabelText(/জন্ম তারিখ/), {
        target: { value: '2012-05-15' },
      });
      fireEvent.change(screen.getByLabelText(/জন্ম নিবন্ধন নম্বর/), {
        target: { value: '20121234567890123' },
      });
      act(() => {
        fireEvent.click(screen.getByTestId('admission-next-btn'));
      });

      // Step 2
      fireEvent.change(screen.getByLabelText(/অভিভাবকের নাম \(ইংরেজিতে\)/), {
        target: { value: 'Md. Rafiqul Islam' },
      });
      fireEvent.change(screen.getByLabelText(/অভিভাবকের মোবাইল নম্বর/), {
        target: { value: '01712345678' },
      });
      act(() => {
        fireEvent.click(screen.getByTestId('admission-next-btn'));
      });

      // In Step 3: mock documents attached
      const validPdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
      const pdfFile = new File([validPdfBytes], 'cert.pdf', { type: 'application/pdf' });
      const photoBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
      const photoFile = new File([photoBytes], 'photo.jpg', { type: 'image/jpeg' });

      const birthInput = screen.getByTestId('file-input-BIRTH_CERTIFICATE');
      const photoInput = screen.getByTestId('file-input-PHOTO');

      await act(async () => {
        fireEvent.change(birthInput, { target: { files: [pdfFile] } });
        fireEvent.change(photoInput, { target: { files: [photoFile] } });
      });

      // Step 3 -> Step 4
      act(() => {
        fireEvent.click(screen.getByTestId('admission-next-btn'));
      });

      // Step 4: Agree to terms
      expect(screen.getByTestId('step-4-review')).toBeDefined();
      const termsCheckbox = screen.getByLabelText(/আমি শপথ করছি যে/);
      fireEvent.click(termsCheckbox);

      // Submit
      const submitBtn = screen.getByTestId('admission-submit-btn');
      await act(async () => {
        fireEvent.click(submitBtn);
      });

      // Success view must be displayed with tracking code
      expect(screen.getByTestId('admission-success-view')).toBeDefined();
      const codeElement = screen.getByTestId('admission-tracking-code');
      expect(codeElement.textContent).toBe('ADM-2027-W9K2P4');

      // One-time warning notice
      expect(screen.getByText(/জরুরি সতর্কতা: এই কোডটি পুনরায় আর প্রদর্শিত হবে না/)).toBeDefined();

      // Check status link present
      expect(screen.getByTestId('check-status-link')).toBeDefined();
    });
  });

  describe('5. Status Check Flow (Tracking Code + Second Factor Phone Last 4)', () => {
    it('requires both tracking code and second factor (last 4 digits) to check status', async () => {
      renderWithBranding(<PublicAdmissionStatusPage />);

      const submitBtn = screen.getByTestId('status-check-submit-btn');

      // Submit empty
      act(() => {
        fireEvent.click(submitBtn);
      });

      expect(screen.getByText('আবেদন ট্র্যাকিং কোড আবশ্যক')).toBeDefined();
      expect(screen.getByText('অভিভাবকের ফোন নম্বরের শেষ ৪ ডিজিট প্রদান আবশ্যক')).toBeDefined();

      // Enter invalid last 4 (letters or 3 digits)
      fireEvent.change(screen.getByLabelText(/আবেদন ট্র্যাকিং কোড/), {
        target: { value: 'ADM-2027-W9K2P4' },
      });
      fireEvent.change(screen.getByLabelText(/অভিভাবকের মোবাইল নম্বরের শেষ ৪ ডিজিট/), {
        target: { value: '123' },
      });

      act(() => {
        fireEvent.click(submitBtn);
      });

      expect(
        screen.getByText('দ্বিতীয় ফ্যাক্টর হিসেবে ঠিক ৪ অঙ্কের সংখ্যা প্রদান করুন (যেমন: 5678)'),
      ).toBeDefined();
    });

    it('displays application status result when tracking code and phone last 4 are verified', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValue({
        trackingCode: 'ADM-2027-W9K2P4',
        applicantName: 'আব্দুর রহমান',
        levelName: 'ষষ্ঠ শ্রেণি',
        status: 'SHORTLISTED',
        feePaid: true,
        submissionDate: '2026-11-10T12:00:00Z',
        remarks: 'মেধা তালিকায় প্রাথমিকভাবে নির্বাচিত। আগামী ২০ ডিসেম্বরের মধ্যে ভর্তি সম্পন্ন করুন।',
      });

      renderWithBranding(<PublicAdmissionStatusPage />);

      fireEvent.change(screen.getByLabelText(/আবেদন ট্র্যাকিং কোড/), {
        target: { value: 'ADM-2027-W9K2P4' },
      });
      fireEvent.change(screen.getByLabelText(/অভিভাবকের মোবাইল নম্বরের শেষ ৪ ডিজিট/), {
        target: { value: '5678' },
      });

      await act(async () => {
        fireEvent.click(screen.getByTestId('status-check-submit-btn'));
      });

      // Status card should appear
      expect(screen.getByTestId('status-result-card')).toBeDefined();
      expect(screen.getByText('আব্দুর রহমান')).toBeDefined();
      expect(screen.getByText('প্রাথমিক নির্বাচিত (Shortlisted)')).toBeDefined();
      expect(screen.getByText('✓ পরিশোধিত (PAID)')).toBeDefined();
      expect(screen.getByText(/মেধা তালিকায় প্রাথমিকভাবে নির্বাচিত/)).toBeDefined();
    });
  });

  describe('6. Friendly Handling of Rate-Limit Errors (HTTP 429)', () => {
    it('displays friendly Bangla rate-limit alert on admission submission when throttled', async () => {
      vi.spyOn(apiClient, 'post').mockRejectedValue({
        status: 429,
        message: 'Too Many Requests',
      });

      renderWithBranding(<PublicAdmissionFormPage />);

      // Step 1
      fireEvent.change(screen.getByLabelText(/শিক্ষার্থীর নাম \(বাংলায়\)/), {
        target: { value: 'আব্দুর রহমান' },
      });
      fireEvent.change(screen.getByLabelText(/শিক্ষার্থীর নাম \(ইংরেজিতে\)/), {
        target: { value: 'Abdur Rahman' },
      });
      fireEvent.change(screen.getByLabelText(/জন্ম তারিখ/), {
        target: { value: '2012-05-15' },
      });
      fireEvent.change(screen.getByLabelText(/জন্ম নিবন্ধন নম্বর/), {
        target: { value: '20121234567890123' },
      });
      act(() => {
        fireEvent.click(screen.getByTestId('admission-next-btn'));
      });

      // Step 2
      fireEvent.change(screen.getByLabelText(/অভিভাবকের নাম \(ইংরেজিতে\)/), {
        target: { value: 'Md. Rafiqul Islam' },
      });
      fireEvent.change(screen.getByLabelText(/অভিভাবকের মোবাইল নম্বর/), {
        target: { value: '01712345678' },
      });
      act(() => {
        fireEvent.click(screen.getByTestId('admission-next-btn'));
      });

      // In Step 3: mock documents
      const validPdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
      const pdfFile = new File([validPdfBytes], 'cert.pdf', { type: 'application/pdf' });
      const photoBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
      const photoFile = new File([photoBytes], 'photo.jpg', { type: 'image/jpeg' });

      await act(async () => {
        fireEvent.change(screen.getByTestId('file-input-BIRTH_CERTIFICATE'), {
          target: { files: [pdfFile] },
        });
        fireEvent.change(screen.getByTestId('file-input-PHOTO'), {
          target: { files: [photoFile] },
        });
      });

      act(() => {
        fireEvent.click(screen.getByTestId('admission-next-btn'));
      });

      // Step 4
      fireEvent.click(screen.getByLabelText(/আমি শপথ করছি যে/));

      await act(async () => {
        fireEvent.click(screen.getByTestId('admission-submit-btn'));
      });

      // Rate limit error alert must be displayed
      const alert = screen.getByTestId('admission-error-alert');
      expect(alert.textContent).toContain(
        'অত্যধিক অনুরোধের কারণে সাময়িকভাবে স্থগিত করা হয়েছে। অনুগ্রহ করে ১ মিনিট পর পুনরায় চেষ্টা করুন।',
      );
    });

    it('displays friendly Bangla rate-limit alert on status query when throttled', async () => {
      vi.spyOn(apiClient, 'post').mockRejectedValue({
        status: 429,
        message: 'Too Many Requests',
      });

      renderWithBranding(<PublicAdmissionStatusPage />);

      fireEvent.change(screen.getByLabelText(/আবেদন ট্র্যাকিং কোড/), {
        target: { value: 'ADM-2027-W9K2P4' },
      });
      fireEvent.change(screen.getByLabelText(/অভিভাবকের মোবাইল নম্বরের শেষ ৪ ডিজিট/), {
        target: { value: '5678' },
      });

      await act(async () => {
        fireEvent.click(screen.getByTestId('status-check-submit-btn'));
      });

      const alert = screen.getByTestId('status-error-alert');
      expect(alert.textContent).toContain(
        'অত্যধিক অনুসন্ধানের কারণে সাময়িকভাবে স্থগিত করা হয়েছে। অনুগ্রহ করে ১ মিনিট পর পুনরায় চেষ্টা করুন।',
      );
    });
  });
});
