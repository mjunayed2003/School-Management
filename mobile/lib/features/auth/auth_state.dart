import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/realtime/socket_service.dart';
import '../../core/storage/secure_token_storage.dart';

class AuthUser {
  const AuthUser({
    required this.id,
    required this.email,
    required this.fullName,
    required this.role,
    required this.tenantId,
    this.phone,
    this.permissions = const [],
    this.twoFactorEnabled = false,
  });

  final String id;
  final String email;
  final String fullName;
  final String role;
  final String tenantId;
  final String? phone;
  final List<String> permissions;
  final bool twoFactorEnabled;

  String get normalizedRole => role.trim().toUpperCase();

  bool get isPortalUser =>
      normalizedRole == 'GUARDIAN' || normalizedRole == 'STUDENT';

  bool get isTeacherOrStaff =>
      normalizedRole == 'TEACHER' ||
      normalizedRole == 'CLASS_TEACHER' ||
      normalizedRole == 'ADMIN' ||
      normalizedRole == 'PRINCIPAL' ||
      normalizedRole == 'HEADMASTER' ||
      normalizedRole == 'ACCOUNTANT' ||
      normalizedRole == 'STAFF';

  bool hasPermission(String perm) =>
      permissions.contains('*') || permissions.contains(perm);

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    final rawPerms = json['permissions'];
    final perms = rawPerms is List
        ? rawPerms.map((e) => e.toString()).toList()
        : const <String>[];
    return AuthUser(
      id: (json['id'] ?? json['userId'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      fullName: (json['fullName'] ?? json['name'] ?? 'User').toString(),
      role: (json['role'] ?? json['userType'] ?? 'USER').toString(),
      tenantId: (json['tenantId'] ?? '').toString(),
      phone: json['phone']?.toString(),
      permissions: perms,
      twoFactorEnabled: json['twoFactorEnabled'] == true,
    );
  }
}

enum AuthStatus {
  initializing,
  unauthenticated,
  twoFactorRequired,
  twoFactorEnrollmentRequired,
  authenticated,
}

class AuthState {
  const AuthState({
    this.status = AuthStatus.initializing,
    this.user,
    this.twoFactorToken,
    this.setupToken,
    this.isBusy = false,
    this.error,
    this.notice,
  });

  final AuthStatus status;
  final AuthUser? user;
  final String? twoFactorToken;
  final String? setupToken;
  final bool isBusy;
  final String? error;
  final String? notice;

  bool get isAuthenticated =>
      status == AuthStatus.authenticated && user != null;

