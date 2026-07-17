import { CodeFile } from "./types";

export const vpnWidgets: CodeFile[] = [
  {
    id: "server-list-item",
    name: "lib/widgets/server_list_item.dart",
    content: `import 'package:flutter/material.dart';
import '../models/v2ray_server.dart';
import '../models/ping_result.dart';
import '../theme/app_theme.dart';

class ServerListItem extends StatelessWidget {
  final V2RayServer server;
  final PingResult? pingResult;
  final bool isSelected;
  final VoidCallback onTap;
  final VoidCallback onLongPress;
  final VoidCallback onDelete;
  final VoidCallback? onShare;
  final bool censorAddress;

  const ServerListItem({
    super.key,
    required this.server,
    this.pingResult,
    required this.isSelected,
    required this.onTap,
    required this.onLongPress,
    required this.onDelete,
    this.onShare,
    this.censorAddress = false,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: isSelected ? Colors.white.withValues(alpha: 0.05) : Colors.transparent,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: isSelected ? Colors.white.withValues(alpha: 0.2) : Colors.white.withValues(alpha: 0.05), width: 1),
      ),
      child: InkWell(
        onTap: onTap,
        onLongPress: onLongPress,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              // Minimal Selection Indicator
              Container(
                width: 4,
                height: 24,
                decoration: BoxDecoration(color: isSelected ? Colors.white : Colors.transparent, borderRadius: BorderRadius.circular(2)),
              ),
              const SizedBox(width: 16),

              // Server Details
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      server.name,
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                        color: isSelected ? Colors.white : Colors.white.withValues(alpha: 0.9),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      censorAddress 
                          ? '\${server.protocol.toUpperCase()} • \${_censorString(server.address)}'
                          : '\${server.protocol.toUpperCase()} • \${server.address}',
                      style: TextStyle(fontSize: 12, color: Colors.white.withValues(alpha: 0.5), fontFamily: 'monospace'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),

              const SizedBox(width: 8),

              // Ping Result
              if (pingResult != null) _buildPingBadge(),

              // Delete Action (Subtle)
              IconButton(
                icon: const Icon(Icons.close, size: 18),
                onPressed: onDelete,
                color: Colors.white.withValues(alpha: 0.3),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPingBadge() {
    final Color color;
    if (pingResult == null || !pingResult!.isSuccess) {
      color = AppTheme.errorColor;
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(4),
          border: Border.all(color: color.withValues(alpha: 0.3), width: 0.5),
        ),
        child: const Text(
          'FAIL',
          style: TextStyle(color: AppTheme.errorColor, fontSize: 10, fontWeight: FontWeight.w600),
        ),
      );
    }

    final latencyMs = pingResult!.latencyMs!;
    color = AppTheme.pingLatencyColor(latencyMs);

    return Container(
      margin: const EdgeInsets.only(right: 12),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(4),
        border: Border.all(color: color.withValues(alpha: 0.3), width: 0.5),
      ),
      child: Text(
        '\${pingResult!.latencyMs}ms',
        style: TextStyle(color: color, fontSize: 10, fontWeight: FontWeight.w600),
      ),
    );
  }

  String _censorString(String input) {
    if (input.length <= 8) return input;
    return '\${input.substring(0, 4)}***\u0024{input.substring(input.length - 4)}';
  }
}
`
  },
  {
    id: "ping-button",
    name: "lib/widgets/ping_button.dart",
    content: `import 'package:flutter/material.dart';

class PingButton extends StatelessWidget {
  final bool isPinging;
  final int? completedCount;
  final int? totalCount;
  final VoidCallback onPressed;

  const PingButton({super.key, required this.isPinging, this.completedCount, this.totalCount, required this.onPressed});

  @override
  Widget build(BuildContext context) {
    return IconButton(
      onPressed: isPinging ? null : onPressed,
      icon: Stack(
        alignment: Alignment.center,
        children: [
          if (isPinging)
            const SizedBox(
              width: 24,
              height: 24,
              child: CircularProgressIndicator(strokeWidth: 2, valueColor: AlwaysStoppedAnimation<Color>(Colors.white)),
            )
          else
            const Icon(Icons.network_ping, size: 24),
        ],
      ),
      tooltip: isPinging ? 'Pinging servers... (\u0024completedCount/\u0024totalCount)' : 'Ping all servers',
    );
  }
}
`
  },
  {
    id: "connection-toggle",
    name: "lib/widgets/connection_toggle.dart",
    content: `import 'package:flutter/material.dart';
import '../services/v2ray_service.dart';
import '../theme/app_theme.dart';

class ConnectionToggle extends StatelessWidget {
  final VPNConnectionStatus status;
  final bool isConnecting;
  final bool hasSelectedServer;
  final VoidCallback onToggle;

  const ConnectionToggle({
    super.key,
    required this.status,
    required this.isConnecting,
    required this.hasSelectedServer,
    required this.onToggle,
  });

  @override
  Widget build(BuildContext context) {
    final isConnected = status == VPNConnectionStatus.connected;
    final isProcessing = isConnecting || status == VPNConnectionStatus.connecting || status == VPNConnectionStatus.disconnecting;

    // Disabled only if:
    // 1. No server selected AND not connected
    // 2. Currently processing (loading)
    final isEnabled = (hasSelectedServer || isConnected) && !isProcessing;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(20, 10, 20, 20),
      color: Colors.black,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Minimal Divider
          Container(width: double.infinity, height: 1, color: Colors.white.withValues(alpha: 0.05)),
          const SizedBox(height: 20),

          // Toggle button
          SizedBox(
            width: double.infinity,
            height: 64,
            child: ElevatedButton(
              onPressed: isEnabled ? onToggle : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: isConnected ? AppTheme.errorColor : Colors.white,
                foregroundColor: Colors.black,
                disabledBackgroundColor: Colors.white.withValues(alpha: 0.05),
                disabledForegroundColor: Colors.white.withValues(alpha: 0.2),
                elevation: 0,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
              child: isProcessing
                  ? const SizedBox(height: 24, width: 24, child: CircularProgressIndicator(strokeWidth: 3, color: Colors.black))
                  : Text(
                      isConnected ? 'DISCONNECT' : (isConnecting ? 'CONNECTING...' : 'CONNECT'),
                      style: const TextStyle(fontSize: 14, letterSpacing: 1.5, fontWeight: FontWeight.w900),
                    ),
            ),
          ),
          if (!hasSelectedServer && !isConnected) ...[
            const SizedBox(height: 12),
            Text(
              'SELECT A DESTINATION TO START',
              style: TextStyle(fontSize: 10, letterSpacing: 1, fontWeight: FontWeight.w600, color: Colors.white.withValues(alpha: 0.3)),
            ),
          ],
        ],
      ),
    );
  }
}
`
  }
];
