import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;
import '../config/app_config.dart';
import '../network/api_client.dart';

class LiveNotification {
  const LiveNotification({
    required this.id,
    required this.title,
    required this.message,
    required this.category,
    required this.createdAt,
    this.titleBn,
    this.messageBn,
    this.href,
    this.read = false,
  });

  final String id;
  final String title;
  final String? titleBn;
  final String message;
  final String? messageBn;
  final String category;
  final String? href;
  final bool read;
  final String createdAt;

  String localizedTitle({required bool bangla}) =>
      (bangla && titleBn != null && titleBn!.isNotEmpty) ? titleBn! : title;

  String localizedMessage({required bool bangla}) =>
      (bangla && messageBn != null && messageBn!.isNotEmpty)
          ? messageBn!
          : message;

  LiveNotification copyWith({bool? read}) => LiveNotification(
    id: id,
    title: title,
    titleBn: titleBn,
    message: message,
    messageBn: messageBn,
    category: category,
    href: href,
    read: read ?? this.read,
    createdAt: createdAt,
  );

  factory LiveNotification.fromJson(Map<String, dynamic> json) {
    return LiveNotification(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      titleBn: json['titleBn']?.toString(),
      message: (json['message'] ?? '').toString(),
      messageBn: json['messageBn']?.toString(),
      category: (json['category'] ?? 'SYSTEM').toString(),
      href: json['href']?.toString(),
      read: json['read'] == true,
      createdAt: (json['createdAt'] ?? DateTime.now().toUtc().toIso8601String())
          .toString(),
    );
  }
}

class RealtimeState {
  const RealtimeState({
    this.connected = false,
    this.items = const [],
  });

  final bool connected;
  final List<LiveNotification> items;

  int get unreadCount => items.where((i) => !i.read).length;

  RealtimeState copyWith({
    bool? connected,
    List<LiveNotification>? items,
  }) {
    return RealtimeState(
      connected: connected ?? this.connected,
      items: items ?? this.items,
    );
  }
}

/// Manages the authenticated Socket.IO connection to `/api/v1/socket.io`.
class RealtimeNotifier extends StateNotifier<RealtimeState> {
  RealtimeNotifier({this.onDataInvalidated}) : super(const RealtimeState());

  final void Function(String category)? onDataInvalidated;
  io.Socket? _socket;

  void connect(String accessToken) {
    disconnect();

    final socket = io.io(
      AppConfig.socketOrigin,
      io.OptionBuilder()
          .setPath(AppConfig.socketPath)
          .setTransports(['websocket', 'polling'])
          .setAuth({'token': accessToken})
          .disableAutoConnect()
          .enableReconnection()
          .build(),
    );

    socket.onConnect((_) {
      if (mounted) state = state.copyWith(connected: true);
    });

    socket.onDisconnect((_) {
      if (mounted) state = state.copyWith(connected: false);
    });

    socket.on('notification:new', (payload) {
      if (!mounted) return;
      if (payload is Map) {
        final item = LiveNotification.fromJson(
          payload.map((k, v) => MapEntry(k.toString(), v)),
        );
        final updated = [
          item,
          ...state.items.where((existing) => existing.id != item.id),
        ].take(30).toList();
        state = state.copyWith(items: updated);
        onDataInvalidated?.call(item.category);
      }
    });

    _socket = socket;
    socket.connect();
  }

  void hydrateFeed(List<LiveNotification> feedItems) {
    if (!mounted) return;
    state = state.copyWith(items: feedItems);
  }

  void markReadLocal([String? notificationId]) {
    if (!mounted) return;
    state = state.copyWith(
      items: state.items
          .map(
            (i) => (notificationId == null || i.id == notificationId)
                ? i.copyWith(read: true)
                : i,
          )
          .toList(),
    );
  }

  void disconnect() {
    _socket?.disconnect();
    _socket?.dispose();
    _socket = null;
    if (mounted) {
      state = const RealtimeState();
    }
  }

  @override
  void dispose() {
    _socket?.disconnect();
    _socket?.dispose();
    _socket = null;
    super.dispose();
  }
}

final realtimeProvider =
    StateNotifierProvider<RealtimeNotifier, RealtimeState>((ref) {
      final api = ref.watch(apiClientProvider);
      return RealtimeNotifier(
        onDataInvalidated: api.invalidateForRealtimeCategory,
      );
    });
