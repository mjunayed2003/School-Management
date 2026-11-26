import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Queue, Worker, type Job } from 'bullmq';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import {
  createBullMqRedisOptions,
  createThrottledLogger,
  RedisService,
} from '../../../core/security/redis.service.js';
import type { NotificationChannel } from '../notifications.types.js';
import type { EmailProvider } from '../providers/email-provider.interface.js';
import type { SmsProvider } from '../providers/sms-provider.interface.js';
import { SmsWalletService } from './sms-wallet.service.js';

export interface DispatchJobData {
  notificationLogId: string;
  tenantId: string;
  channel: NotificationChannel;
  recipient: string;
  message: string;
  isMasking: boolean;
  senderId?: string | undefined;
  costPoisha: number;
  segmentCount: number;
  idempotencyKey: string;
}

@Injectable()
export class NotificationQueueService implements OnModuleInit, OnModuleDestroy {
  private queue: Queue<DispatchJobData> | null = null;
  private worker: Worker<DispatchJobData> | null = null;
  private readonly queueName = 'notifications_dispatch';

  constructor(
    @Inject(ConfigService)
    private readonly config: ConfigService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(SmsWalletService)
    private readonly walletService: SmsWalletService,
    @Inject(RedisService)
    private readonly redisService: RedisService,
    @Inject('SmsProvider')
    private readonly smsProvider: SmsProvider,
    @Inject('EmailProvider')
    private readonly emailProvider: EmailProvider,
  ) {}

