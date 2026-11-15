import { describe, expect, it } from 'vitest';
import { maskPhoneNumber, redactSensitiveAuditData } from '../audit-redactor.js';

describe('Audit Redactor & Sensitive Field Sanitization', () => {
  it('masks Bangladeshi phone numbers correctly', () => {
    expect(maskPhoneNumber('+8801712345678')).toBe('+88017****678');
    expect(maskPhoneNumber('01812345678')).toBe('01812****678');
    expect(maskPhoneNumber('123')).toBe('[MASKED_PHONE]');
  });

  it('redacts authentication secrets and tokens', () => {
    const raw = {
      email: 'principal@school.edu.bd',
      password: 'PlaintextPassword123!',
      passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$fakehash',
      twoFactorSecret: 'JBSWY3DPEHPK3PXP',
      refreshToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy',
      apiKey: 'sec_test_123456789',
    };

    const sanitized = redactSensitiveAuditData(raw);

    expect(sanitized).toEqual({
      email: 'principal@school.edu.bd',
      password: '[REDACTED_SECRET]',
      passwordHash: '[REDACTED_SECRET]',
      twoFactorSecret: '[REDACTED_SECRET]',
      refreshToken: '[REDACTED_SECRET]',
      apiKey: '[REDACTED_SECRET]',
    });
  });

  it('redacts national identifiers (NID and birth registration number)', () => {
    const raw = {
      studentName: 'Rahim Ahmed',
      nid: '19901234567890123',
      national_id: '9876543210',
      birthCertificateNo: '20101234567890123',
      birth_reg_no: '2015987654321',
    };

    const sanitized = redactSensitiveAuditData(raw);

    expect(sanitized).toEqual({
      studentName: 'Rahim Ahmed',
      nid: '[REDACTED_NATIONAL_IDENTIFIER]',
      national_id: '[REDACTED_NATIONAL_IDENTIFIER]',
      birthCertificateNo: '[REDACTED_NATIONAL_IDENTIFIER]',
      birth_reg_no: '[REDACTED_NATIONAL_IDENTIFIER]',
    });
  });

  it('redacts financial information (salary, bank accounts, card numbers)', () => {
    const raw = {
      teacherName: 'Fatema Khatun',
      basicSalary: 3500000, // 35,000 BDT in poisha
      bankAccountNo: '123-456-789012',
      creditCard: '4111111111111111',
    };

    const sanitized = redactSensitiveAuditData(raw);

    expect(sanitized).toEqual({
      teacherName: 'Fatema Khatun',
      basicSalary: '[REDACTED_FINANCIAL_DATA]',
      bankAccountNo: '[REDACTED_FINANCIAL_DATA]',
      creditCard: '[REDACTED_FINANCIAL_DATA]',
    });
  });

  it('redacts minor health and medical records', () => {
    const raw = {
      studentId: 'std-100',
      allergies: ['Peanuts', 'Penicillin'],
      medicalRecord: {
        condition: 'Asthma',
        inhalerLocation: 'Infirmary Desk 2',
      },
      healthInfo: 'Requires physical education exemption',
    };

    const sanitized = redactSensitiveAuditData(raw);

    expect(sanitized).toEqual({
      studentId: 'std-100',
      allergies: '[REDACTED_HEALTH_DATA]',
      medicalRecord: '[REDACTED_HEALTH_DATA]',
      healthInfo: '[REDACTED_HEALTH_DATA]',
    });
  });

  it('recursively redacts nested objects and arrays containing sensitive data', () => {
    const complex = {
      tenantId: 'e82b7931-50e5-4d7a-a634-8c8a7719be42',
      action: 'GUARDIAN_UPDATED',
      guardian: {
        fullName: 'Abdul Karim',
        phone: '+8801812345678',
        nid: '19851234567890123',
        emergencyContacts: [
          {
            name: 'Uncle Jamir',
            phone: '+8801912345678',
          },
        ],
      },
    };

    const sanitized = redactSensitiveAuditData(complex);

    expect(sanitized).toEqual({
      tenantId: 'e82b7931-50e5-4d7a-a634-8c8a7719be42',
      action: 'GUARDIAN_UPDATED',
      guardian: {
        fullName: 'Abdul Karim',
        phone: '+88018****678',
        nid: '[REDACTED_NATIONAL_IDENTIFIER]',
        emergencyContacts: [
          {
            name: 'Uncle Jamir',
            phone: '+88019****678',
          },
        ],
      },
    });
  });
});
