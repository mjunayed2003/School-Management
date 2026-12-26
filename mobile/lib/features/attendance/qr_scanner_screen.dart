import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../core/theme/brand_theme.dart';
import '../auth/auth_state.dart';

/// Teacher/Staff QR & Student ID Card Attendance Scanner.
///
/// Submits scanned token to `POST /api/v1/attendance/students/id-card-scan`.
class QrScannerScreen extends ConsumerStatefulWidget {
  const QrScannerScreen({super.key});

  @override
  ConsumerState<QrScannerScreen> createState() => _QrScannerScreenState();
}

class _QrScannerScreenState extends ConsumerState<QrScannerScreen> {
  final MobileScannerController _controller = MobileScannerController();
  bool _submitting = false;
  String? _lastScanned;
  String? _statusMessage;
  bool _lastSuccess = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _onDetect(BarcodeCapture capture) async {
    if (_submitting) return;
    final raw = capture.barcodes.firstOrNull?.rawValue?.trim();
    if (raw == null || raw.isEmpty || raw == _lastScanned) return;

    setState(() {
      _submitting = true;
      _lastScanned = raw;
      _statusMessage = null;
    });

    try {
      final res = await ref
          .read(apiClientProvider)
          .postJson(
            '/attendance/students/id-card-scan',
            data: {'qrPayload': raw},
          );
      setState(() {
        _lastSuccess = true;
        _statusMessage =
            (res['message'] ?? 'Attendance recorded successfully').toString();
      });
    } on ApiException catch (e) {
      setState(() {
        _lastSuccess = false;
        _statusMessage = e.message;
      });
    } finally {
      await Future<void>.delayed(const Duration(seconds: 2));
      if (mounted) {
        setState(() {
          _submitting = false;
          _lastScanned = null;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = ref.watch(appStringsProvider);
    final isStaff = ref.watch(authProvider).user?.isTeacherOrStaff ?? false;
    final theme = Theme.of(context);

    if (!isStaff) {
      return Container(
        color: BrandColors.dashboardCanvas,
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text(
              s.t('teacher_only_denied'),
              textAlign: TextAlign.center,
            ),
          ),
        ),
      );
    }

    return Container(
      color: BrandColors.dashboardCanvas,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 8, 8),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    s.t('scan_id_or_qr'),
                    style: theme.textTheme.bodyMedium,
                  ),
                ),
                IconButton(
                  icon: const Icon(
                    Icons.flash_on_rounded,
                    color: BrandColors.dashboardGreen,
                  ),
                  onPressed: _controller.toggleTorch,
                ),
              ],
            ),
          ),
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(20),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: MobileScanner(
                  controller: _controller,
                  onDetect: _onDetect,
                ),
              ),
            ),
          ),
          SafeArea(
            top: false,
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              child: _submitting
                  ? const Center(child: CircularProgressIndicator())
                  : _statusMessage != null
                  ? Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: _lastSuccess
                            ? Colors.green.withValues(alpha: 0.12)
                            : theme.colorScheme.errorContainer,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        _statusMessage!,
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          color: _lastSuccess
                              ? Colors.green.shade800
                              : theme.colorScheme.onErrorContainer,
                        ),
                      ),
                    )
                  : const SizedBox(height: 24),
            ),
          ),
        ],
      ),
    );
  }
}
