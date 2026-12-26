import 'dart:async';
import 'dart:collection';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';
import '../config/app_config.dart';
import '../l10n/app_strings.dart';
import '../storage/secure_token_storage.dart';
import 'api_exception.dart';

typedef SessionExpiredCallback = void Function();

/// Single-flight queued interceptor that:
/// 1. Attaches `X-Client-Type: mobile`, `X-Tenant-Slug`, `Accept-Language`, `X-Request-Id`,
///    and `Authorization: Bearer <accessToken>` on every request.
/// 2. Handles `401 Unauthorized` with a strict mutex so concurrent failing requests
///    trigger ONLY ONE `POST /auth/refresh` token rotation (preventing refresh-token
///    reuse revocation!).
/// 3. Clears stored tokens and notifies [onSessionExpired] if rotation fails.
///
/// NOTE: A plain [Interceptor] (NOT `QueuedInterceptor`) is used on purpose so
/// concurrent requests (dashboard fan-out) run in parallel instead of being
/// serialized one-by-one. Refresh-token rotation stays single-flight through
/// [_refreshCompleter], so rotating refresh tokens are never replayed.
class MobileAuthInterceptor extends Interceptor {
  MobileAuthInterceptor({
    required this.dio,
    required this.storage,
    required this.localeCodeGetter,
    this.onSessionExpired,
  });

  final Dio dio;
  final SecureTokenStorage storage;
  final String Function() localeCodeGetter;
  final SessionExpiredCallback? onSessionExpired;
  final Uuid _uuid = const Uuid();

  Completer<String?>? _refreshCompleter;

  static const Set<String> _skipRefreshPaths = {
    '/auth/login',
    '/auth/demo-login',
    '/auth/2fa/verify',
    '/auth/refresh',
    '/auth/logout',
    '/auth/password-reset/request',
    '/auth/password-reset/verify-otp',
    '/auth/password-reset/confirm',
  };

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    options.headers['X-Client-Type'] = 'mobile';
    options.headers['Accept'] = 'application/json';
    options.headers['Accept-Language'] = localeCodeGetter();
    options.headers['X-Request-Id'] ??= _uuid.v4();

    final needsSlug = options.headers['X-Tenant-Slug'] == null;
    final needsAuth = options.headers['Authorization'] == null;

    if (needsSlug && needsAuth) {
      final results = await Future.wait<String?>([
        storage.readTenantSlug(),
        storage.readAccessToken(),
      ]);
      final slug = results[0];
      final token = results[1];
      if (slug != null && slug.isNotEmpty) {
        options.headers['X-Tenant-Slug'] = slug;
      }
      if (token != null && token.isNotEmpty) {
        options.headers['Authorization'] = 'Bearer $token';
      }
    } else if (needsSlug) {
      final slug = await storage.readTenantSlug();
      if (slug != null && slug.isNotEmpty) {
        options.headers['X-Tenant-Slug'] = slug;
      }
    } else if (needsAuth) {
      final token = await storage.readAccessToken();
      if (token != null && token.isNotEmpty) {
        options.headers['Authorization'] = 'Bearer $token';
      }
    }

    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final status = err.response?.statusCode;
    final reqOptions = err.requestOptions;
    final alreadyRetried = reqOptions.extra['__sc_retried'] == true;
    final isAuthEndpoint = _skipRefreshPaths.any(
      (p) => reqOptions.path.endsWith(p),
    );

    if (status != 401 || alreadyRetried || isAuthEndpoint) {
      handler.next(err);
      return;
    }

    final newAccessToken = await _rotateTokensOnce();
    if (newAccessToken == null || newAccessToken.isEmpty) {
      await storage.clearTokens();
      onSessionExpired?.call();
      handler.next(err);
      return;
    }

