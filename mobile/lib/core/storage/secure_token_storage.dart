import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Abstraction for hardware-backed encrypted storage (Android Keystore / iOS Keychain).
///
/// Only stores opaque auth tokens and non-PII routing preferences (`tenantSlug`, `locale`).
/// NEVER persists student PII, health data, phone numbers, or passwords on disk.
abstract class SecureTokenStorage {
  Future<String?> readAccessToken();
  Future<String?> readRefreshToken();
  Future<void> writeTokens({
    required String accessToken,
    required String refreshToken,
  });
  Future<void> clearTokens();

  Future<String?> readTenantSlug();
  Future<void> writeTenantSlug(String slug);
  Future<void> clearTenantSlug();

  Future<String?> readLocaleCode();
  Future<void> writeLocaleCode(String code);

  Future<void> clearAll();
}

class HardwareSecureTokenStorage implements SecureTokenStorage {
  HardwareSecureTokenStorage([FlutterSecureStorage? storage])
    : _storage =
          storage ??
          const FlutterSecureStorage(
            aOptions: AndroidOptions(encryptedSharedPreferences: true),
            iOptions: IOSOptions(
              accessibility: KeychainAccessibility.first_unlock_this_device,
            ),
          );

  final FlutterSecureStorage _storage;

  static const _kAccessToken = 'sc_access_token';
  static const _kRefreshToken = 'sc_refresh_token';
  static const _kTenantSlug = 'sc_tenant_slug';
  static const _kLocaleCode = 'sc_locale_code';

  @override
  Future<String?> readAccessToken() => _storage.read(key: _kAccessToken);

  @override
  Future<String?> readRefreshToken() => _storage.read(key: _kRefreshToken);

  @override
  Future<void> writeTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    await Future.wait([
      _storage.write(key: _kAccessToken, value: accessToken),
      _storage.write(key: _kRefreshToken, value: refreshToken),
    ]);
  }

  @override
  Future<void> clearTokens() async {
    await Future.wait([
      _storage.delete(key: _kAccessToken),
      _storage.delete(key: _kRefreshToken),
    ]);
  }

  @override
  Future<String?> readTenantSlug() => _storage.read(key: _kTenantSlug);

  @override
  Future<void> writeTenantSlug(String slug) =>
      _storage.write(key: _kTenantSlug, value: slug.trim().toLowerCase());

  @override
  Future<void> clearTenantSlug() => _storage.delete(key: _kTenantSlug);

  @override
  Future<String?> readLocaleCode() => _storage.read(key: _kLocaleCode);

  @override
  Future<void> writeLocaleCode(String code) =>
      _storage.write(key: _kLocaleCode, value: code);

  @override
  Future<void> clearAll() => _storage.deleteAll();
}

/// In-memory implementation strictly for unit/widget tests.
class MemorySecureTokenStorage implements SecureTokenStorage {
  final Map<String, String> _data = {};

  @override
  Future<String?> readAccessToken() async => _data['access'];

  @override
  Future<String?> readRefreshToken() async => _data['refresh'];

  @override
  Future<void> writeTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    _data['access'] = accessToken;
    _data['refresh'] = refreshToken;
  }

  @override
  Future<void> clearTokens() async {
    _data.remove('access');
    _data.remove('refresh');
  }

  @override
  Future<String?> readTenantSlug() async => _data['slug'];

  @override
  Future<void> writeTenantSlug(String slug) async {
    _data['slug'] = slug.trim().toLowerCase();
  }

  @override
  Future<void> clearTenantSlug() async {
    _data.remove('slug');
  }

  @override
  Future<String?> readLocaleCode() async => _data['locale'];

  @override
  Future<void> writeLocaleCode(String code) async {
    _data['locale'] = code;
  }

  @override
  Future<void> clearAll() async {
    _data.clear();
  }
}

final secureTokenStorageProvider = Provider<SecureTokenStorage>((ref) {
  return HardwareSecureTokenStorage();
});
