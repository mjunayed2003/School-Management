/// Redacts secrets, tokens, and personal data before any client-side logging.
class LogSanitizer {
  const LogSanitizer._();

  static const Set<String> _sensitiveKeys = {
    'password',
    'currentpassword',
    'newpassword',
    'token',
    'accesstoken',
    'refreshtoken',
    'twofactortoken',
    'setuptoken',
    'authorization',
    'secret',
    'otp',
    'code',
    'nid',
    'birthregistrationnumber',
    'birthregno',
    'phone',
    'phonenumber',
    'email',
  };

  static final RegExp _jwtPattern = RegExp(
    r'^[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+$',
  );

  static Object? sanitize(Object? value) {
    if (value == null) return null;
    if (value is String) {
      if (_jwtPattern.hasMatch(value.trim())) {
        return '[REDACTED_JWT]';
      }
      return value;
    }
    if (value is List) {
      return value.map(sanitize).toList();
    }
    if (value is Map) {
      final result = <String, Object?>{};
      for (final entry in value.entries) {
        final keyStr = entry.key.toString();
        final normalized = keyStr.toLowerCase().replaceAll(RegExp(r'[^a-z]'), '');
        if (_sensitiveKeys.contains(normalized)) {
          result[keyStr] = '[REDACTED]';
        } else {
          result[keyStr] = sanitize(entry.value);
        }
      }
      return result;
    }
    return value;
  }
}