    try {
      final retryHeaders = Map<String, dynamic>.from(reqOptions.headers)
        ..['Authorization'] = 'Bearer $newAccessToken';
      final retryResponse = await dio.fetch<dynamic>(
        reqOptions.copyWith(
          headers: retryHeaders,
          extra: {...reqOptions.extra, '__sc_retried': true},
        ),
      );
      handler.resolve(retryResponse);
    } on DioException catch (retryErr) {
      handler.next(retryErr);
    }
  }

  Future<String?> _rotateTokensOnce() async {
    if (_refreshCompleter != null) {
      return _refreshCompleter!.future;
    }

    final completer = Completer<String?>();
    _refreshCompleter = completer;

    try {
      final refreshToken = await storage.readRefreshToken();
      if (refreshToken == null || refreshToken.isEmpty) {
        completer.complete(null);
        return null;
      }

      // Use an isolated Dio instance to avoid re-entering this interceptor.
      final refreshDio = Dio(
        BaseOptions(
          baseUrl: dio.options.baseUrl,
          connectTimeout: const Duration(seconds: 15),
          receiveTimeout: const Duration(seconds: 20),
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-Client-Type': 'mobile',
            'X-Request-Id': _uuid.v4(),
          },
        ),
      );
      if (dio.httpClientAdapter.runtimeType.toString() != 'IOHttpClientAdapter') {
        refreshDio.httpClientAdapter = dio.httpClientAdapter;
      }

      final response = await refreshDio.post<Map<String, dynamic>>(
        '/auth/refresh',
        data: {'refreshToken': refreshToken},
      );

      final tokens = response.data?['tokens'];
      if (tokens is Map<String, dynamic>) {
        final nextAccess = tokens['accessToken'] as String?;
        final nextRefresh = tokens['refreshToken'] as String?;
        if (nextAccess != null &&
            nextAccess.isNotEmpty &&
            nextRefresh != null &&
            nextRefresh.isNotEmpty) {
          await storage.writeTokens(
            accessToken: nextAccess,
            refreshToken: nextRefresh,
          );
          completer.complete(nextAccess);
          return nextAccess;
        }
      }

      completer.complete(null);
      return null;
    } catch (_) {
      completer.complete(null);
      return null;
    } finally {
      _refreshCompleter = null;
    }
  }
}

class _CachedGetEntry {
  _CachedGetEntry({
    required this.normalizedPath,
    required this.data,
    required this.storedAt,
  });

  final String normalizedPath;
  final Map<String, dynamic> data;
  final DateTime storedAt;
}

/// Centralized API client wrapping [Dio] with:
/// - **Event-driven in-memory GET cache** (strictly in Dart RAM heap, NEVER persisted to disk):
///   Once a safe GET endpoint is loaded, subsequent reads return cached data with ZERO
///   redundant HTTP calls until a mutation (`POST`/`PUT`/`PATCH`/`DELETE`), a real-time
///   Socket.IO event, an explicit `forceRefresh: true`, branch/tenant switch, or logout occurs.
/// - **In-flight GET deduplication**: Concurrent identical GET calls share one network request.
/// - **Strict Security Exclusions**: Auth, sessions, audit, PII reveal, PDF/exports, and
///   encrypted welfare/clinical/board-registration endpoints are NEVER cached.
class ApiClient {
  ApiClient(this.dio);

  final Dio dio;

  static const int _maxCacheEntries = 300;

  // LinkedHashMap preserves insertion order for deterministic FIFO/LRU eviction.
  final LinkedHashMap<String, _CachedGetEntry> _responseCache =
      LinkedHashMap<String, _CachedGetEntry>();
  final Map<String, Future<Map<String, dynamic>>> _inFlightGets = {};

  /// Tenant + User + Branch scope prefix so switching tenant/user/branch
  /// can never serve another context's cached payload.
  String _cacheScope = 'anon';

  static const List<String> _nonCacheablePathSegments = [
    '/auth/',
    '/sessions',
    '/audit',
    '/public/',
    '/pdf',
    '/download',
    '/export',
    '/reveal',
    'pii',
    'qr-token',
  ];

  static final RegExp _sensitiveClinicalOrBoardPattern = RegExp(
    r'/(?:discipline/[^/?]+|health-records(?:/|$)|health/students/|counseling(?:/|$)|form-fillup/board-registrations/|form-fillup/export/)',
    caseSensitive: false,
  );

