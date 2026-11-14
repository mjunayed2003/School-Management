import { Injectable } from '@nestjs/common';
import { appLogger } from '../logging/pino.logger.js';

export interface InitiatePaymentOptions {
  invoiceId: string;
  amountMinorUnits: number; // Integer minor units (paisa)
  currency: 'BDT';
  customerName: string;
  customerPhone: string;
  redirectUrl: string;
}

export interface PaymentInitiationResult {
  paymentId: string;
  gatewayUrl: string;
  status: 'PENDING';
}

export interface PaymentVerificationResult {
  paymentId: string;
  isSuccessful: boolean;
  amountMinorUnits: number;
  transactionReference: string;
}

export interface PaymentProvider {
  initiatePayment(options: InitiatePaymentOptions): Promise<PaymentInitiationResult>;
  verifyPayment(paymentId: string): Promise<PaymentVerificationResult>;
}

export const PAYMENT_PROVIDER = 'PAYMENT_PROVIDER';

@Injectable()
export class FakePaymentProvider implements PaymentProvider {
  async initiatePayment(options: InitiatePaymentOptions): Promise<PaymentInitiationResult> {
    const paymentId = `fake-pay-${Date.now()}`;
    appLogger.info(
      {
        provider: 'FakePaymentProvider',
        paymentId,
        invoiceId: options.invoiceId,
        amount: options.amountMinorUnits,
      },
      `[DEV FAKE PAYMENT INITIATED] Invoice: ${options.invoiceId} | Amount: ${options.amountMinorUnits} paisa`,
    );

    return {
      paymentId,
      gatewayUrl: `${options.redirectUrl}?paymentId=${paymentId}&status=success`,
      status: 'PENDING',
    };
  }

  async verifyPayment(paymentId: string): Promise<PaymentVerificationResult> {
    appLogger.info(
      { provider: 'FakePaymentProvider', paymentId },
      `[DEV FAKE PAYMENT VERIFIED] ${paymentId}`,
    );
    return {
      paymentId,
      isSuccessful: true,
      amountMinorUnits: 50000,
      transactionReference: `TXN-FAKE-${paymentId}`,
    };
  }
}
