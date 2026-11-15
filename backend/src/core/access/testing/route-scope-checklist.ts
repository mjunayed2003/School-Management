import { RequestMethod } from '@nestjs/common';
import 'reflect-metadata';

export interface DiscoveredIdRoute {
  controllerName: string;
  methodName: string;
  httpMethod: string;
  fullPath: string;
  routeKey: string; // e.g. 'GET /students/:id'
}

export class RouteScopeChecklist {
  private static readonly registeredScopeTests = new Set<string>();

  static registerScopeTest(routeKey: string): void {
    this.registeredScopeTests.add(this.normalizeRouteKey(routeKey));
  }

  static isTestRegistered(routeKey: string): boolean {
    return this.registeredScopeTests.has(this.normalizeRouteKey(routeKey));
  }

  static getRegisteredTests(): Set<string> {
    return new Set(this.registeredScopeTests);
  }

  static clear(): void {
    this.registeredScopeTests.clear();
  }

  static normalizeRouteKey(key: string): string {
    const [method, ...pathParts] = key.trim().split(/\s+/);
    let path = pathParts.join(' ').trim();
    if (!path.startsWith('/')) {
      path = `/${path}`;
    }
    // Remove duplicate slashes
    path = path.replace(/\/+/g, '/');
    return `${(method ?? 'GET').toUpperCase()} ${path}`;
  }

  /**
   * Scans controllers for route endpoints containing an :id or parameter component.
   */
  static scanControllersForIdRoutes(controllers: any[]): DiscoveredIdRoute[] {
    const discovered: DiscoveredIdRoute[] = [];

    const HTTP_METHODS: Record<number, string> = {
      [RequestMethod.GET]: 'GET',
      [RequestMethod.POST]: 'POST',
      [RequestMethod.PUT]: 'PUT',
      [RequestMethod.DELETE]: 'DELETE',
      [RequestMethod.PATCH]: 'PATCH',
      [RequestMethod.ALL]: 'ALL',
      [RequestMethod.OPTIONS]: 'OPTIONS',
      [RequestMethod.HEAD]: 'HEAD',
    };

    for (const controller of controllers) {
      const controllerPath: string = Reflect.getMetadata('path', controller) ?? '';
      const prototype = controller.prototype;

      const propertyNames = Object.getOwnPropertyNames(prototype);

      for (const propertyName of propertyNames) {
        if (propertyName === 'constructor') continue;

        const methodTarget = prototype[propertyName];
        if (typeof methodTarget !== 'function') continue;

        const routePath: string | undefined = Reflect.getMetadata('path', methodTarget);
        const requestMethodNum: number | undefined = Reflect.getMetadata('method', methodTarget);

        if (routePath !== undefined && requestMethodNum !== undefined) {
          const httpMethod = HTTP_METHODS[requestMethodNum] ?? 'GET';

          // Combine controllerPath and routePath
          let combinedPath = `/${controllerPath}/${routePath}`.replace(/\/+/g, '/');
          if (combinedPath.length > 1 && combinedPath.endsWith('/')) {
            combinedPath = combinedPath.slice(0, -1);
          }

          // Check if path contains an :id or parameter
          if (/:[a-zA-Z0-9_]+/.test(combinedPath)) {
            const routeKey = this.normalizeRouteKey(`${httpMethod} ${combinedPath}`);
            discovered.push({
              controllerName: controller.name,
              methodName: propertyName,
              httpMethod,
              fullPath: combinedPath,
              routeKey,
            });
          }
        }
      }
    }

    return discovered;
  }
}
