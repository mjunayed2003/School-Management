import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/realtime/socket_service.dart';
import '../../core/storage/secure_token_storage.dart';

class BranchSummary {
  const BranchSummary({
    required this.id,
    required this.nameEn,
    this.nameBn,
    this.code = 'MAIN',
    this.isDefault = false,
    this.status = 'ACTIVE',
  });

  final String id;
  final String nameEn;
  final String? nameBn;
  final String code;
  final bool isDefault;
  final String status;

  String displayName({required bool bangla}) {
    if (bangla && nameBn != null && nameBn!.trim().isNotEmpty) {
      return nameBn!;
    }
    return nameEn.trim().isNotEmpty ? nameEn : (nameBn ?? code);
  }

  factory BranchSummary.fromJson(Map<String, dynamic> json) {
    return BranchSummary(
      id: (json['id'] ?? '').toString(),
      nameEn: (json['nameEn'] ?? json['name'] ?? 'Main Campus').toString(),
      nameBn: json['nameBn']?.toString(),
      code: (json['code'] ?? 'MAIN').toString(),
      isDefault: json['isDefault'] == true,
      status: (json['status'] ?? 'ACTIVE').toString(),
    );
  }
}

class AuthUser {
  const AuthUser({
    required this.id,
    required this.email,
    required this.fullName,
    required this.role,
    required this.tenantId,
    this.phone,
    this.permissions = const [],
    this.enabledFeatures = const [],
    this.institutionType,
    this.twoFactorEnabled = false,
    this.activeBranchId,
    this.branches = const [],
    this.tenantStatus,
    this.subscriptionStatus,
  });

  final String id;
  final String email;
  final String fullName;
  final String role;
  final String tenantId;
  final String? phone;
  final List<String> permissions;
  final List<String> enabledFeatures;
  final String? institutionType;
  final bool twoFactorEnabled;
  final String? activeBranchId;
  final List<BranchSummary> branches;
  final String? tenantStatus;
  final String? subscriptionStatus;

  String get normalizedRole => role.trim().toUpperCase();

  bool get isPortalUser =>
      normalizedRole == 'GUARDIAN' || normalizedRole == 'STUDENT';

  bool get isTeacherOnly =>
      normalizedRole == 'TEACHER' || normalizedRole == 'CLASS_TEACHER';

  bool get isPrincipalOrAdmin =>
      normalizedRole == 'PRINCIPAL' ||
      normalizedRole == 'HEADMASTER' ||
      normalizedRole == 'ADMIN' ||
      normalizedRole == 'SUPER_ADMIN' ||
      normalizedRole == 'OWNER' ||
      permissions.contains('*');

  bool get isTeacherOrStaff =>
      isTeacherOnly ||
      isPrincipalOrAdmin ||
      normalizedRole == 'ACCOUNTANT' ||
      normalizedRole == 'LIBRARIAN' ||
      normalizedRole == 'STAFF';

  bool get isSuspended =>
      (tenantStatus ?? '').toUpperCase() == 'SUSPENDED' ||
      (subscriptionStatus ?? '').toLowerCase() == 'suspended';

  BranchSummary? get activeBranch {
    if (branches.isEmpty) return null;
    if (activeBranchId != null) {
      for (final b in branches) {
        if (b.id == activeBranchId) return b;
      }
    }
    for (final b in branches) {
      if (b.isDefault) return b;
    }
    return branches.first;
  }

  String get cacheScopeKey =>
      '$tenantId|$id|${activeBranchId ?? "default"}|$normalizedRole';

  bool hasPermission(String perm) =>
      permissions.contains('*') || permissions.contains(perm);

