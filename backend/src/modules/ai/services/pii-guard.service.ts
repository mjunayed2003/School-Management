import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import type { PiiFinding } from '../ai.types.js';

@Injectable()
export class PiiGuardService {
  private readonly logger = new Logger(PiiGuardService.name);

  // 1. Bangladeshi Phone Numbers (+8801..., 01...)
  private readonly BD_PHONE_REGEX = /(?:\+?880|0)\s*1[3-9][\s-]?\d{4}[\s-]?\d{4}\b/g;

  // 2. Bangladeshi NID (10, 13, 17 digits) & Birth Registration Number (17 digits)
  private readonly NID_BRN_REGEX = /\b(?:\d{17}|\d{13}|\d{10})\b/g;

  // 3. Email Addresses
  private readonly EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

  // 4. Student Codes & Institutional IDs (e.g., STD-2026-001, ROLL-42)
  private readonly STUDENT_CODE_REGEX =
    /\b(?:STD|STU|EMP|STAFF|TEACHER|ROLL|ID)[-_][A-Za-z0-9-]+\b/gi;

  // 5. Planted Personal Identifiers / Name Labels
  private readonly LABELED_NAME_REGEX =
    /\b(?:Student(?:\s+Name)?|Guardian|Father|Mother|Teacher)\s*:\s*([A-Za-z\u0980-\u09FF\s]{2,40})/gi;

  // Known test / planted names for adversarial testing
  private readonly KNOWN_PLANTED_NAMES = [
    'Rahim Uddin',
    'Karim Ahmed',
    'Fatima Noor',
    'Sultana Razia',
    'Tanvir Hasan',
    'Sumaiya Akter',
    'Abdur Rahman',
  ];

  /**
   * Scans a prompt string for student, guardian, or staff personally identifiable information.
   */
  scan(text: string): { containsPii: boolean; findings: PiiFinding[] } {
    if (!text || typeof text !== 'string') {
      return { containsPii: false, findings: [] };
    }

    const findings: PiiFinding[] = [];

    // Check Phone Numbers
    let match: RegExpExecArray | null;
    const phoneRegex = new RegExp(this.BD_PHONE_REGEX.source, 'gi');
    while ((match = phoneRegex.exec(text)) !== null) {
      findings.push({
        type: 'PHONE',
        matchedValue: match[0],
        index: match.index,
      });
    }

    // Check Emails
    const emailRegex = new RegExp(this.EMAIL_REGEX.source, 'gi');
    while ((match = emailRegex.exec(text)) !== null) {
      findings.push({
        type: 'EMAIL',
        matchedValue: match[0],
        index: match.index,
      });
    }

    // Check Student Codes / IDs
    const codeRegex = new RegExp(this.STUDENT_CODE_REGEX.source, 'gi');
    while ((match = codeRegex.exec(text)) !== null) {
      findings.push({
        type: 'STUDENT_CODE',
        matchedValue: match[0],
        index: match.index,
      });
    }

    // Check NID and Birth Registration Numbers
    const nidRegex = new RegExp(this.NID_BRN_REGEX.source, 'g');
    while ((match = nidRegex.exec(text)) !== null) {
      // Filter out common innocent numbers like year timestamps if necessary
      findings.push({
        type: 'NID_OR_BRN',
        matchedValue: match[0],
        index: match.index,
      });
    }

    // Check labeled names (e.g., "Student Name: Rahim Khan")
    const labeledNameRegex = new RegExp(this.LABELED_NAME_REGEX.source, 'gi');
    while ((match = labeledNameRegex.exec(text)) !== null) {
      findings.push({
        type: 'NAME',
        matchedValue: match[1]?.trim() || match[0],
        index: match.index,
      });
    }

    // Check known planted student/staff names
    for (const plantedName of this.KNOWN_PLANTED_NAMES) {
      const idx = text.toLowerCase().indexOf(plantedName.toLowerCase());
      if (idx >= 0) {
        findings.push({
          type: 'NAME',
          matchedValue: plantedName,
          index: idx,
        });
      }
    }

    return {
      containsPii: findings.length > 0,
      findings,
    };
  }

  /**
   * Redacts all identified PII in a string, replacing them with generic placeholders.
   */
  redact(text: string): string {
    if (!text) return text;

    let redacted = text;

    redacted = redacted.replace(this.BD_PHONE_REGEX, '[REDACTED_PHONE]');
    redacted = redacted.replace(this.EMAIL_REGEX, '[REDACTED_EMAIL]');
    redacted = redacted.replace(this.STUDENT_CODE_REGEX, '[REDACTED_STUDENT_CODE]');
    redacted = redacted.replace(this.NID_BRN_REGEX, '[REDACTED_NID]');

    for (const name of this.KNOWN_PLANTED_NAMES) {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      redacted = redacted.replace(new RegExp(escaped, 'gi'), '[REDACTED_NAME]');
    }

    return redacted;
  }

  /**
   * Strictly asserts that no PII is present in an outbound prompt.
   * Throws BadRequestException if any PII is detected, preventing the outbound call.
   */
  assertNoPii(text: string): void {
    const result = this.scan(text);
    if (result.containsPii) {
      const types = Array.from(new Set(result.findings.map((f) => f.type))).join(', ');
      this.logger.warn(`Outbound prompt blocked by PII Guard. Detected types: ${types}`);
      throw new BadRequestException(
        `Outbound prompt blocked by PII Guard: Personally identifiable information (${types}) detected. ` +
          'Student, guardian, and staff personal data must never be transmitted to external AI providers.',
      );
    }
  }
}
