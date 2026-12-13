import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class SupportEventBusService {
  private readonly logger = new Logger(SupportEventBusService.name);
  private readonly listeners: ((event: unknown) => Promise<void> | void)[] = [];

  subscribe(listener: (event: unknown) => Promise<void> | void) {
    this.listeners.push(listener);
  }

  async emit(event: unknown): Promise<void> {
    const eventName =
      (event as { constructor?: { name?: string } })?.constructor?.name ?? 'UnknownEvent';
    this.logger.debug(`[SupportEventBus] Emitting ${eventName}`);
    for (const listener of this.listeners) {
      try {
        await listener(event);
      } catch (err) {
        this.logger.error(`Error in listener for ${eventName}:`, err);
      }
    }
  }
}
