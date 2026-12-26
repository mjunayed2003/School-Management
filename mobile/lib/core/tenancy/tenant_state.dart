import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../network/api_client.dart';
import '../network/api_exception.dart';
import '../storage/secure_token_storage.dart';

/// Strict allowlist pattern matching backend `VALID_TENANT_SLUG_REGEX`.
final RegExp validTenantSlugRegex = RegExp(
  r'^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$',
);

class TenantInfo {
  const TenantInfo({
    required this.slug,
    required this.name,
    this.id,
    this.nameBn,
    this.institutionType = 'SCHOOL',
    this.primaryColorHex,
    this.logoUrl,
    this.tagline,
  });

  final String slug;
  final String name;
  final String? id;
  final String? nameBn;
  final String institutionType;
  final String? primaryColorHex;
  final String? logoUrl;
  final String? tagline;

  bool get isDemo => slug == 'demo';
  bool get isMadrasa => institutionType.toUpperCase() == 'MADRASA';
  bool get isKg => institutionType.toUpperCase() == 'KG';

  Color get seedColor {
    final hex = primaryColorHex?.replaceAll('#', '').trim();
    if (hex != null && hex.length == 6) {
      final parsed = int.tryParse('FF$hex', radix: 16);
      if (parsed != null) return Color(parsed);
    }
    return const Color(0xFF0F766E); // Smart Campus Emerald-Teal default
  }

  String displayName({required bool bangla}) {
    if (bangla && nameBn != null && nameBn!.trim().isNotEmpty) {
      return nameBn!;
    }
    return name;
  }
}

class TenantState {
  const TenantState({
    this.tenant,
    this.isLoading = false,
    this.isInitialized = false,
    this.error,
  });

  final TenantInfo? tenant;
  final bool isLoading;
  final bool isInitialized;
  final String? error;

  TenantState copyWith({
    TenantInfo? tenant,
    bool clearTenant = false,
    bool? isLoading,
    bool? isInitialized,
    String? error,
    bool clearError = false,
  }) {
    return TenantState(
      tenant: clearTenant ? null : (tenant ?? this.tenant),
      isLoading: isLoading ?? this.isLoading,
      isInitialized: isInitialized ?? this.isInitialized,
      error: clearError ? null : (error ?? this.error),
    );
  }
}

class TenantNotifier extends StateNotifier<TenantState> {
  TenantNotifier(this._api, this._storage) : super(const TenantState()) {
    restoreSavedTenant();
  }

  final ApiClient _api;
  final SecureTokenStorage _storage;

  Future<void> restoreSavedTenant() async {
    try {
      final savedSlug = await _storage.readTenantSlug();
      if (savedSlug == null || savedSlug.isEmpty) {
        if (mounted) {
          state = state.copyWith(isInitialized: true);
        }
        return;
      }
      await selectBySlug(savedSlug, silentOnNetworkError: true);
    } catch (_) {
      if (mounted) {
        state = state.copyWith(isLoading: false, isInitialized: true);
      }
    }
  }

  Future<bool> selectBySlug(
    String rawSlug, {
    bool silentOnNetworkError = false,
    bool forceRefresh = false,
  }) async {
    final slug = rawSlug.trim().toLowerCase();
    if (!validTenantSlugRegex.hasMatch(slug)) {
      state = state.copyWith(
        isLoading: false,
        isInitialized: true,
        error: 'Invalid institution code format',
      );
      return false;
    }

    if (!forceRefresh &&
        state.isInitialized &&
        state.tenant != null &&
        state.tenant!.slug == slug) {
      return true;
    }

    if (state.tenant != null && state.tenant!.slug != slug) {
      _api.clearCache();
    }

    state = state.copyWith(isLoading: true, clearError: true);

    try {
      final tenantRes = await _api.getJson(
        '/tenants/by-subdomain/$slug',
        forceRefresh: forceRefresh,
      );
      final tenantData =
          (tenantRes['tenant'] is Map<String, dynamic>
              ? tenantRes['tenant'] as Map<String, dynamic>
              : tenantRes);

      String? primaryColor = tenantData['primaryColor']?.toString();
      String? logoUrl = tenantData['logoUrl']?.toString();
      String? nameBn = tenantData['nameBn']?.toString();
      String? tagline = tenantData['tagline']?.toString();

      // Best-effort branding lookup for custom school colors/logo
      try {
        final brandingRes = await _api.getJson(
          '/branding/public',
          queryParameters: {'tenantId': slug},
          forceRefresh: forceRefresh,
        );
        primaryColor ??= brandingRes['primaryColor']?.toString();
        logoUrl ??= brandingRes['logoUrl']?.toString();
        nameBn ??= brandingRes['institutionNameBn']?.toString();
        tagline ??= brandingRes['tagline']?.toString();
      } catch (_) {
        // Branding endpoint is optional if school has not customized branding yet
      }

      final info = TenantInfo(
        slug: slug,
        id: tenantData['id']?.toString(),
        name: (tenantData['name'] ?? slug.toUpperCase()).toString(),
        nameBn: nameBn,
        institutionType: (tenantData['type'] ?? 'SCHOOL').toString(),
        primaryColorHex: primaryColor,
        logoUrl: logoUrl,
        tagline: tagline,
      );

      await _storage.writeTenantSlug(slug);
      if (mounted) {
        state = state.copyWith(
          tenant: info,
          isLoading: false,
          isInitialized: true,
          clearError: true,
        );
      }
      return true;
    } on ApiException catch (e) {
      if (silentOnNetworkError && e.isNetworkError) {
        if (mounted) {
          state = state.copyWith(
            tenant: TenantInfo(slug: slug, name: slug.toUpperCase()),
            isLoading: false,
            isInitialized: true,
            clearError: true,
          );
        }
        return true;
      }
      if (mounted) {
        state = state.copyWith(
          isLoading: false,
          isInitialized: true,
          error: e.message,
        );
      }
      return false;
    }
  }

  Future<void> clearTenant() async {
    _api.clearCache();
    await _storage.clearTenantSlug();
    if (mounted) {
      state = const TenantState(isInitialized: true);
    }
  }
}

final tenantProvider = StateNotifierProvider<TenantNotifier, TenantState>((ref) {
  return TenantNotifier(
    ref.watch(apiClientProvider),
    ref.watch(secureTokenStorageProvider),
  );
});
