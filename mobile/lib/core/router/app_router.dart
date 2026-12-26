import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../features/academics/homework_screen.dart';
import '../../features/academics/syllabus_screen.dart';
import '../../features/admissions/admissions_screen.dart';
import '../../features/attendance/attendance_calendar_screen.dart';
import '../../features/attendance/attendance_screen.dart';
import '../../features/attendance/qr_scanner_screen.dart';
import '../../features/auth/auth_state.dart';
import '../../features/auth/login_screen.dart';
import '../../features/auth/sessions_screen.dart';
import '../../features/auth/two_factor_screen.dart';
import '../../features/dashboard/dashboard_module_screen.dart';
import '../../features/events/events_screen.dart';
import '../../features/exams/exams_screen.dart';
import '../../features/fees/fees_screen.dart';
import '../../features/home/home_screen.dart';
import '../../features/notices/notices_screen.dart';
import '../../features/profile/profile_screen.dart';
import '../../features/promotion/promotion_screen.dart';
import '../../features/reports/reports_screen.dart';
import '../../features/results/results_screen.dart';
import '../../features/school_picker/school_picker_screen.dart';
import '../../features/shell/app_shell.dart';
import '../tenancy/tenant_state.dart';

/// Pure, testable route access policy enforcing deny-by-default & role boundaries.
class RouteAccessPolicy {
  const RouteAccessPolicy._();

  static const Set<String> _teacherOnlyPrefixes = {
    '/teacher',
    '/qr-scan',
    '/dashboard',
  };

  static bool isTeacherOnlyPath(String path) {
    return _teacherOnlyPrefixes.any(
      (prefix) => path == prefix || path.startsWith('$prefix/'),
    );
  }

  /// Evaluates redirect destination (`null` means permitted).
  /// Strictly fail-closed: protected routes NEVER render unless authenticated!
  static String? evaluateRedirect({
    required String location,
    required bool tenantInitialized,
    required bool hasTenant,
    required AuthStatus authStatus,
    required AuthUser? user,
  }) {
    final isPublicAuthPath =
        location == '/select-school' || location == '/login' || location == '/2fa';

    // Fail-closed during startup: never allow protected routes to flash unauthenticated
    if (!tenantInitialized || authStatus == AuthStatus.initializing) {
      return isPublicAuthPath ? null : '/select-school';
    }

    if (!hasTenant) {
      return location == '/select-school' ? null : '/select-school';
    }

    if (authStatus == AuthStatus.twoFactorRequired ||
        authStatus == AuthStatus.twoFactorEnrollmentRequired) {
      return location == '/2fa' ? null : '/2fa';
    }

    final isAuth = authStatus == AuthStatus.authenticated && user != null;

    if (!isAuth) {
      return isPublicAuthPath ? null : '/login';
    }

    if (isPublicAuthPath) {
      return '/home';
    }

    // Strict client-side role boundary (backend RLS + RBAC remain source of truth)
    if (isTeacherOnlyPath(location) && !user.isTeacherOrStaff) {
      return '/home';
    }

    return null;
  }
}

final appRouterProvider = Provider<GoRouter>((ref) {
  final refreshNotifier = ValueNotifier<int>(0);

  ref.listen<TenantState>(tenantProvider, (_, _) {
    refreshNotifier.value++;
  });
  ref.listen<AuthState>(authProvider, (_, _) {
    refreshNotifier.value++;
  });
  ref.onDispose(refreshNotifier.dispose);

  return GoRouter(
    initialLocation: '/select-school',
    refreshListenable: refreshNotifier,
    redirect: (context, state) {
      final tenantState = ref.read(tenantProvider);
      final authState = ref.read(authProvider);
      return RouteAccessPolicy.evaluateRedirect(
        location: state.matchedLocation,
        tenantInitialized: tenantState.isInitialized,
        hasTenant: tenantState.tenant != null,
        authStatus: authState.status,
        user: authState.user,
      );
    },
    routes: [
      GoRoute(
        path: '/select-school',
        builder: (context, state) => const SchoolPickerScreen(),
      ),
      GoRoute(
        path: '/login',
        builder: (context, state) => const LoginScreen(),
      ),
      GoRoute(
        path: '/2fa',
        builder: (context, state) => const TwoFactorScreen(),
      ),
      ShellRoute(
        builder: (context, state, child) => AppShell(
          location: state.uri.path,
          child: child,
        ),
        routes: [
          GoRoute(
            path: '/home',
            builder: (context, state) => const HomeScreen(),
          ),
          GoRoute(
            path: '/dashboard',
            redirect: (context, state) => '/home',
          ),
          GoRoute(
            path: '/dashboard/events',
            builder: (context, state) => const EventsScreen(),
          ),
          GoRoute(
            path: '/dashboard/admissions',
            builder: (context, state) => const AdmissionsScreen(),
          ),
          GoRoute(
            path: '/dashboard/attendance-calendar',
            builder: (context, state) => const AttendanceCalendarScreen(),
          ),
          GoRoute(
            path: '/dashboard/my-attendance',
            builder: (context, state) => const AttendanceCalendarScreen(
              initialTab: AttendanceHubTab.self,
            ),
          ),
          GoRoute(
            path: '/dashboard/exams',
            builder: (context, state) => const ExamsScreen(),
          ),
          GoRoute(
            path: '/dashboard/promotion',
            builder: (context, state) => const PromotionScreen(),
          ),
          GoRoute(
            path: '/dashboard/academics/syllabus',
            builder: (context, state) => const SyllabusScreen(),
          ),
          GoRoute(
            path: '/dashboard/academics/homework',
            builder: (context, state) => const HomeworkScreen(),
          ),
          GoRoute(
            path: '/dashboard/reports',
            builder: (context, state) => const ReportsScreen(),
          ),
          GoRoute(
            path: '/dashboard/:module',
            builder: (context, state) =>
                DashboardModuleScreen(routePath: state.uri.path),
          ),
          GoRoute(
            path: '/dashboard/:group/:module',
            builder: (context, state) =>
                DashboardModuleScreen(routePath: state.uri.path),
          ),
          GoRoute(
            path: '/attendance',
            builder: (context, state) => const AttendanceScreen(),
          ),
          GoRoute(
            path: '/fees',
            builder: (context, state) => const FeesScreen(),
          ),
          GoRoute(
            path: '/qr-scan',
            builder: (context, state) => const QrScannerScreen(),
          ),
          GoRoute(
            path: '/notices',
            builder: (context, state) => const NoticesScreen(),
          ),
          GoRoute(
            path: '/results',
            builder: (context, state) => const ResultsScreen(),
          ),
          GoRoute(
            path: '/profile',
            builder: (context, state) => const ProfileScreen(),
          ),
          GoRoute(
            path: '/sessions',
            builder: (context, state) => const SessionsScreen(),
          ),
        ],
      ),
    ],
  );
});