  AuthUser copyWith({
    String? activeBranchId,
    List<BranchSummary>? branches,
  }) {
    return AuthUser(
      id: id,
      email: email,
      fullName: fullName,
      role: role,
      tenantId: tenantId,
      phone: phone,
      permissions: permissions,
      enabledFeatures: enabledFeatures,
      institutionType: institutionType,
      twoFactorEnabled: twoFactorEnabled,
      activeBranchId: activeBranchId ?? this.activeBranchId,
      branches: branches ?? this.branches,
      tenantStatus: tenantStatus,
      subscriptionStatus: subscriptionStatus,
    );
  }

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    final rawPerms = json['permissions'];
    final perms = rawPerms is List
        ? rawPerms.map((e) => e.toString()).toList()
        : const <String>[];
    final rawFeatures = json['enabledFeatures'];
    final features = rawFeatures is List
        ? rawFeatures.map((e) => e.toString().toUpperCase()).toList()
        : const <String>[];
    final rawBranches = json['branches'];
    final parsedBranches = rawBranches is List
        ? rawBranches
              .whereType<Map>()
              .map(
                (b) => BranchSummary.fromJson(
                  b.map((k, v) => MapEntry(k.toString(), v)),
                ),
              )
              .where((b) => b.id.isNotEmpty)
              .toList()
        : const <BranchSummary>[];

    return AuthUser(
      id: (json['id'] ?? json['userId'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      fullName: (json['fullName'] ?? json['name'] ?? 'User').toString(),
      role: (json['role'] ?? json['userType'] ?? 'USER').toString(),
      tenantId: (json['tenantId'] ?? '').toString(),
      phone: json['phone']?.toString(),
      permissions: perms,
      enabledFeatures: features,
      institutionType: json['institutionType']?.toString(),
      twoFactorEnabled: json['twoFactorEnabled'] == true,
      activeBranchId: json['activeBranchId']?.toString(),
      branches: parsedBranches,
      tenantStatus: json['tenantStatus']?.toString(),
      subscriptionStatus: json['subscriptionStatus']?.toString(),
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
        _api.setCacheScope('anon');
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
        _api.setCacheScope('anon');
        if (mounted) {
          state = const AuthState(status: AuthStatus.unauthenticated);
        }
        return;
      }

      _api.setCacheScope(user.cacheScopeKey);
      final latestToken = await _storage.readAccessToken() ?? accessToken;
      _realtime.connect(latestToken);
      if (mounted) {
        state = AuthState(status: AuthStatus.authenticated, user: user);
      }
    } catch (_) {
      await _storage.clearTokens();
      _api.clearCache();
      _api.setCacheScope('anon');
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
      return (res['message'] ??
              'Password reset instructions sent if account exists.')
          .toString();
    } on ApiException catch (e) {
      return e.message;
    }
  }

  /// Switches active campus/branch via authoritative server endpoint and wipes
  /// cached tenant data so subsequent views load the new branch cleanly.
  Future<String?> switchBranch(String targetBranchId) async {
    final current = state.user;
    if (current == null || targetBranchId.isEmpty) return null;
    if (current.activeBranchId == targetBranchId) return null;

    try {
      final res = await _api.postJson(
        '/branches/switch',
        data: {'targetBranchId': targetBranchId},
      );
      final nextBranchId =
          res['activeBranchId']?.toString() ?? targetBranchId;
      final updatedUser = current.copyWith(activeBranchId: nextBranchId);
      _api.setCacheScope(updatedUser.cacheScopeKey);
      if (mounted) {
        state = state.copyWith(user: updatedUser);
      }
      return null;
    } on ApiException catch (e) {
      return e.message;
    }
  }

  /// Hydrates the user's branch list without overwriting an already-loaded list.
  void updateBranches(List<BranchSummary> branches) {
    final current = state.user;
    if (current == null || branches.isEmpty) return;
    if (mounted) {
      state = state.copyWith(user: current.copyWith(branches: branches));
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
      _api.clearCache();
      _api.setCacheScope('anon');
      state = state.copyWith(
        status: AuthStatus.unauthenticated,
        isBusy: false,
        error: 'Unable to load user profile',
      );
      return false;
    }

    _api.setCacheScope(user.cacheScopeKey);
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
      _api.clearCache();
      _api.setCacheScope('anon');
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
    _api.clearCache();
    _api.setCacheScope('anon');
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
