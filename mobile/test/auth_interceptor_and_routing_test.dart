import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:smart_campus_mobile/core/network/api_client.dart';
import 'package:smart_campus_mobile/core/router/app_router.dart';
import 'package:smart_campus_mobile/core/storage/secure_token_storage.dart';
import 'package:smart_campus_mobile/core/tenancy/tenant_state.dart';
import 'package:smart_campus_mobile/features/auth/auth_state.dart';

class _FakeHttpAdapter implements HttpClientAdapter {
  _FakeHttpAdapter(this.handler);

  final Future<ResponseBody> Function(RequestOptions options) handler;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) => handler(options);

  @override
  void close({bool force = false}) {}
}

ResponseBody _jsonResponse(Map<String, dynamic> body, int statusCode) {
  return ResponseBody.fromString(
    jsonEncode(body),
    statusCode,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );
}

class _CountingFlutterSecureStorage extends FlutterSecureStorage {
  _CountingFlutterSecureStorage() : super();

  final Map<String, String> _backing = {};
  int readCalls = 0;

  @override
  Future<String?> read({
    required String key,
    IOSOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    MacOsOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    readCalls++;
    await Future<void>.delayed(const Duration(milliseconds: 5));
    return _backing[key];
  }

  @override
  Future<void> write({
    required String key,
    required String? value,
    IOSOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    MacOsOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    if (value == null) {
      _backing.remove(key);
    } else {
      _backing[key] = value;
    }
  }

  @override
  Future<void> delete({
    required String key,
    IOSOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    MacOsOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    _backing.remove(key);
  }

  @override
  Future<void> deleteAll({
    IOSOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    MacOsOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    _backing.clear();
  }
}

void main() {
  group('HardwareSecureTokenStorage — RAM Cache & Logout Invalidation', () {
    test('deduplicates concurrent reads and serves subsequent reads from RAM with zero extra platform reads', () async {
      final backing = _CountingFlutterSecureStorage();
      await backing.write(key: 'sc_access_token', value: 'tok-1');
      await backing.write(key: 'sc_tenant_slug', value: 'demo');
      final storage = HardwareSecureTokenStorage(backing);

      // Simulate 11 parallel requests reading token & slug concurrently
      final tokens = await Future.wait(
        List.generate(11, (_) => storage.readAccessToken()),
      );
      final slugs = await Future.wait(
        List.generate(11, (_) => storage.readTenantSlug()),
      );

      expect(tokens.every((t) => t == 'tok-1'), isTrue);
      expect(slugs.every((s) => s == 'demo'), isTrue);
      // Only 2 total platform reads (1 for access token, 1 for tenant slug) instead of 22!
      expect(backing.readCalls, 2);

      // Subsequent reads hit RAM cache with zero additional platform reads
      expect(await storage.readAccessToken(), 'tok-1');
      expect(await storage.readTenantSlug(), 'demo');
      expect(backing.readCalls, 2);
    });

    test('NEGATIVE SECURITY: clearTokens and clearAll immediately wipe RAM cache so stale tokens are never served', () async {
      final backing = _CountingFlutterSecureStorage();
      final storage = HardwareSecureTokenStorage(backing);

      await storage.writeTokens(accessToken: 'tok-live', refreshToken: 'ref-live');
      await storage.writeTenantSlug('demo');
      expect(await storage.readAccessToken(), 'tok-live');

      await storage.clearTokens();
      expect(await storage.readAccessToken(), isNull);
      expect(await storage.readRefreshToken(), isNull);
      expect(await storage.readTenantSlug(), 'demo');

      await storage.clearAll();
      expect(await storage.readTenantSlug(), isNull);
    });
  });

  group('MobileAuthInterceptor — Single-Flight 401 Refresh & Negative Cases', () {
    test('rotates expired access token once and retries request with Bearer header', () async {
      final storage = MemorySecureTokenStorage();
      await storage.writeTenantSlug('al-noor');
      await storage.writeTokens(
        accessToken: 'expired-access-token',
        refreshToken: 'valid-refresh-token',
      );

      var refreshCalls = 0;
      var protectedCalls = 0;
      var expiredTriggered = false;

      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _FakeHttpAdapter((options) async {
        expect(options.headers['X-Client-Type'], 'mobile');
        if (options.path.endsWith('/auth/refresh')) {
          refreshCalls++;
          return _jsonResponse({
            'success': true,
            'tokens': {
              'accessToken': 'fresh-access-token',
              'refreshToken': 'fresh-refresh-token',
            },
          }, 200);
        }

        protectedCalls++;
        if (options.headers['Authorization'] == 'Bearer expired-access-token') {
          return _jsonResponse({'message': 'Unauthorized'}, 401);
        }
        expect(options.headers['Authorization'], 'Bearer fresh-access-token');
        expect(options.headers['X-Tenant-Slug'], 'al-noor');
        return _jsonResponse({'ok': true}, 200);
      });

      dio.interceptors.add(
        MobileAuthInterceptor(
          dio: dio,
          storage: storage,
          localeCodeGetter: () => 'bn',
          onSessionExpired: () => expiredTriggered = true,
        ),
      );

      final res = await dio.get<Map<String, dynamic>>('/notices');
      expect(res.data?['ok'], true);
      expect(refreshCalls, 1);
      expect(protectedCalls, 2);
      expect(expiredTriggered, false);
      expect(await storage.readAccessToken(), 'fresh-access-token');
      expect(await storage.readRefreshToken(), 'fresh-refresh-token');
    });

    test('NEGATIVE: clears stored tokens and triggers session-expired when refresh fails', () async {
      final storage = MemorySecureTokenStorage();
      await storage.writeTokens(
        accessToken: 'expired-access',
        refreshToken: 'revoked-refresh',
      );

      var expiredTriggered = false;
      final dio = Dio(BaseOptions(baseUrl: 'https://api.example.com/api/v1'));
      dio.httpClientAdapter = _FakeHttpAdapter((options) async {
        return _jsonResponse({'message': 'Unauthorized'}, 401);
      });

      dio.interceptors.add(
        MobileAuthInterceptor(
          dio: dio,
          storage: storage,
          localeCodeGetter: () => 'en',
          onSessionExpired: () => expiredTriggered = true,
        ),
      );

      await expectLater(
        () => dio.get<Map<String, dynamic>>('/notices'),
        throwsA(isA<DioException>()),
      );

      expect(expiredTriggered, true);
      expect(await storage.readAccessToken(), isNull);
      expect(await storage.readRefreshToken(), isNull);
    });
  });

  group('RouteAccessPolicy — Deny-By-Default & Role Escalation Prevention', () {
    const guardianUser = AuthUser(
      id: 'u-1',
      email: 'guardian@example.edu.bd',
      fullName: 'Guardian One',
      role: 'GUARDIAN',
      tenantId: 't-1',
    );

    const teacherUser = AuthUser(
      id: 'u-2',
      email: 'teacher@example.edu.bd',
      fullName: 'Teacher One',
      role: 'TEACHER',
      tenantId: 't-1',
    );

    test('NEGATIVE: blocks protected /home route even while initializing (fail-closed)', () {
      expect(
        RouteAccessPolicy.evaluateRedirect(
          location: '/home',
          tenantInitialized: false,
          hasTenant: false,
          authStatus: AuthStatus.initializing,
          user: null,
        ),
        '/select-school',
      );
    });

    test('NEGATIVE: blocks unauthenticated access to protected routes', () {
      expect(
        RouteAccessPolicy.evaluateRedirect(
          location: '/fees',
          tenantInitialized: true,
          hasTenant: true,
          authStatus: AuthStatus.unauthenticated,
          user: null,
        ),
        '/login',
      );
    });

    test('NEGATIVE: forces unselected tenant to /select-school', () {
      expect(
        RouteAccessPolicy.evaluateRedirect(
          location: '/login',
          tenantInitialized: true,
          hasTenant: false,
          authStatus: AuthStatus.unauthenticated,
          user: null,
        ),
        '/select-school',
      );
    });

    test('NEGATIVE: prevents 2FA pending sessions from bypassing /2fa', () {
      expect(
        RouteAccessPolicy.evaluateRedirect(
          location: '/home',
          tenantInitialized: true,
          hasTenant: true,
          authStatus: AuthStatus.twoFactorRequired,
          user: null,
        ),
        '/2fa',
      );
    });

    test('NEGATIVE: blocks GUARDIAN from accessing teacher-only /qr-scan route', () {
      expect(
        RouteAccessPolicy.evaluateRedirect(
          location: '/qr-scan',
          tenantInitialized: true,
          hasTenant: true,
          authStatus: AuthStatus.authenticated,
          user: guardianUser,
        ),
        '/home',
      );
    });

    test('allows TEACHER to access /qr-scan route', () {
      expect(
        RouteAccessPolicy.evaluateRedirect(
          location: '/qr-scan',
          tenantInitialized: true,
          hasTenant: true,
          authStatus: AuthStatus.authenticated,
          user: teacherUser,
        ),
        isNull,
      );
    });

    test('NEGATIVE: rejects malformed institution slugs', () {
      for (final bad in ['../admin', 'a.b.c', 'demo;drop', '-bad', '']) {
        expect(validTenantSlugRegex.hasMatch(bad), false, reason: 'Should reject $bad');
      }
      expect(validTenantSlugRegex.hasMatch('al-noor'), true);
      expect(validTenantSlugRegex.hasMatch('demo'), true);
    });
  });
}
