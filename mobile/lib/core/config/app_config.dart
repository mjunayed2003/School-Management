/// Compile-time environment configuration for Smart Campus Mobile.
///
/// Override in staging/production builds via `--dart-define`:
/// ```bash
/// flutter build appbundle --release \
///   --dart-define=API_BASE_URL=https://api.softdhara.com/api/v1 \
///   --dart-define=TENANT_BASE_DOMAIN=softdhara.com
/// ```
class AppConfig {
  const AppConfig._();

  /// Defaults to `http://127.0.0.1:4000/api/v1` so USB-connected Android phones
  /// running `adb reverse tcp:4000 tcp:4000` talk directly to local NestJS.
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://127.0.0.1:4000/api/v1',
  );

  static const String platformDomain = String.fromEnvironment(
    'PLATFORM_DOMAIN',
    defaultValue: 'education.softdhara.com',
  );

  static const String tenantBaseDomain = String.fromEnvironment(
    'TENANT_BASE_DOMAIN',
    defaultValue: 'softdhara.com',
  );

  /// Derives the HTTP origin (scheme + host + port) for Socket.IO connections.
  static String get socketOrigin {
    final uri = Uri.parse(apiBaseUrl);
    final hasNonDefaultPort =
        uri.hasPort &&
        !((uri.scheme == 'http' && uri.port == 80) ||
            (uri.scheme == 'https' && uri.port == 443));
    return hasNonDefaultPort
        ? '${uri.scheme}://${uri.host}:${uri.port}'
        : '${uri.scheme}://${uri.host}';
  }

  /// Socket.IO path matching `RealtimeNotificationsService` on the backend.
  static const String socketPath = '/api/v1/socket.io';

  /// Inactivity timeout matching AGENTS.md & web security policy (15 minutes).
  static const Duration inactivityTimeout = Duration(minutes: 15);
}