  static const Map<String, List<String>> _relatedMutationInvalidations = {
    'academic-structure': [
      'fee-structure',
      'students',
      'exams',
      'promotion',
      'attendance',
      'reporting/dashboard-overview',
    ],
    'attendance': ['attendance', 'hr', 'reporting/dashboard-overview'],
    'certificates': ['students', 'promotion'],
    'branding': ['cms', 'tenants'],
    'inventory': ['assets'],
    'assets': ['inventory'],
    'students': [
      'fee-structure',
      'certificates',
      'admissions',
      'attendance',
      'reporting/dashboard-overview',
    ],
    'admissions': ['students', 'reporting/dashboard-overview'],
    'notices': ['notifications', 'reporting/dashboard-overview'],
    'notifications': ['notices', 'reporting/dashboard-overview'],
    'finance': ['billing'],
    'hr': ['teachers', 'attendance', 'reporting/dashboard-overview'],
    'teachers': ['hr', 'reporting/dashboard-overview'],
    'exams': ['reporting/dashboard-overview'],
    'branches': ['reporting/dashboard-overview'],
  };

  /// Updates the active tenant/user/branch scope. If the scope changes, all
  /// cached entries and in-flight trackers are immediately wiped.
  void setCacheScope(String scope) {
    final normalized = scope.trim().isEmpty ? 'anon' : scope.trim();
    if (_cacheScope != normalized) {
      _cacheScope = normalized;
      clearCache();
    }
  }

  /// Clears all cached entries or only entries matching [pathPrefix].
  void clearCache([String? pathPrefix]) {
    if (pathPrefix == null || pathPrefix.trim().isEmpty) {
      _responseCache.clear();
      _inFlightGets.clear();
      return;
    }

    final normalizedPrefix = _normalizePath(pathPrefix).toLowerCase();
    final keysToRemove = <String>[];
    for (final entry in _responseCache.entries) {
      if (entry.value.normalizedPath.toLowerCase().startsWith(
        normalizedPrefix,
      )) {
        keysToRemove.add(entry.key);
      }
    }
    for (final k in keysToRemove) {
      _responseCache.remove(k);
    }
  }

  /// Invalidates cached endpoints impacted by a real-time Socket.IO event category.
  void invalidateForRealtimeCategory(String category) {
    final normalized = category.trim().toUpperCase();
    clearCache('/notifications/realtime/feed');
    clearCache('/reporting/dashboard-overview');
    switch (normalized) {
      case 'NOTICE':
        clearCache('/notices');
      case 'ATTENDANCE':
        clearCache('/attendance');
      case 'LEAVE':
      case 'SWAP':
        clearCache('/attendance');
        clearCache('/hr');
      case 'FINANCE':
        clearCache('/finance');
        clearCache('/billing');
      case 'EXAM':
        clearCache('/exams');
      default:
        break;
    }
  }

  /// Synchronously peeks cached data for [path] + [queryParameters] without
  /// issuing any network request. Returns `null` if not cached or non-cacheable.
  Map<String, dynamic>? peekCachedJson(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) {
    final canonicalUrl = _canonicalUrl(path, queryParameters);
    if (!_isCacheableGet(canonicalUrl)) return null;
    final key = _buildCacheKey(canonicalUrl);
    return _responseCache[key]?.data;
  }

  /// Returns the number of entries currently in RAM cache (useful for diagnostics/tests).
  int get cachedEntryCount => _responseCache.length;

  static String _normalizePath(String path) {
    var clean = path.trim();
    if (!clean.startsWith('/')) clean = '/$clean';
    if (clean.startsWith('/api/v1/')) {
      clean = clean.substring(7);
    }
    final qIdx = clean.indexOf('?');
    return qIdx >= 0 ? clean.substring(0, qIdx) : clean;
  }

