import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { tenantExtension } from './prisma-tenant.extension.js';

function getExtendedClient(prismaClient: PrismaClient) {
  return prismaClient.$extends(tenantExtension);
}

export type ExtendedPrismaClient = ReturnType<typeof getExtendedClient>;

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly _extended: ExtendedPrismaClient;

  constructor() {
    super();
    this._extended = getExtendedClient(this);

    // Proxy model calls to the extended client with tenant auto-filtering
    return new Proxy(this, {
      get(target, prop, receiver) {
        if (prop === 'raw') {
          return target;
        }
        if (prop in target._extended) {
          const val = (target._extended as any)[prop];
          return typeof val === 'function' ? val.bind(target._extended) : val;
        }
        return Reflect.get(target, prop, receiver);
      },
    });
  }

  get raw(): PrismaClient {
    return this;
  }

  get extended(): ExtendedPrismaClient {
    return this._extended;
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

