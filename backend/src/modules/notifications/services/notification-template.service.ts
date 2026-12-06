import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { NotificationChannel } from '../notifications.types.js';

const VARIABLE_REGEX = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
const PROHIBITED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface CreateTemplateInput {
  code: string;
  language?: string | undefined;
  channel?: NotificationChannel | undefined;
  title?: string | undefined;
  body: string;
  allowedVariables: string[];
}

export interface RenderedTemplate {
  body: string;
  title?: string | null;
  code: string;
  language: string;
  version: number;
}

@Injectable()
export class NotificationTemplateService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Creates a new versioned template for a tenant.
   * If a version already exists for (code, language), auto-increments to next version.
   */
  async createTemplate(
    tenantId: string,
    input: CreateTemplateInput,
    principal?: AuthenticatedPrincipal,
  ) {
    const code = input.code.trim().toUpperCase();
    const language = (input.language || 'bn').toLowerCase();
    const channel = input.channel || 'SMS';

    // 1. Validate whitelist and syntax
    this.assertValidTemplateDefinition(input.body, input.allowedVariables);

    return this.tenantDb.run(tenantId, async (tx) => {
      // Find latest version
      const latest = await tx.notificationTemplate.findFirst({
        where: { tenantId, code, language, deletedAt: null },
        orderBy: { version: 'desc' },
      });

      const nextVersion = latest ? latest.version + 1 : 1;

      const created = await tx.notificationTemplate.create({
        data: {
          tenantId,
          code,
          language,
          version: nextVersion,
          channel,
          title: input.title?.trim() || null,
          body: input.body,
          allowedVariables: input.allowedVariables,
          isActive: true,
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          action: 'NOTIFICATION_TEMPLATE_CREATED',
          entityType: 'NotificationTemplate',
          entityId: created.id,
          userId: principal.userId,
          actorRole: principal.role,
          newValues: { code, language, version: nextVersion },
        });
      }

      return created;
    });
  }

  /**
   * Lists active notification templates for a tenant.
   */
  async listTemplates(tenantId: string, limit = 50) {
    const safeLimit = Math.min(50, Math.max(1, limit));
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.notificationTemplate.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: safeLimit,
      });
    });
  }

  /**
   * Retrieves an active template by code and language.
   */
  async getTemplate(tenantId: string, code: string, language = 'bn', version?: number) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.NotificationTemplateWhereInput = {
        tenantId,
        code: code.trim().toUpperCase(),
        language: language.toLowerCase(),
        deletedAt: null,
      };

      if (version) {
        where.version = version;
      } else {
        where.isActive = true;
      }

      const template = await tx.notificationTemplate.findFirst({
        where,
        orderBy: { version: 'desc' },
      });

      if (!template) {
        throw new NotFoundException(
          `Notification template '${code}' (language: ${language}) not found for this tenant`,
        );
      }

      return template;
    });
  }

  /**
   * Deterministically renders a template with strict whitelist validation.
   * Eliminates prototype pollution, arbitrary code injection, and unwhitelisted variable misuse.
   */
  renderTemplate(
    template: {
      body: string;
      title?: string | null;
      code: string;
      language: string;
      version: number;
      allowedVariables: unknown;
    },
    variables: Record<string, string | number>,
  ): RenderedTemplate {
    const rawAllowed = Array.isArray(template.allowedVariables)
      ? (template.allowedVariables as string[])
      : [];
    const whitelist = new Set<string>(rawAllowed);

    // 1. Guard against prototype pollution and unwhitelisted keys
    const keysToCheck = new Set([
      ...Object.keys(variables),
      ...Object.getOwnPropertyNames(variables),
    ]);
    if (Object.prototype.hasOwnProperty.call(variables, '__proto__')) {
      keysToCheck.add('__proto__');
    }

    for (const key of keysToCheck) {
      if (PROHIBITED_KEYS.has(key)) {
        throw new BadRequestException(`Security violation: Prohibited variable name '${key}'`);
      }
      if (!whitelist.has(key)) {
        throw new BadRequestException(
          `Security violation: Variable '${key}' is not allowed in template '${template.code}' (allowed: ${Array.from(whitelist).join(', ')})`,
        );
      }
    }

    // 2. Validate all variables used in template body exist in provided payload
    const bodyMatches = Array.from(template.body.matchAll(VARIABLE_REGEX));
    for (const match of bodyMatches) {
      const varName = match[1]!;
      if (!whitelist.has(varName)) {
        throw new BadRequestException(
          `Template contains variable '{{${varName}}}' which is not in the allowedVariables list`,
        );
      }
      if (variables[varName] === undefined || variables[varName] === null) {
        throw new BadRequestException(
          `Missing required template variable '${varName}' for template '${template.code}'`,
        );
      }
    }

    // 3. Render body
    const renderedBody = template.body.replace(VARIABLE_REGEX, (_, varName: string) => {
      const val = variables[varName];
      return String(val ?? '');
    });

    // 4. Render title (if present)
    let renderedTitle: string | null = template.title ?? null;
    if (renderedTitle) {
      renderedTitle = renderedTitle.replace(VARIABLE_REGEX, (_, varName: string) => {
        const val = variables[varName];
        return String(val ?? '');
      });
    }

    return {
      body: renderedBody,
      title: renderedTitle,
      code: template.code,
      language: template.language,
      version: template.version,
    };
  }

  /**
   * Asserts that template text and allowed variables list are consistent.
   */
  private assertValidTemplateDefinition(body: string, allowedVariables: string[]): void {
    if (!body || body.trim().length === 0) {
      throw new BadRequestException('Template body cannot be empty');
    }

    const whitelist = new Set(allowedVariables);
    const matches = Array.from(body.matchAll(VARIABLE_REGEX));

    for (const match of matches) {
      const varName = match[1]!;
      if (PROHIBITED_KEYS.has(varName)) {
        throw new BadRequestException(`Prohibited variable name '${varName}' in template body`);
      }
      if (!whitelist.has(varName)) {
        throw new BadRequestException(
          `Variable '{{${varName}}}' found in template body is missing from allowedVariables list`,
        );
      }
    }
  }
}