  static String _canonicalUrl(
    String path,
    Map<String, dynamic>? queryParameters,
  ) {
    final basePath = _normalizePath(path);
    final mergedParams = <String, String>{};

    final qIdx = path.indexOf('?');
    if (qIdx >= 0 && qIdx + 1 < path.length) {
      final parsed = Uri.splitQueryString(path.substring(qIdx + 1));
      mergedParams.addAll(parsed);
    }

    if (queryParameters != null) {
      for (final entry in queryParameters.entries) {
        if (entry.value != null) {
          mergedParams[entry.key] = entry.value.toString();
        }
      }
    }

    if (mergedParams.isEmpty) return basePath;
    final sortedKeys = mergedParams.keys.toList()..sort();
    final encoded = sortedKeys
        .map(
          (k) =>
              '${Uri.encodeQueryComponent(k)}=${Uri.encodeQueryComponent(mergedParams[k]!)}',
        )
        .join('&');
    return '$basePath?$encoded';
  }

  static bool _isCacheableGet(String canonicalUrl) {
    final fullLower = canonicalUrl.toLowerCase();
    if (fullLower.contains('reasoncode=') ||
        _sensitiveClinicalOrBoardPattern.hasMatch(fullLower)) {
      return false;
    }
    final pathOnly = _normalizePath(canonicalUrl).toLowerCase();
    for (final seg in _nonCacheablePathSegments) {
      if (pathOnly.contains(seg)) return false;
    }
    return true;
  }

  String _buildCacheKey(String canonicalUrl) => '$_cacheScope::$canonicalUrl';

  static String? _extractModuleSegment(String path) {
    final clean = _normalizePath(path);
    final parts = clean.split('/').where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return null;
    return parts.first.toLowerCase();
  }

  void _invalidateForMutation(String path) {
    final lower = _normalizePath(path).toLowerCase();
    if (lower.contains('/auth/') ||
        lower.contains('/branches/switch') ||
        lower.contains('/sessions') ||
        lower.contains('/users/me')) {
      clearCache();
      return;
    }

    final module = _extractModuleSegment(path);
    if (module == null) {
      clearCache();
      return;
    }

    clearCache('/$module');
    final deps = _relatedMutationInvalidations[module] ?? const [];
    for (final dep in deps) {
      clearCache('/$dep');
    }
  }

  void _storeCache(
    String cacheKey,
    String normalizedPath,
    Map<String, dynamic> data,
  ) {
    _responseCache.remove(cacheKey);
    if (_responseCache.length >= _maxCacheEntries) {
      _responseCache.remove(_responseCache.keys.first);
    }
    _responseCache[cacheKey] = _CachedGetEntry(
      normalizedPath: normalizedPath,
      data: data,
      storedAt: DateTime.now(),
    );
  }

  Future<Map<String, dynamic>> getJson(
    String path, {
    Map<String, dynamic>? queryParameters,
    Options? options,
    bool forceRefresh = false,
    bool bypassCache = false,
  }) async {
    final canonicalUrl = _canonicalUrl(path, queryParameters);
    final cacheEligible = !bypassCache && _isCacheableGet(canonicalUrl);
    final cacheKey = cacheEligible ? _buildCacheKey(canonicalUrl) : '';

    if (cacheEligible && !forceRefresh) {
      final cached = _responseCache[cacheKey];
      if (cached != null) {
        return cached.data;
      }

      final pending = _inFlightGets[cacheKey];
      if (pending != null) {
        return pending;
      }
    }

    final future = _executeGet(
      path,
      queryParameters: queryParameters,
      options: options,
    ).then((result) {
      if (cacheEligible) {
        _storeCache(cacheKey, _normalizePath(path), result);
      }
      return result;
    });

    if (cacheEligible && !forceRefresh) {
      _inFlightGets[cacheKey] = future;
      try {
        return await future;
      } finally {
        if (identical(_inFlightGets[cacheKey], future)) {
          _inFlightGets.remove(cacheKey);
        }
      }
    }

    return future;
  }

