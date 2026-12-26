import 'package:material_ui/material_ui.dart';
import '../marketing/marketing_shell.dart';

/// Entry screen for unselected institutions — renders the full 6-page
/// Smart Education mobile experience (`Home | Features | Categories | Pricing | Demo | Contact`).
class SchoolPickerScreen extends StatelessWidget {
  const SchoolPickerScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const MarketingShell();
  }
}
