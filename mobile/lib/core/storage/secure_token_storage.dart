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

  /// Process-local RAM cache avoiding repeated Android Keystore / iOS Keychain
  /// platform-channel reads on every HTTP request (which otherwise serialize on
  /// Android's single-threaded FlutterSecureStorage handler thread).
  /// Strictly kept in memory — never written to plain SharedPreferences or disk,
  /// and immediately wiped on write/clear/logout.
  final Map<String, String?> _memCache = {};
  final Map<String, Future<String?>> _inFlightReads = {};

  static const _kAccessToken = 'sc_access_token';
  static const _kRefreshToken = 'sc_refresh_token';
  static const _kTenantSlug = 'sc_tenant_slug';
  static const _kLocaleCode = 'sc_locale_code';

  Future<String?> _safeRead(String key) {
    if (_memCache.containsKey(key)) {
      return Future<String?>.value(_memCache[key]);
    }
    final pending = _inFlightReads[key];
    if (pending != null) {
      return pending;
    }

    final future = () async {
      try {
        final value = await _storage.read(key: key);
        _memCache[key] = value;
        return value;
      } catch (_) {
        // Recover cleanly from corrupted Android Keystore/EncryptedSharedPreferences
        _memCache.remove(key);
        try {
          await _storage.delete(key: key);
        } catch (_) {}
        return null;
      } finally {
        _inFlightReads.remove(key);
      }
    }();

    _inFlightReads[key] = future;
    return future;
  }

  Future<void> _safeWrite(String key, String value) async {
    _memCache[key] = value;
    try {
      await _storage.write(key: key, value: value);
    } catch (_) {
      try {
        await _storage.deleteAll();
        await _storage.write(key: key, value: value);
      } catch (_) {
        _memCache.remove(key);
      }
    }
  }

  Future<void> _safeDelete(String key) async {
    _memCache[key] = null;
    try {
      await _storage.delete(key: key);
    } catch (_) {}
  }

  @override
  Future<String?> readAccessToken() => _safeRead(_kAccessToken);

  @override
  Future<String?> readRefreshToken() => _safeRead(_kRefreshToken);

  @override
  Future<void> writeTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    await Future.wait([
      _safeWrite(_kAccessToken, accessToken),
      _safeWrite(_kRefreshToken, refreshToken),
    ]);
  }

  @override
  Future<void> clearTokens() async {
    await Future.wait([
      _safeDelete(_kAccessToken),
      _safeDelete(_kRefreshToken),
    ]);
  }

  @override
  Future<String?> readTenantSlug() => _safeRead(_kTenantSlug);

  @override
  Future<void> writeTenantSlug(String slug) =>
      _safeWrite(_kTenantSlug, slug.trim().toLowerCase());

  @override
  Future<void> clearTenantSlug() => _safeDelete(_kTenantSlug);

  @override
  Future<String?> readLocaleCode() => _safeRead(_kLocaleCode);

  @override
  Future<void> writeLocaleCode(String code) => _safeWrite(_kLocaleCode, code);

  @override
  Future<void> clearAll() async {
    _memCache.clear();
    _inFlightReads.clear();
    try {
      await _storage.deleteAll();
    } catch (_) {}
  }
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
