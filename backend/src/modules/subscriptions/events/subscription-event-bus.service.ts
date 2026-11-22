import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class SubscriptionEventBusService {
  private readonly logger = new Logger(SubscriptionEventBusService.name);
  private readonly listeners: ((event: unknown) => Promise<void> | void)[] = [];

  subscribe(listener: (event: unknown) => Promise<void> | void) {
    this.listeners.push(listener);
  }

  async emit(event: unknown): Promise<void> {
    const eventName = (event as { constructor?: { name?: string } })?.constructor?.name ?? 'UnknownEvent';
    this.logger.debug(`[SubscriptionEventBus] Emitting ${eventName}`);
    for (const listener of this.listeners) {
      try {
        await listener(event);
      } catch (err) {
        this.logger.error(`Error in listener for ${eventName}:`, err);
      }
    }
  }
}
