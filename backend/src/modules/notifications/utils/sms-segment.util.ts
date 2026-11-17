/**
 * GSM-7 and UCS-2 SMS Segment & Cost Calculation Engine
 *
 * Implements 3GPP TS 23.038 / GSM 03.38 standards and UCS-2 encoding rules
 * widely used across Bangladeshi mobile operators (Grameenphone, Robi, Banglalink, Teletalk).
 *
 * Segment Limits:
 * - GSM-7: 160 chars single, 153 chars per segment when concatenated (7 chars for UDH).
 * - UCS-2 (Bangla/Arabic/Unicode): 70 chars single, 67 chars per segment when concatenated (6 bytes for UDH).
 */

// GSM 03.38 Basic Character Set (128 characters)
const GSM_BASIC_CHARS =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1BÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';

// GSM 03.38 Extended Character Set (each requires 1 escape byte, thus counts as 2 characters in GSM-7)
const GSM_EXTENSION_CHARS = '|^€{}[~]\\';

export type SmsEncoding = 'GSM7' | 'UCS2';

export interface SmsSegmentationResult {
  encoding: SmsEncoding;
  characterCount: number;
  segmentCount: number;
  maxCharactersPerSegment: number;
  charsRemainingInCurrentSegment: number;
}

export interface SmsCostEstimate extends SmsSegmentationResult {
  costPerSegmentPoisha: number;
  totalCostPoisha: number;
  isMasking: boolean;
}

/**
 * Checks if a string can be represented strictly within GSM 7-bit default or extended alphabet.
 */
export function isPureGsm7(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (!GSM_BASIC_CHARS.includes(char) && !GSM_EXTENSION_CHARS.includes(char)) {
      return false;
    }
  }
  return true;
}

/**
 * Computes the weighted character count for GSM-7 text (extended characters take 2 septets).
 */
function getGsm7Length(text: string): number {
  let len = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (GSM_EXTENSION_CHARS.includes(char)) {
      len += 2;
    } else {
      len += 1;
    }
  }
  return len;
}

/**
 * Pure calculation function: determines SMS encoding, character count, and segment count.
 */
export function calculateSmsSegments(text: string): SmsSegmentationResult {
  if (!text || text.length === 0) {
    return {
      encoding: 'GSM7',
      characterCount: 0,
      segmentCount: 0,
      maxCharactersPerSegment: 160,
      charsRemainingInCurrentSegment: 160,
    };
  }

  const isGsm = isPureGsm7(text);

  if (isGsm) {
    const charCount = getGsm7Length(text);
    if (charCount <= 160) {
      return {
        encoding: 'GSM7',
        characterCount: charCount,
        segmentCount: 1,
        maxCharactersPerSegment: 160,
        charsRemainingInCurrentSegment: 160 - charCount,
      };
    }
    const segmentCount = Math.ceil(charCount / 153);
    const charsRemaining = segmentCount * 153 - charCount;
    return {
      encoding: 'GSM7',
      characterCount: charCount,
      segmentCount,
      maxCharactersPerSegment: 153,
      charsRemainingInCurrentSegment: charsRemaining,
    };
  }

  // Non-GSM characters detected (Bangla, Arabic, Emoji, Unicode) -> UCS-2 encoding
  const charCount = text.length;
  if (charCount <= 70) {
    return {
      encoding: 'UCS2',
      characterCount: charCount,
      segmentCount: 1,
      maxCharactersPerSegment: 70,
      charsRemainingInCurrentSegment: 70 - charCount,
    };
  }

  const segmentCount = Math.ceil(charCount / 67);
  const charsRemaining = segmentCount * 67 - charCount;
  return {
    encoding: 'UCS2',
    characterCount: charCount,
    segmentCount,
    maxCharactersPerSegment: 67,
    charsRemainingInCurrentSegment: charsRemaining,
  };
}

/**
 * Deterministically estimates the SMS cost in integer minor units (poisha)
 * before dispatching the message.
 */
export function estimateSmsCost(
  text: string,
  isMasking: boolean,
  rates?: { maskingPoisha?: number; nonMaskingPoisha?: number },
): SmsCostEstimate {
  const segmentation = calculateSmsSegments(text);
  const costPerSegment = isMasking
    ? (rates?.maskingPoisha ?? 50) // Default 0.50 BDT (50 poisha)
    : (rates?.nonMaskingPoisha ?? 25); // Default 0.25 BDT (25 poisha)

  const totalCost = segmentation.segmentCount * costPerSegment;

  return {
    ...segmentation,
    costPerSegmentPoisha: costPerSegment,
    totalCostPoisha: totalCost,
    isMasking,
  };
}