  onModuleInit(): void {
    if (this.config.get('isTest')) {
      return;
    }
    const rawRedisUrl = this.config.get('redisUrl').unwrap();

    try {
      const connectionOptions = createBullMqRedisOptions(rawRedisUrl);
      const logQueueError = createThrottledLogger('NotificationQueueService');
      const logWorkerError = createThrottledLogger('NotificationQueueService');

      this.queue = new Queue<DispatchJobData>(this.queueName, {
        connection: connectionOptions,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
          removeOnComplete: { count: 1000 },
          removeOnFail: false, // DLQ: Keep failed jobs for manual triage
        },
      });

      this.queue.on('error', (err) => {
        logQueueError(err, 'Queue Redis connection error');
      });

      this.worker = new Worker<DispatchJobData>(
        this.queueName,
        async (job: Job<DispatchJobData>) => {
          await this.processDispatchJob(job.data);
        },
        {
          connection: connectionOptions,
          concurrency: 5,
        },
      );

      this.worker.on('error', (err) => {
        logWorkerError(err, 'Worker Redis connection error');
      });

      this.worker.on('failed', async (job, err) => {
        appLogger.error(
          {
            jobId: job?.id,
            err: err.message,
            attempts: job?.attemptsMade,
          },
          '[NotificationQueueService] Job dispatch failed',
        );

        if (job && job.attemptsMade >= (job.opts.attempts ?? 3)) {
          // Dead-Letter Handling: Max attempts exhausted, refund wallet credit
          await this.handleDeadLetter(job.data, err.message);
        }
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      appLogger.warn(
        { err: msg },
        '[NotificationQueueService] Redis queue offline; falling back to direct mode',
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
    }
    if (this.queue) {
      await this.queue.close();
    }
  }

  /**
   * Enqueues a notification for asynchronous background dispatch.
   * If Redis is unavailable or in synchronous test mode, processes immediately.
   */
  async enqueueDispatch(data: DispatchJobData): Promise<void> {
    if (this.queue && !this.config.get('isTest')) {
      try {
        await this.queue.add('dispatch_notification', data, {
          jobId: data.idempotencyKey, // BullMQ deduplication by idempotencyKey
        });
        return;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        appLogger.warn(
          { err: msg, idempotencyKey: data.idempotencyKey },
          '[NotificationQueueService] Enqueue failed; executing synchronously',
        );
      }
    }

    // Direct synchronous execution fallback (for unit tests and offline dev)
    await this.processDispatchJob(data);
  }

  /**
   * Core worker processing logic.
   * Idempotency guarantees:
   * 1. Checks existing log status; if already SENT or DELIVERED, skips sending.
   * 2. Deducts wallet credit using idempotencyKey (ledger unique constraint).
   * 3. Sends through provider adapter.
   * 4. Updates log record.
   */
  async processDispatchJob(data: DispatchJobData): Promise<void> {
    const { tenantId, notificationLogId, idempotencyKey, channel, recipient, message } = data;

    await this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify log status to prevent double-send
      const log = await tx.notificationLog.findFirst({
        where: { tenantId, id: notificationLogId },
      });

      if (!log) {
        appLogger.warn({ notificationLogId }, 'NotificationLog record not found');
        return;
      }

      if (log.status === 'SENT' || log.status === 'DELIVERED') {
        appLogger.info({ idempotencyKey }, 'Message already dispatched; skipping');
        return;
      }

      // 2. Atomic Wallet Deduction with Idempotency Key
      if (channel === 'SMS') {
        await this.walletService.deductCredit(
          tenantId,
          data.costPoisha,
          {
            idempotencyKey,
            referenceId: notificationLogId,
            description: `SMS to ${recipient.substring(0, 5)}**** (${data.segmentCount} segments)`,
          },
          tx,
        );
      }

      // 3. Mark SENDING
      await tx.notificationLog.update({
        where: { tenantId_id: { tenantId, id: notificationLogId } },
        data: { status: 'SENDING' },
      });
    });

    // 4. Provider Dispatch (outside database transaction to prevent locking)
    try {
      if (channel === 'SMS') {
        const sendResult = await this.smsProvider.sendSms({
          recipient,
          message,
          senderId: data.senderId,
          isMasking: data.isMasking,
          idempotencyKey,
        });

        await this.tenantDb.run(tenantId, async (tx) => {
          await tx.notificationLog.update({
            where: { tenantId_id: { tenantId, id: notificationLogId } },
            data: {
              status: sendResult.status,
              providerMessageId: sendResult.providerMessageId,
              provider: this.smsProvider.providerName,
            },
          });
        });
      } else {
        const emailResult = await this.emailProvider.sendEmail({
          recipient,
          subject: data.senderId || 'Notification',
          body: message,
          idempotencyKey,
        });

        await this.tenantDb.run(tenantId, async (tx) => {
          await tx.notificationLog.update({
            where: { tenantId_id: { tenantId, id: notificationLogId } },
            data: {
              status: emailResult.status === 'SENT' ? 'SENT' : 'FAILED',
              providerMessageId: emailResult.providerMessageId,
              provider: this.emailProvider.providerName,
            },
          });
        });
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      appLogger.error(
        { err: errorMsg, notificationLogId },
        '[NotificationQueueService] Provider dispatch threw error',
      );
      throw err; // Trigger BullMQ retry
    }
  }

  /**
   * Dead-Letter Handler: Executed when a message permanently fails after all retries.
   * Marks log as FAILED and refunds debited wallet credit.
   */
  async handleDeadLetter(data: DispatchJobData, errorMessage: string): Promise<void> {
    const { tenantId, notificationLogId, idempotencyKey, channel, costPoisha } = data;

    await this.tenantDb.run(tenantId, async (tx) => {
      // 1. Mark status FAILED
      await tx.notificationLog.updateMany({
        where: { tenantId, id: notificationLogId },
        data: {
          status: 'FAILED',
          errorMessage: `Permanent failure: ${errorMessage}`,
        },
      });

      // 2. Refund wallet credit if previously debited
      if (channel === 'SMS' && costPoisha > 0) {
        await this.walletService.refundCredit(
          tenantId,
          costPoisha,
          {
            idempotencyKey: `refund:${idempotencyKey}`,
            referenceId: notificationLogId,
            reason: `Exhausted retries: ${errorMessage}`,
          },
          tx,
        );
      }
    });
  }
}