  Future<Map<String, dynamic>> _executeGet(
    String path, {
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) async {
    try {
      final res = await dio.get<dynamic>(
        path,
        queryParameters: queryParameters,
        options: options,
      );
      return _normalizeMap(res.data);
    } on DioException catch (e) {
      throw mapDioError(e);
    }
  }

  Future<Map<String, dynamic>> postJson(
    String path, {
    Object? data,
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) async {
    try {
      final res = await dio.post<dynamic>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: options,
      );
      _invalidateForMutation(path);
      return _normalizeMap(res.data);
    } on DioException catch (e) {
      throw mapDioError(e);
    }
  }

  Future<Map<String, dynamic>> putJson(
    String path, {
    Object? data,
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) async {
    try {
      final res = await dio.put<dynamic>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: options,
      );
      _invalidateForMutation(path);
      return _normalizeMap(res.data);
    } on DioException catch (e) {
      throw mapDioError(e);
    }
  }

  Future<Map<String, dynamic>> patchJson(
    String path, {
    Object? data,
    Map<String, dynamic>? queryParameters,
    Options? options,
  }) async {
    try {
      final res = await dio.patch<dynamic>(
        path,
        data: data,
        queryParameters: queryParameters,
        options: options,
      );
      _invalidateForMutation(path);
      return _normalizeMap(res.data);
    } on DioException catch (e) {
      throw mapDioError(e);
    }
  }

  Future<Map<String, dynamic>> deleteJson(
    String path, {
    Object? data,
    Options? options,
  }) async {
    try {
      final res = await dio.delete<dynamic>(
        path,
        data: data,
        options: options,
      );
      _invalidateForMutation(path);
      return _normalizeMap(res.data);
    } on DioException catch (e) {
      throw mapDioError(e);
    }
  }

  static Map<String, dynamic> _normalizeMap(dynamic raw) {
    if (raw is Map<String, dynamic>) return raw;
    if (raw is Map) {
      return raw.map((k, v) => MapEntry(k.toString(), v));
    }
    if (raw is List) {
      return {'data': raw};
    }
    return {};
  }

  static ApiException mapDioError(DioException err) {
    final statusCode = err.response?.statusCode ?? 0;
    final body = err.response?.data;

    if (body is Map) {
      final message = (body['message'] ?? 'Request failed').toString();
      final errorCode = (body['errorCode'] ?? body['code'] ?? 'HTTP_$statusCode')
          .toString();
      final requestId = body['requestId']?.toString();
      final rawErrors = body['errors'];
      final fieldErrors = <String>[];
      if (rawErrors is List) {
        for (final item in rawErrors) {
          if (item is Map && item['message'] != null) {
            fieldErrors.add(item['message'].toString());
          } else if (item != null) {
            fieldErrors.add(item.toString());
          }
        }
      }
      return ApiException(
        statusCode: statusCode,
        errorCode: errorCode,
        message: message,
        requestId: requestId,
        fieldErrors: fieldErrors,
      );
    }

    if (err.type == DioExceptionType.connectionTimeout ||
        err.type == DioExceptionType.receiveTimeout ||
        err.type == DioExceptionType.connectionError) {
      return const ApiException(
        statusCode: 0,
        errorCode: 'NETWORK_UNREACHABLE',
        message:
            'Could not reach the Smart Campus server. Check your connection.',
      );
    }

    return ApiException(
      statusCode: statusCode,
      errorCode: 'UNKNOWN_ERROR',
      message: err.message ?? 'Unexpected network error',
    );
  }
}

/// Broadcast stream emitted when refresh rotation fails and user must re-authenticate.
final sessionExpiredControllerProvider =
    Provider<StreamController<void>>((ref) {
      final ctrl = StreamController<void>.broadcast();
      ref.onDispose(ctrl.close);
      return ctrl;
    });

final apiClientProvider = Provider<ApiClient>((ref) {
  final storage = ref.watch(secureTokenStorageProvider);
  final expiredCtrl = ref.watch(sessionExpiredControllerProvider);

  final dio = Dio(
    BaseOptions(
      baseUrl: AppConfig.apiBaseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 25),
      sendTimeout: const Duration(seconds: 25),
      headers: const {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    ),
  );

  late final ApiClient client;

  dio.interceptors.add(
    MobileAuthInterceptor(
      dio: dio,
      storage: storage,
      localeCodeGetter: () => ref.read(localeProvider).code,
      onSessionExpired: () {
        client.clearCache();
        if (!expiredCtrl.isClosed) {
          expiredCtrl.add(null);
        }
      },
    ),
  );

  client = ApiClient(dio);
  return client;
});
