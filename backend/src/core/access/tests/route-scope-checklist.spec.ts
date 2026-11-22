import { Controller, Delete, Get, Param } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccessService } from '../access.service.js';
import { StudentExampleController } from '../example/student-example.controller.js';
import { StudentAccessPolicy } from '../example/student-example.policy.js';
import { StudentExampleService } from '../example/student-example.service.js';
import type { StudentResource, StudentScopeProvider } from '../example/student-example.types.js';
import { RouteScopeChecklist } from '../testing/route-scope-checklist.js';
import { assertRouteAccessMatrix } from '../testing/route-scope-test-helper.js';

// Dummy controller to verify that unregistered routes fail the checklist test
@Controller('unsafe-items')
class DummyUnregisteredController {
  @Get(':id')
  getItem(@Param('id') id: string) {
    return { id };
  }

  @Delete(':id')
  deleteItem(@Param('id') id: string) {
    return { id };
  }
}

@Controller('auth/sessions')
class DummyAuthController {
  @Delete(':id')
  deleteSession(@Param('id') id: string) {
    return { id };
  }
}

describe('RouteScopeChecklist and assertRouteAccessMatrix', () => {
  let accessService: AccessService;
  let mockScopeProvider: StudentScopeProvider;
  let studentPolicy: StudentAccessPolicy;
  let studentService: StudentExampleService;

  const student1: StudentResource = {
    id: 'student-child-1',
    tenantId: 'tenant-1111-1111-1111-111111111111',
    fullName: 'Rahim Ahmed',
    userId: 'student-user-1',
    guardianUserIds: ['guardian-user-1'],
    classId: 'class-10',
    sectionId: 'section-10A',
    status: 'ACTIVE',
  };

  const student2: StudentResource = {
    id: 'student-child-2',
    tenantId: 'tenant-1111-1111-1111-111111111111',
    fullName: 'Karim Ahmed',
    userId: 'student-user-2',
    guardianUserIds: ['guardian-user-2'],
    classId: 'class-10',
    sectionId: 'section-10B',
    status: 'ACTIVE',
  };

  beforeEach(() => {
    RouteScopeChecklist.clear();

    accessService = new AccessService();
    mockScopeProvider = {
      getLinkedStudentIdsForGuardian: vi
        .fn()
        .mockImplementation(async (_tenantId, guardianUserId) => {
          if (guardianUserId === 'guardian-user-1') return ['student-child-1'];
          if (guardianUserId === 'guardian-user-2') return ['student-child-2'];
          return [];
        }),
      getAssignedClassIdsForTeacher: vi.fn().mockResolvedValue(['class-10']),
      getAssignedSectionIdForClassTeacher: vi.fn().mockResolvedValue('section-10A'),
      getStudentIdForUser: vi.fn().mockImplementation(async (_tenantId, studentUserId) => {
        if (studentUserId === 'student-user-1') return 'student-child-1';
        return null;
      }),
    };

    studentPolicy = new StudentAccessPolicy(mockScopeProvider);
    accessService.registerPolicy(studentPolicy);

    studentService = new StudentExampleService(accessService);
    studentService.seedStudent(student1);
    studentService.seedStudent(student2);
  });

  describe('Route Scanner', () => {
    it('scans controllers and extracts routes with :id parameters', () => {
      const routes = RouteScopeChecklist.scanControllersForIdRoutes([
        StudentExampleController,
        DummyAuthController,
      ]);

      const routeKeys = routes.map((r) => r.routeKey);

      expect(routeKeys).toContain('GET /students/:id');
      expect(routeKeys).toContain('DELETE /students/:id');
      expect(routeKeys).toContain('DELETE /auth/sessions/:id');
    });

    it('ignores routes that do not contain route parameters', () => {
      const routes = RouteScopeChecklist.scanControllersForIdRoutes([StudentExampleController]);
      const routeKeys = routes.map((r) => r.routeKey);

      expect(routeKeys).not.toContain('GET /students');
    });
  });

  describe('assertRouteAccessMatrix helper', () => {
    it('verifies the 3-way matrix (other tenant, wrong scope -> 404, no permission) and registers the route', async () => {
      const mockReq = {
        tenantId: 'tenant-1111-1111-1111-111111111111',
        userId: 'guardian-user-1',
        role: 'GUARDIAN',
      };

      await assertRouteAccessMatrix({
        routeName: 'GET /students/:id',
        executeAsOtherTenant: async () => {
          // Cross-tenant attempt
          return studentService.getStudentById(
            { tenantId: 'tenant-2222-2222-2222-222222222222', userId: 'user-b', role: 'STUDENT' },
            'student-child-1',
          );
        },
        executeAsSameTenantWrongScope: async () => {
          // Guardian accessing an unlinked child -> MUST return 404
          return studentService.getStudentById(mockReq, 'student-child-2');
        },
        executeAsNoPermission: async () => {
          // Librarian accessing student personal info
          return studentService.getStudentById(
            { tenantId: 'tenant-1111-1111-1111-111111111111', userId: 'lib-1', role: 'LIBRARIAN' },
            'student-child-1',
          );
        },
      });

      expect(RouteScopeChecklist.isTestRegistered('GET /students/:id')).toBe(true);
    });

    it('fails if same-tenant wrong-scope returns 403 instead of 404', async () => {
      const { ForbiddenException } = await import('@nestjs/common');

      await expect(
        assertRouteAccessMatrix({
          routeName: 'GET /leaky-resource/:id',
          executeAsOtherTenant: async () => {
            throw new ForbiddenException('Cross tenant denied');
          },
          executeAsSameTenantWrongScope: async () => {
            // Unsafe: throwing 403 allows IDOR existence enumeration!
            throw new ForbiddenException('You do not own this');
          },
          executeAsNoPermission: async () => {
            throw new ForbiddenException('No permission');
          },
        }),
      ).rejects.toThrow();

      // Route should NOT be registered because the test failed
      expect(RouteScopeChecklist.isTestRegistered('GET /leaky-resource/:id')).toBe(false);
    });
  });

  describe('Automated Route Scope Coverage Checklist', () => {
    it('fails when an endpoint with :id parameter lacks an assertRouteAccessMatrix test', () => {
      // Dummy controller has 2 unregistered routes with :id
      const idRoutes = RouteScopeChecklist.scanControllersForIdRoutes([
        DummyUnregisteredController,
      ]);

      const unregisteredRoutes: string[] = [];
      for (const route of idRoutes) {
        if (!RouteScopeChecklist.isTestRegistered(route.routeKey)) {
          unregisteredRoutes.push(route.routeKey);
        }
      }

      expect(unregisteredRoutes).toEqual(['GET /unsafe-items/:id', 'DELETE /unsafe-items/:id']);
    });

    it('passes when all registered :id resource endpoints have executed assertRouteAccessMatrix', async () => {
      // 1. Verify GET /students/:id
      await assertRouteAccessMatrix({
        routeName: 'GET /students/:id',
        executeAsOtherTenant: async () => {
          return studentService.getStudentById(
            { tenantId: 'tenant-diff', userId: 'user-diff', role: 'ADMIN' },
            'student-child-1',
          );
        },
        executeAsSameTenantWrongScope: async () => {
          return studentService.getStudentById(
            {
              tenantId: 'tenant-1111-1111-1111-111111111111',
              userId: 'guardian-user-1',
              role: 'GUARDIAN',
            },
            'student-child-2',
          );
        },
        executeAsNoPermission: async () => {
          return studentService.getStudentById(
            { tenantId: 'tenant-1111-1111-1111-111111111111', userId: 'lib-1', role: 'LIBRARIAN' },
            'student-child-1',
          );
        },
      });

      // 2. Verify DELETE /students/:id
      await assertRouteAccessMatrix({
        routeName: 'DELETE /students/:id',
        executeAsOtherTenant: async () => {
          return studentService.deleteStudent(
            { tenantId: 'tenant-diff', userId: 'user-diff', role: 'ADMIN' },
            'student-child-1',
          );
        },
        executeAsSameTenantWrongScope: async () => {
          return studentService.deleteStudent(
            {
              tenantId: 'tenant-1111-1111-1111-111111111111',
              userId: 'guardian-user-1',
              role: 'GUARDIAN',
            },
            'student-child-2',
          );
        },
        executeAsNoPermission: async () => {
          return studentService.deleteStudent(
            {
              tenantId: 'tenant-1111-1111-1111-111111111111',
              userId: 'student-user-1',
              role: 'STUDENT',
            },
            'student-child-1',
          );
        },
      });

      // Scan controllers to verify that all :id routes in StudentExampleController are covered
      const idRoutes = RouteScopeChecklist.scanControllersForIdRoutes([StudentExampleController]);

      const missingTests: string[] = [];
      for (const route of idRoutes) {
        if (!RouteScopeChecklist.isTestRegistered(route.routeKey)) {
          missingTests.push(`${route.routeKey} (in ${route.controllerName}.${route.methodName})`);
        }
      }

      expect(missingTests).toHaveLength(0);
    });
  });
});
