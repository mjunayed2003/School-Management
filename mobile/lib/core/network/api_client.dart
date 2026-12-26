import 'dart:async';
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
class MobileAuthInterceptor extends QueuedInterceptor {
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

    final slug = await storage.readTenantSlug();
    if (slug != null && slug.isNotEmpty) {
      options.headers['X-Tenant-Slug'] ??= slug;
    }

    final existingAuth = options.headers['Authorization'];
    if (existingAuth == null) {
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

/// Centralized API client wrapping [Dio] with normalized [ApiException] errors.
class ApiClient {
  ApiClient(this.dio);

  final Dio dio;

  Future<Map<String, dynamic>> getJson(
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
        message: 'Could not reach the Smart Campus server. Check your connection.',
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

  dio.interceptors.add(
    MobileAuthInterceptor(
      dio: dio,
      storage: storage,
      localeCodeGetter: () => ref.read(localeProvider).code,
      onSessionExpired: () {
        if (!expiredCtrl.isClosed) {
          expiredCtrl.add(null);
        }
      },
    ),
  );

  return ApiClient(dio);
});
