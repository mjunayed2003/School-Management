import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { RESTRICTED_FIELDS } from '../integrations-api.constants.js';

function stripRestrictedData(data: any): any {
  if (data === null || data === undefined) {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map((item) => stripRestrictedData(item));
  }

  if (typeof data === 'object') {
    const sanitized: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (RESTRICTED_FIELDS.includes(key as any)) {
        continue;
      }
      sanitized[key] = stripRestrictedData(value);
    }
    return sanitized;
  }

  return data;
}

@Injectable()
export class RestrictedDataInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const isApiKeyRequest = request.user?.type === 'API_KEY';

    return next.handle().pipe(
      map((response) => {
        if (!isApiKeyRequest || !response) {
          return response;
        }

        // Deep scrub of any restricted fields
        return stripRestrictedData(response);
      }),
    );
  }
}
