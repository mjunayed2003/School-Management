/// Structured exception normalized from NestJS `GlobalExceptionsFilter`.
class ApiException implements Exception {
  const ApiException({
    required this.statusCode,
    required this.errorCode,
    required this.message,
    this.requestId,
    this.fieldErrors = const [],
  });

  final int statusCode;
  final String errorCode;
  final String message;
  final String? requestId;
  final List<String> fieldErrors;

  bool get isUnauthorized => statusCode == 401;
  bool get isForbidden => statusCode == 403;
  bool get isNetworkError => statusCode == 0;

  @override
  String toString() =>
      'ApiException(status=$statusCode, code=$errorCode, message=$message)';
}