  AuthState copyWith({
    AuthStatus? status,
    AuthUser? user,
    bool clearUser = false,
    String? twoFactorToken,
    String? setupToken,
    bool clearPendingTokens = false,
    bool? isBusy,
    String? error,
    bool clearError = false,
    String? notice,
    bool clearNotice = false,
  }) {
    return AuthState(
      status: status ?? this.status,
      user: clearUser ? null : (user ?? this.user),
      twoFactorToken: clearPendingTokens
          ? null
          : (twoFactorToken ?? this.twoFactorToken),
      setupToken: clearPendingTokens ? null : (setupToken ?? this.setupToken),
      isBusy: isBusy ?? this.isBusy,
      error: clearError ? null : (error ?? this.error),
      notice: clearNotice ? null : (notice ?? this.notice),
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier(
    this._api,
    this._storage,
    this._realtime,
    Stream<void> sessionExpiredStream,
  ) : super(const AuthState()) {
    _expiredSub = sessionExpiredStream.listen((_) {
      _handleForcedLogout();
    });
    restoreSession();
  }

  final ApiClient _api;
  final SecureTokenStorage _storage;
  final RealtimeNotifier _realtime;
  late final StreamSubscription<void> _expiredSub;

  Future<void> restoreSession() async {
    try {
      final accessToken = await _storage.readAccessToken();
      if (accessToken == null || accessToken.isEmpty) {
        if (mounted) {
          state = const AuthState(status: AuthStatus.unauthenticated);
        }
        return;
      }

      final res = await _api.getJson('/auth/me');
      final rawUser = res['user'] is Map<String, dynamic>
          ? res['user'] as Map<String, dynamic>
          : res;
      final user = AuthUser.fromJson(rawUser);
      if (user.id.isEmpty) {
        await _storage.clearTokens();
        if (mounted) {
          state = const AuthState(status: AuthStatus.unauthenticated);
        }
        return;
      }

      final latestToken = await _storage.readAccessToken() ?? accessToken;
      _realtime.connect(latestToken);
      if (mounted) {
        state = AuthState(status: AuthStatus.authenticated, user: user);
      }
    } catch (_) {
      await _storage.clearTokens();
      _realtime.disconnect();
      if (mounted) {
        state = const AuthState(status: AuthStatus.unauthenticated);
      }
    }
  }

  Future<bool> login({
    required String identifier,
    required String password,
  }) async {
    state = state.copyWith(isBusy: true, clearError: true, clearNotice: true);
    try {
      final res = await _api.postJson(
        '/auth/login',
        data: {'identifier': identifier.trim(), 'password': password},
      );
      return await _handleAuthResponse(res);
    } on ApiException catch (e) {
      state = state.copyWith(isBusy: false, error: e.message);
      return false;
    }
  }

  Future<bool> demoLogin(String role) async {
    state = state.copyWith(isBusy: true, clearError: true, clearNotice: true);
    try {
      final res = await _api.postJson(
        '/auth/demo-login',
        data: {'role': role.toUpperCase()},
      );
      return await _handleAuthResponse(res);
    } on ApiException catch (e) {
      state = state.copyWith(isBusy: false, error: e.message);
      return false;
    }
  }

  Future<bool> verifyTwoFactor(String code) async {
    final pendingToken = state.twoFactorToken;
    if (pendingToken == null || pendingToken.isEmpty) {
      state = state.copyWith(error: 'Session expired. Please sign in again.');
      return false;
    }

    state = state.copyWith(isBusy: true, clearError: true);
    try {
      final res = await _api.postJson(
        '/auth/2fa/verify',
        data: {'twoFactorToken': pendingToken, 'code': code.trim()},
      );
      return await _handleAuthResponse(res);
    } on ApiException catch (e) {
      state = state.copyWith(isBusy: false, error: e.message);
      return false;
    }
  }

  Future<String?> requestPasswordReset(String identifier) async {
    try {
      final res = await _api.postJson(
        '/auth/password-reset/request',
        data: {'identifier': identifier.trim()},
      );
      return (res['message'] ?? 'Password reset instructions sent if account exists.')
          .toString();
    } on ApiException catch (e) {
      return e.message;
    }
  }

  Future<bool> _handleAuthResponse(Map<String, dynamic> res) async {
    if (res['requireTwoFactor'] == true) {
      state = state.copyWith(
        status: AuthStatus.twoFactorRequired,
        twoFactorToken: res['twoFactorToken']?.toString(),
        isBusy: false,
        clearError: true,
      );
      return true;
    }

    if (res['requireTwoFactorEnrollment'] == true) {
      state = state.copyWith(
        status: AuthStatus.twoFactorEnrollmentRequired,
        setupToken: res['setupToken']?.toString(),
        isBusy: false,
        clearError: true,
      );
      return true;
    }

    final tokens = res['tokens'];
    if (tokens is Map<String, dynamic>) {
      final access = tokens['accessToken']?.toString();
      final refresh = tokens['refreshToken']?.toString();
      if (access != null &&
          access.isNotEmpty &&
          refresh != null &&
          refresh.isNotEmpty) {
        await _storage.writeTokens(accessToken: access, refreshToken: refresh);
        _realtime.connect(access);
      }
    }

    AuthUser? user;
    if (res['user'] is Map<String, dynamic>) {
      user = AuthUser.fromJson(res['user'] as Map<String, dynamic>);
    } else {
      final profileRes = await _api.getJson('/auth/me');
      if (profileRes['user'] is Map<String, dynamic>) {
        user = AuthUser.fromJson(profileRes['user'] as Map<String, dynamic>);
      }
    }

    if (user == null || user.id.isEmpty) {
      await _storage.clearTokens();
      state = state.copyWith(
        status: AuthStatus.unauthenticated,
        isBusy: false,
        error: 'Unable to load user profile',
      );
      return false;
    }

    state = AuthState(status: AuthStatus.authenticated, user: user);
    return true;
  }

  Future<void> logout({bool allDevices = false, String? notice}) async {
    try {
      await _api.postJson(allDevices ? '/auth/logout-all' : '/auth/logout');
    } catch (_) {
      // Always complete local cleanup even when offline
    } finally {
      await _storage.clearTokens();
      _realtime.disconnect();
      if (mounted) {
        state = AuthState(
          status: AuthStatus.unauthenticated,
          notice: notice,
        );
      }
    }
  }

  void _handleForcedLogout() {
    _realtime.disconnect();
    if (mounted) {
      state = const AuthState(
        status: AuthStatus.unauthenticated,
        notice: 'Your session expired. Please sign in again.',
      );
    }
  }

  @override
  void dispose() {
    _expiredSub.cancel();
    super.dispose();
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier(
    ref.watch(apiClientProvider),
    ref.watch(secureTokenStorageProvider),
    ref.watch(realtimeProvider.notifier),
    ref.watch(sessionExpiredControllerProvider).stream,
  );
});
