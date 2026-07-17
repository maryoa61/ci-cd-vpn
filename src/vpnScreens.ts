import { CodeFile } from "./types";

export const vpnScreens: CodeFile[] = [
  {
    id: "add-server-screen",
    name: "lib/screens/add_server_screen.dart",
    content: `import 'package:flutter/material.dart';
import 'package:uuid/uuid.dart';
import '../models/v2ray_server.dart';
import '../theme/app_theme.dart';

class AddServerScreen extends StatefulWidget {
  final V2RayServer? server;

  const AddServerScreen({super.key, this.server});

  @override
  State<AddServerScreen> createState() => _AddServerScreenState();
}

class _AddServerScreenState extends State<AddServerScreen> {
  final _formKey = GlobalKey<FormState>();
  final _vmessLinkController = TextEditingController();
  final _nameController = TextEditingController();
  final _addressController = TextEditingController();
  final _portController = TextEditingController();
  final _uuidController = TextEditingController();
  final _alterIdController = TextEditingController(text: '0');

  bool _showManualForm = false;
  String _network = 'tcp';
  bool _tls = false;
  String? _parseError;

  @override
  void initState() {
    super.initState();
    if (widget.server != null) {
      final s = widget.server!;
      _nameController.text = s.name;
      _addressController.text = s.address;
      _portController.text = s.port.toString();
      _uuidController.text = s.uuid;
      _alterIdController.text = s.alterId.toString();
      _network = s.network;
      _tls = s.tls == 'tls';
      _showManualForm = true;
    }
  }

  @override
  void dispose() {
    _vmessLinkController.dispose();
    _nameController.dispose();
    _addressController.dispose();
    _portController.dispose();
    _uuidController.dispose();
    _alterIdController.dispose();
    super.dispose();
  }

  void _importFromLink() {
    setState(() {
      _parseError = null;
    });

    final link = _vmessLinkController.text.trim();
    if (link.isEmpty) {
      setState(() => _parseError = 'Please paste a link');
      return;
    }

    try {
      final server = V2RayServer.fromAnyLink(link);
      Navigator.pop(context, server);
    } catch (e) {
      setState(() {
        _parseError = e.toString().contains('Invalid') ? 'Invalid or unsupported link format' : 'Error: \${e.toString()}';
      });
    }
  }

  void _saveManualServer() {
    if (_formKey.currentState!.validate()) {
      final server = V2RayServer(
        id: widget.server?.id ?? const Uuid().v4(),
        name: _nameController.text.trim(),
        address: _addressController.text.trim(),
        port: int.parse(_portController.text.trim()),
        uuid: _uuidController.text.trim(),
        protocol: widget.server?.protocol ?? 'vmess',
        alterId: int.tryParse(_alterIdController.text.trim()) ?? 0,
        network: _network,
        tls: _tls ? 'tls' : 'none',
        encryption: widget.server?.encryption,
        flow: widget.server?.flow,
      );

      Navigator.pop(context, server);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.server != null ? 'EDIT CONFIG' : 'NEW CONFIG')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (!_showManualForm) ...[
                Text(
                  'LINK DECODER',
                  style: TextStyle(fontSize: 12, letterSpacing: 2, fontWeight: FontWeight.w900, color: Colors.white.withValues(alpha: 0.5)),
                ),
                const SizedBox(height: 16),
                TextField(
                  controller: _vmessLinkController,
                  decoration: const InputDecoration(labelText: 'VMESS / VLESS Link', hintText: 'Paste configuration link here'),
                  maxLines: 4,
                ),
                if (_parseError != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Text(
                      _parseError!,
                      style: const TextStyle(color: AppTheme.errorColor, fontSize: 11, fontWeight: FontWeight.w600),
                    ),
                  ),
                const SizedBox(height: 24),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(onPressed: _importFromLink, child: const Text('AUTO IMPORT')),
                ),
                const SizedBox(height: 32),
                Center(
                  child: TextButton(
                    onPressed: () => setState(() => _showManualForm = true),
                    child: Text(
                      'MANUAL CONFIGURATION',
                      style: TextStyle(
                        fontSize: 11,
                        letterSpacing: 1,
                        fontWeight: FontWeight.w600,
                        color: Colors.white.withValues(alpha: 0.3),
                      ),
                    ),
                  ),
                ),
              ] else
                Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'CORE PARAMETERS',
                        style: TextStyle(
                          fontSize: 12,
                          letterSpacing: 2,
                          fontWeight: FontWeight.w900,
                          color: Colors.white.withValues(alpha: 0.5),
                        ),
                      ),
                      const SizedBox(height: 24),
                      TextFormField(
                        controller: _nameController,
                        decoration: const InputDecoration(labelText: 'Connection Name'),
                        validator: (value) => (value == null || value.isEmpty) ? 'Required' : null,
                      ),
                      const SizedBox(height: 16),
                      Row(
                        children: [
                          Expanded(
                            flex: 3,
                            child: TextFormField(
                              controller: _addressController,
                              decoration: const InputDecoration(labelText: 'Address'),
                              validator: (value) => (value == null || value.isEmpty) ? 'Required' : null,
                            ),
                          ),
                          const SizedBox(width: 16),
                          Expanded(
                            flex: 1,
                            child: TextFormField(
                              controller: _portController,
                              decoration: const InputDecoration(labelText: 'Port'),
                              keyboardType: TextInputType.number,
                              validator: (value) {
                                if (value == null || value.isEmpty) return '??';
                                final port = int.tryParse(value);
                                if (port == null || port < 1 || port > 65535) return '!';
                                return null;
                              },
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: _uuidController,
                        decoration: const InputDecoration(labelText: 'Universal Unique ID'),
                        validator: (value) => (value == null || value.isEmpty) ? 'Required' : null,
                      ),
                      const SizedBox(height: 32),
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'TRANSPORT',
                                  style: TextStyle(
                                    fontSize: 10,
                                    letterSpacing: 1,
                                    fontWeight: FontWeight.w800,
                                    color: Colors.white.withValues(alpha: 0.3),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                DropdownButtonFormField<String>(
                                  initialValue: _network,
                                  items: ['tcp', 'ws', 'grpc']
                                      .map(
                                        (e) => DropdownMenuItem(
                                          value: e,
                                          child: Text(e.toUpperCase(), style: const TextStyle(fontSize: 13, letterSpacing: 1)),
                                        ),
                                      )
                                      .toList(),
                                  onChanged: (v) => setState(() => _network = v!),
                                  decoration: const InputDecoration(contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 12)),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 24),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'TLS',
                                style: TextStyle(
                                  fontSize: 10,
                                  letterSpacing: 1,
                                  fontWeight: FontWeight.w800,
                                  color: Colors.white.withValues(alpha: 0.3),
                                ),
                              ),
                              const SizedBox(height: 4),
                              Switch(
                                value: _tls,
                                onChanged: (v) => setState(() => _tls = v),
                                activeTrackColor: Colors.white12,
                                activeThumbColor: Colors.white,
                              ),
                            ],
                          ),
                        ],
                      ),
                      const SizedBox(height: 48),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton(onPressed: _saveManualServer, child: const Text('SAVE CONFIGURATION')),
                      ),
                      if (widget.server == null)
                        Center(
                          child: Padding(
                            padding: const EdgeInsets.only(top: 16),
                            child: TextButton(
                              onPressed: () => setState(() => _showManualForm = false),
                              child: Text(
                                'BACK TO DECODER',
                                style: TextStyle(fontSize: 11, letterSpacing: 1, color: Colors.white.withValues(alpha: 0.3)),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
`
  },
  {
    id: "changelog-page",
    name: "lib/screens/changelog_page.dart",
    content: `import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_markdown_plus/flutter_markdown_plus.dart';
import '../theme/app_theme.dart';

class ChangelogPage extends StatelessWidget {
  const ChangelogPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('CHANGELOG', style: TextStyle(letterSpacing: 2, fontWeight: FontWeight.bold, fontSize: 16)),
      ),
      body: FutureBuilder<String>(
        future: rootBundle.loadString('CHANGELOG.md'),
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return Center(
              child: Text(
                'Error loading changelog: \${snapshot.error}',
                style: const TextStyle(color: AppTheme.errorColor),
              ),
            );
          }

          if (!snapshot.hasData) {
            return const Center(child: CircularProgressIndicator(color: Colors.white));
          }

          return Markdown(
            data: snapshot.data!,
            styleSheet: MarkdownStyleSheet(
              h1: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold),
              h2: const TextStyle(color: AppTheme.accentColor, fontSize: 20, fontWeight: FontWeight.bold),
              h3: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
              p: TextStyle(color: Colors.white.withValues(alpha: 0.8), fontSize: 14, height: 1.5),
              listBullet: const TextStyle(color: AppTheme.accentColor),
              blockquote: TextStyle(color: Colors.white.withValues(alpha: 0.6), fontStyle: FontStyle.italic),
              code: const TextStyle(
                color: AppTheme.accentColor,
                backgroundColor: Colors.transparent,
                fontFamily: 'monospace',
              ),
              codeblockDecoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(8),
              ),
            ),
          );
        },
      ),
    );
  }
}
`
  },
  {
    id: "home-screen",
    name: "lib/screens/home_screen.dart",
    content: `import 'dart:async';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flaming_cherubim/theme/app_theme.dart';
import '../models/v2ray_server.dart';
import '../models/ping_result.dart';
import '../models/proxy_mode.dart';
import '../services/v2ray_service.dart';
import '../services/storage_service.dart';
import '../services/ping_service.dart';
import '../services/usage_stats_service.dart';
import '../services/ip_info_service.dart';
import '../models/ping_settings.dart';
import '../widgets/server_list_item.dart';
import '../widgets/connection_toggle.dart';
import '../widgets/ping_button.dart';
import 'add_server_screen.dart';
import 'ping_settings_screen.dart';
import 'webview_screen.dart';
import 'logs_page.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final V2RayService _v2rayService = V2RayService();
  final PingService _pingService = PingService();
  final UsageStatsService _usageStatsService = UsageStatsService();
  final IpInfoService _ipInfoService = IpInfoService();
  late StorageService _storageService;

  List<V2RayServer> _servers = [];
  Map<String, PingResult> _pingResults = {};
  String? _selectedServerId;
  bool _isPinging = false;
  int _pingCompleted = 0;
  int _pingTotal = 0;
  PingSettings _pingSettings = PingSettings.defaultSettings;
  String? _customDns;
  bool _proxyOnly = false;
  bool _useSystemDns = true;
  bool _showUsageStats = false;
  bool _censorAddresses = false;
  IpInfo? _ipInfo;
  UsageStats _currentStats = UsageStats(uploadBytes: 0, downloadBytes: 0, memoryMB: 0);
  StreamSubscription<VPNConnectionStatus>? _statusSubscription;
  StreamSubscription<UsageStats>? _statsSubscription;
  ProxyMode _proxyMode = ProxyMode.socks; // macOS proxy mode

  @override
  void initState() {
    super.initState();
    _initializeServices();
  }

  Future<void> _initializeServices() async {
    _storageService = await StorageService.init();
    await _v2rayService.init();

    _statusSubscription = _v2rayService.statusStream.listen((status) {
      if (mounted) {
        setState(() {});

        // Auto-ping on connect/disconnect
        if (status == VPNConnectionStatus.connected || status == VPNConnectionStatus.disconnected) {
          if (_storageService.loadAutoPingEnabled()) {
            _pingAllServers();
          }
        }

        // Update both widgets on status change
        _updateWidgets(status == VPNConnectionStatus.connected);
        
        // Start/stop usage monitoring based on connection
        if (status == VPNConnectionStatus.connected && _showUsageStats) {
          _usageStatsService.startMonitoring();
        } else if (status == VPNConnectionStatus.disconnected) {
          _usageStatsService.stopMonitoring();
          setState(() => _ipInfo = null);
        }

        // Fetch IP on connect
        if (status == VPNConnectionStatus.connected) {
          Future.delayed(const Duration(seconds: 2), () async {
            final info = await _ipInfoService.fetchIpInfo();
            if (mounted && info != null) {
              setState(() => _ipInfo = info);
            }
          });
        }
      }
    });
    
    // Listen to usage stats
    _statsSubscription = _usageStatsService.statsStream.listen((stats) {
      if (mounted) {
        setState(() {
          _currentStats = stats;
        });
      }
    });

    _loadData();
  }

  // Update both rectangular and circle widgets
  Future<void> _updateWidgets(bool isConnected) async {
    const platform = MethodChannel('com.flaming.cherubim/widget');
    try {
      await platform.invokeMethod('updateWidgetState', {'is_connected': isConnected});
      await platform.invokeMethod('updateCircleWidgetState', {'is_connected': isConnected});
    } catch (e) {
      // Widget update failed, but don't interrupt flow
    }
  }

  void _loadData() {
    if (!mounted) return;
    setState(() {
      _servers = _storageService.loadServers();
      _pingResults = _storageService.loadPingResults();
      _selectedServerId = _storageService.loadSelectedServerId();
      _pingSettings = _storageService.loadPingSettings();
      _customDns = _storageService.loadCustomDns();
      _proxyOnly = _storageService.loadProxyOnly();
      _useSystemDns = _storageService.loadUseSystemDns();
      _showUsageStats = _storageService.loadShowUsageStats();
      _censorAddresses = _storageService.loadCensorAddresses();
      _proxyMode = _storageService.loadProxyMode(); // Load proxy mode for macOS
    });
  }

  Future<void> _addServer() async {
    final result = await Navigator.push<V2RayServer>(context, MaterialPageRoute(builder: (context) => const AddServerScreen()));

    if (result != null) {
      await _storageService.addServer(result);
      _loadData();
    }
  }

  Future<void> _editServer(V2RayServer server) async {
    final result = await Navigator.push<V2RayServer>(context, MaterialPageRoute(builder: (context) => AddServerScreen(server: server)));

    if (result != null) {
      await _storageService.updateServer(result);
      _loadData();
    }
  }

  Future<void> _deleteServer(String serverId) async {
    await _storageService.removeServer(serverId);
    if (_selectedServerId == serverId) {
      _selectedServerId = null;
      await _storageService.saveSelectedServerId(null);
    }
    _loadData();
  }

  void _selectServer(String serverId) {
    setState(() {
      // If already selected, unselect it
      if (_selectedServerId == serverId) {
        _selectedServerId = null;
      } else {
        _selectedServerId = serverId;
      }
    });
    _storageService.saveSelectedServerId(_selectedServerId);
  }

  Future<void> _toggleConnection() async {
    try {
      if (_v2rayService.status == VPNConnectionStatus.connected) {
        await _v2rayService.disconnect();
      } else if (_v2rayService.status == VPNConnectionStatus.disconnected || _v2rayService.status == VPNConnectionStatus.error) {
        if (_selectedServerId == null) {
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: const Text('Please select a server first'),
                backgroundColor: AppTheme.accentColor,
                behavior: SnackBarBehavior.floating,
                margin: const EdgeInsets.all(16),
              ),
            );
          }
          return;
        }

        final server = _servers.firstWhere((s) => s.id == _selectedServerId);

        final success = await _v2rayService.connect(
          server,
          customDns: _customDns,
          proxyOnly: _proxyOnly,
          useSystemDns: _useSystemDns,
          proxyMode: Platform.isMacOS ? _proxyMode : null, // Pass proxy mode on macOS
        );

        if (mounted && !success) {
          // Show error dialog with details
          final errorMessage = _v2rayService.lastError ?? 'Unknown error occurred';

          showDialog(
            context: context,
            builder: (context) => AlertDialog(
              title: const Text('Connection Failed'),
              content: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(errorMessage),
                  const SizedBox(height: 16),
                  if (errorMessage.contains('permission'))
                    const Text(
                      'VPN permission is required for system-wide VPN mode. Try enabling Proxy Mode instead.',
                      style: TextStyle(fontSize: 12, fontStyle: FontStyle.italic),
                    )
                  else if (errorMessage.contains('timeout')) ...[
                    const Text(
                      'Server may be unreachable or slow. Try a different server.',
                      style: TextStyle(fontSize: 12, fontStyle: FontStyle.italic),
                    ),
                    const Text('Check the logs for more details.', style: TextStyle(fontSize: 12, fontStyle: FontStyle.italic)),
                  ],
                ],
              ),
              actions: [
                TextButton(onPressed: () => Navigator.pop(context), child: const Text('OK')),
                TextButton(
                  onPressed: () {
                    Navigator.pop(context);
                    _openLogsPage();
                  },
                  child: const Text('View Logs'),
                ),
              ],
            ),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: \$e'), backgroundColor: Colors.red));
      }
    }
  }

  Future<void> _pingAllServers() async {
    if (_servers.isEmpty) return;

    setState(() {
      _isPinging = true;
      _pingCompleted = 0;
      _pingTotal = _servers.length;
    });

    final results = await _pingService.pingAllServers(
      _servers,
      _pingSettings,
      _v2rayService, // Pass V2RayService for accurate pinging
      onProgress: (completed, total) {
        if (mounted) {
          setState(() {
            _pingCompleted = completed;
            _pingTotal = total;
          });
        }
      },
    );

    if (mounted) {
      setState(() {
        _pingResults = results;
        _isPinging = false;
      });
    }

    await _storageService.savePingResults(results);
  }

  Future<void> _openPingSettings() async {
    final result = await Navigator.push<PingSettings>(
      context,
      MaterialPageRoute(builder: (context) => PingSettingsScreen(currentSettings: _pingSettings)),
    );

    if (result != null) {
      if (!mounted) return;
      setState(() {
        _pingSettings = result;
      });
      await _storageService.savePingSettings(result);
      _loadData(); // Reload to pick up custom DNS
    }
  }

  void _openWebView() {
    Navigator.push(context, MaterialPageRoute(builder: (context) => const WebViewScreen()));
  }

  void _openLogsPage() {
    Navigator.push(context, MaterialPageRoute(builder: (context) => const LogsPage()));
  }

  String _getConnectionStatusText() {
    switch (_v2rayService.status) {
      case VPNConnectionStatus.connected:
        if (_proxyOnly) {
          return 'CONNECTED (Proxy Mode - localhost:10808)';
        }
        return 'CONNECTED (VPN Mode - System-wide)';
      case VPNConnectionStatus.connecting:
        return 'CONNECTING...';
      case VPNConnectionStatus.disconnecting:
        return 'DISCONNECTING...';
      case VPNConnectionStatus.error:
        final error = _v2rayService.lastError ?? 'FAILED';
        // Truncate long error messages for status display
        final shortError = error.length > 50 ? '\${error.substring(0, 47)}...' : error;
        return 'ERROR: \$shortError';
      case VPNConnectionStatus.disconnected:
        return 'READY';
    }
  }

  void _showServerActions(V2RayServer server) {
    showModalBottomSheet(
      context: context,
      backgroundColor: AppTheme.surfaceColor,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 12),
            Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(2)),
            ),
            const SizedBox(height: 16),
            ListTile(
              leading: const Icon(Icons.edit_outlined),
              title: const Text('Edit Connection'),
              onTap: () {
                Navigator.pop(context);
                _editServer(server);
              },
            ),
            ListTile(
              leading: const Icon(Icons.share_outlined),
              title: const Text('Share Connection Link'),
              onTap: () {
                Navigator.pop(context);
                _shareServerLink(server);
              },
            ),
            ListTile(
              leading: Icon(Icons.delete_outline, color: AppTheme.errorColor),
              title: Text('Delete Server', style: TextStyle(color: AppTheme.errorColor)),
              onTap: () {
                Navigator.pop(context);
                _deleteServer(server.id);
              },
            ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
  }

  Future<void> _shareServerLink(V2RayServer server) async {
    final shareLink = server.toShareLink();
    await Clipboard.setData(ClipboardData(text: shareLink));

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Connection link copied to clipboard'),
          duration: const Duration(seconds: 2),
          action: SnackBarAction(
            label: 'View',
            onPressed: () {
              showDialog(
                context: context,
                builder: (context) => AlertDialog(
                  backgroundColor: AppTheme.surfaceColor,
                  title: const Text('Share Link'),
                  content: SingleChildScrollView(
                    child: SelectableText(shareLink, style: const TextStyle(fontFamily: 'monospace', fontSize: 11)),
                  ),
                  actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Close'))],
                ),
              );
            },
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        centerTitle: false,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Flaming Cherubim', style: TextStyle(letterSpacing: 2, fontSize: 20, fontWeight: FontWeight.w900)),
            Row(
              children: [
                if (_v2rayService.status == VPNConnectionStatus.connecting) ...[
                  const SizedBox(width: 10, height: 10, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)),
                  const SizedBox(width: 8),
                ],
                if (_v2rayService.status == VPNConnectionStatus.connected) ...[
                  // IP & Flag
                  if (_ipInfo != null) ...[
                      Text(
                        '\${_ipInfo!.flagEmoji} \${_censorAddresses ? _censorString(_ipInfo!.ip) : _ipInfo!.ip}',
                        style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, fontFamily: 'monospace'),
                      ),
                    const SizedBox(width: 12),
                    Container(width: 1, height: 10, color: Colors.white.withValues(alpha: 0.2)),
                    const SizedBox(width: 12),
                  ],

                  // Usage Stats or Mode
                  if (_showUsageStats)
                    Row(
                      children: [
                        Icon(Icons.arrow_upward, size: 10, color: Colors.white.withValues(alpha: 0.5)),
                        const SizedBox(width: 4),
                        Text(
                          _currentStats.uploadFormatted,
                          style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w600, fontFamily: 'monospace'),
                        ),
                        const SizedBox(width: 8),
                        Icon(Icons.arrow_downward, size: 10, color: Colors.white.withValues(alpha: 0.5)),
                        const SizedBox(width: 4),
                        Text(
                          _currentStats.downloadFormatted,
                          style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w600, fontFamily: 'monospace'),
                        ),
                      ],
                    )
                  else
                    Text(
                      _proxyOnly ? 'PROXY LOCALHOST:10808' : 'SYSTEM TUNNEL',
                      style: TextStyle(
                        fontSize: 10,
                        letterSpacing: 1,
                        fontWeight: FontWeight.w600,
                        color: AppTheme.successColor.withValues(alpha: 0.8),
                      ),
                    ),
                ] else
                  Text(
                    _getConnectionStatusText(),
                    style: TextStyle(
                      fontSize: 10,
                      letterSpacing: 1.2,
                      fontWeight: FontWeight.w600,
                      color: Colors.white.withValues(alpha: 0.5),
                    ),
                  ),
              ],
            ),
          ],
        ),
        actions: [
          PingButton(isPinging: _isPinging, completedCount: _pingCompleted, totalCount: _pingTotal, onPressed: _pingAllServers),
          IconButton(icon: const Icon(Icons.tune, size: 20), onPressed: _openPingSettings, tooltip: 'Ping Settings'),
          IconButton(icon: const Icon(Icons.description_outlined, size: 20), onPressed: _openLogsPage, tooltip: 'View Logs'),
          IconButton(icon: const Icon(Icons.public, size: 20), onPressed: _openWebView, tooltip: 'Open Browser'),
        ],
      ),
      body: Column(
        children: [
          // Show toggle on Android, proxy mode selector on macOS
          if (Platform.isAndroid) _buildProxyToggle(),
          if (Platform.isMacOS) _buildMacOSProxyModeSelector(),
          Expanded(child: _buildServerList()),
        ],
      ),
      bottomNavigationBar: SafeArea(
        top: false,
        child: ConnectionToggle(
          status: _v2rayService.status,
          isConnecting: false, // Managed by status
          hasSelectedServer: _selectedServerId != null,
          onToggle: _toggleConnection,
        ),
      ),
    );
  }

  Widget _buildServerList() {
    return ListView.builder(
      padding: const EdgeInsets.only(top: 0, bottom: 20),
      itemCount: _servers.length + 1,
      itemBuilder: (context, index) {
        // Add Server Tile at the end
        if (index == _servers.length) {
          return Padding(
            padding: const EdgeInsets.only(top: 8, bottom: 32),
            child: InkWell(
              onTap: _addServer,
              borderRadius: BorderRadius.circular(12),
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: 16),
                padding: const EdgeInsets.symmetric(vertical: 20),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Colors.white.withValues(alpha: 0.1), width: 1, style: BorderStyle.solid),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.add_circle_outline, color: Colors.white.withValues(alpha: 0.3), size: 20),
                    const SizedBox(width: 12),
                    Text(
                      'ADD NEW DESTINATION',
                      style: TextStyle(
                        fontSize: 12,
                        letterSpacing: 2,
                        fontWeight: FontWeight.w800,
                        color: Colors.white.withValues(alpha: 0.3),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }

        final server = _servers[index];
        final pingResult = _pingResults[server.id];
        final isSelected = server.id == _selectedServerId;

        return ServerListItem(
          server: server,
          pingResult: pingResult,
          isSelected: isSelected,
          onTap: () => _selectServer(server.id),
          onLongPress: () => _showServerActions(server),
          onDelete: () => _deleteServer(server.id),
          censorAddress: _censorAddresses,
        );
      },
    );
  }

  Widget _buildProxyToggle() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      color: Colors.black,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Icon(_proxyOnly ? Icons.alt_route : Icons.vpn_lock, size: 18, color: Colors.white.withValues(alpha: 0.5)),
              const SizedBox(width: 12),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _proxyOnly ? 'PROXY ONLY MODE' : 'SYSTEM VPN MODE',
                    style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 1.2),
                  ),
                  Text(
                    _proxyOnly ? 'No TUN interface, only local proxy' : 'VPN tunnel for entire device',
                    style: TextStyle(fontSize: 8, color: Colors.white.withValues(alpha: 0.3)),
                  ),
                ],
              ),
            ],
          ),
          Switch(
            value: _proxyOnly,
            onChanged: (value) async {
              setState(() {
                _proxyOnly = value;
              });
              await _storageService.saveProxyOnly(value);
            },
            activeThumbColor: AppTheme.accentColor,
            activeTrackColor: AppTheme.accentColor.withValues(alpha: 0.2),
          ),
        ],
      ),
    );
  }

  Widget _buildMacOSProxyModeSelector() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      color: Colors.black,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.settings_ethernet, size: 16, color: Colors.white.withValues(alpha: 0.5)),
              const SizedBox(width: 8),
              const Text(
                'PROXY TYPE',
                style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 1.2),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: ProxyMode.values.map((mode) {
              final isSelected = _proxyMode == mode;
              return Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: InkWell(
                    onTap: () async {
                      setState(() {
                        _proxyMode = mode;
                      });
                      await _storageService.saveProxyMode(mode);
                    },
                    borderRadius: BorderRadius.circular(8),
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      decoration: BoxDecoration(
                        color: isSelected 
                            ? AppTheme.accentColor.withValues(alpha: 0.2)
                            : Colors.white.withValues(alpha: 0.05),
                        border: Border.all(
                          color: isSelected 
                              ? AppTheme.accentColor
                              : Colors.white.withValues(alpha: 0.1),
                          width: isSelected ? 2 : 1,
                        ),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        mode.displayName,
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: isSelected ? FontWeight.w900 : FontWeight.w600,
                          letterSpacing: 1.2,
                          color: isSelected 
                              ? AppTheme.accentColor
                              : Colors.white.withValues(alpha: 0.6),
                        ),
                      ),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  String _censorString(String input) {
    if (input.length <= 8) return input;
    return '\${input.substring(0, 4)}***\${input.substring(input.length - 4)}';
  }

  @override
  void dispose() {
    _statusSubscription?.cancel();
    _statsSubscription?.cancel();
    _usageStatsService.dispose();
    _v2rayService.dispose();
    super.dispose();
  }
}
`
  },
  {
    id: "logs-page",
    name: "lib/screens/logs_page.dart",
    content: `import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../services/logger_service.dart';
import '../theme/app_theme.dart';

class LogsPage extends StatefulWidget {
  const LogsPage({super.key});

  @override
  State<LogsPage> createState() => _LogsPageState();
}

class _LogsPageState extends State<LogsPage> {
  late final LoggerService _loggerService;
  final ScrollController _scrollController = ScrollController();
  bool _autoScroll = true;

  @override
  void initState() {
    super.initState();
    _loggerService = LoggerService();

    // Listen for new logs and scroll to bottom
    _loggerService.logsStream.listen((_) {
      if (_autoScroll && mounted) {
        _scrollToBottom();
      }
    });

    // Initial scroll after build
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_autoScroll && mounted) {
        _scrollToBottom(immediate: true);
      }
    });
  }

  void _scrollToBottom({bool immediate = false}) {
    Future.delayed(Duration(milliseconds: immediate ? 0 : 100), () {
      if (_scrollController.hasClients) {
        if (immediate) {
          _scrollController.jumpTo(_scrollController.position.maxScrollExtent);
        } else {
          _scrollController.animateTo(
            _scrollController.position.maxScrollExtent,
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeOut,
          );
        }
      }
    });
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  Color _getLevelColor(String level) {
    switch (level) {
      case 'ERROR':
        return AppTheme.errorColor;
      case 'WARNING':
        return Colors.orange;
      case 'DEBUG':
        return Colors.grey;
      default:
        return Colors.white.withValues(alpha: 0.7);
    }
  }

  void _copyLogsToClipboard() {
    final allLogs = _loggerService.getAllLogsAsString();
    Clipboard.setData(ClipboardData(text: allLogs)).then((_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Logs copied to clipboard'), duration: Duration(seconds: 2)));
    });
  }

  void _copySingleLogToClipboard(String message) {
    Clipboard.setData(ClipboardData(text: message)).then((_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Log message copied to clipboard'),
          backgroundColor: AppTheme.accentColor.withValues(alpha: 0.9),
          behavior: SnackBarBehavior.floating,
          duration: const Duration(seconds: 1),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
          width: 250,
        ),
      );
    });
  }

  void _clearLogs() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AppTheme.surfaceColor,
        title: const Text('Clear Logs'),
        content: const Text('Are you sure you want to clear all logs?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          TextButton(
            onPressed: () {
              _loggerService.clearLogs();
              Navigator.pop(context);
              if (mounted) setState(() {});
            },
            child: Text('Clear', style: TextStyle(color: AppTheme.errorColor)),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Session Logs'),
        centerTitle: true,
        actions: [
          IconButton(icon: const Icon(Icons.content_copy, size: 20), onPressed: _copyLogsToClipboard, tooltip: 'Copy all logs'),
          IconButton(icon: const Icon(Icons.delete_outline, size: 20), onPressed: _clearLogs, tooltip: 'Clear logs'),
        ],
      ),
      body: StreamBuilder<dynamic>(
        stream: _loggerService.logsStream,
        builder: (context, snapshot) {
          final logs = _loggerService.logs;

          if (logs.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.description_outlined, size: 48, color: Colors.white.withValues(alpha: 0.2)),
                  const SizedBox(height: 16),
                  Text('No logs yet', style: TextStyle(color: Colors.white.withValues(alpha: 0.5), fontSize: 16)),
                ],
              ),
            );
          }

          return Column(
            children: [
              // Log count and auto-scroll toggle
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.03),
                  border: Border(bottom: BorderSide(color: Colors.white.withValues(alpha: 0.1))),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      '\${logs.length} log\${logs.length == 1 ? '' : 's'}',
                      style: TextStyle(fontSize: 12, color: Colors.white.withValues(alpha: 0.6), fontWeight: FontWeight.w500),
                    ),
                    Row(
                      children: [
                        Text('Auto-scroll', style: TextStyle(fontSize: 12, color: Colors.white.withValues(alpha: 0.6))),
                        const SizedBox(width: 8),
                        Switch(
                          value: _autoScroll,
                          onChanged: (value) {
                            setState(() => _autoScroll = value);
                          },
                          activeThumbColor: AppTheme.accentColor,
                          activeTrackColor: AppTheme.accentColor.withValues(alpha: 0.2),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              // Logs list
              Expanded(
                child: ListView.builder(
                  controller: _scrollController,
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  itemCount: logs.length,
                  itemBuilder: (context, index) {
                    final log = logs[index];
                    final levelColor = _getLevelColor(log.level);

                    return Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                      child: Material(
                        color: Colors.transparent,
                        child: InkWell(
                          onLongPress: () => _copySingleLogToClipboard(log.message),
                          borderRadius: BorderRadius.circular(8),
                          child: Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.02),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: levelColor.withValues(alpha: 0.1), width: 0.5),
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                // Time
                                Text(
                                  log.formattedTime,
                                  style: TextStyle(fontSize: 11, color: Colors.white.withValues(alpha: 0.4), fontFamily: 'monospace'),
                                ),
                                const SizedBox(width: 12),
                                // Level badge
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: levelColor.withValues(alpha: 0.1),
                                    borderRadius: BorderRadius.circular(4),
                                    border: Border.all(color: levelColor.withValues(alpha: 0.3), width: 0.5),
                                  ),
                                  child: Text(
                                    log.level,
                                    style: TextStyle(fontSize: 9, color: levelColor, fontWeight: FontWeight.w600, fontFamily: 'monospace'),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                // Message
                                Expanded(
                                  child: Text(
                                    log.message,
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: Colors.white.withValues(alpha: 0.8),
                                      height: 1.4,
                                      fontFamily: 'monospace',
                                    ),
                                    maxLines: null,
                                    softWrap: true,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
`
  },
  {
    id: "ping-settings-screen",
    name: "lib/screens/ping_settings_screen.dart",
    content: `import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import '../models/ping_settings.dart';
import '../models/dns_preset.dart';
import '../services/storage_service.dart';
import '../services/v2ray_service.dart';
import '../theme/app_theme.dart';
import 'changelog_page.dart';

class PingSettingsScreen extends StatefulWidget {
  final PingSettings currentSettings;

  const PingSettingsScreen({super.key, required this.currentSettings});

  @override
  State<PingSettingsScreen> createState() => _PingSettingsScreenState();
}

class _PingSettingsScreenState extends State<PingSettingsScreen> {
  late int _chunkSize;
  late int _timeoutPerPing;
  late int _pingSize;
  late int _timeoutPerChunk;
  late int _retryCount;
  late bool _useCustomDns;
  late bool _autoPingEnabled;
  late bool _showUsageStats;
  late bool _censorAddresses;
  PackageInfo _packageInfo = PackageInfo(
    appName: 'Unknown',
    packageName: 'Unknown',
    version: 'Unknown',
    buildNumber: 'Unknown',
    buildSignature: 'Unknown',
    installerStore: 'Unknown',
  );
  final TextEditingController _dnsController = TextEditingController();

  List<DnsPreset> _dnsPresets = [];

  final List<DnsPreset> _defaultPresets = [
    DnsPreset(id: 'shecan', name: 'Shecan.ir', address: '178.22.122.100, 185.51.200.2'),
    DnsPreset(id: 'google', name: 'Google DNS', address: '8.8.8.8, 8.8.4.4'),
    DnsPreset(id: 'cloudflare', name: 'Cloudflare', address: '1.1.1.1, 1.0.0.1'),
    DnsPreset(id: 'adguard', name: 'AdGuard', address: '94.140.14.14, 94.140.15.15'),
    DnsPreset(id: 'quad9', name: 'Quad9', address: '9.9.9.9, 149.112.112.112'),
  ];

  @override
  void initState() {
    super.initState();
    _chunkSize = widget.currentSettings.chunkSize;
    _timeoutPerPing = widget.currentSettings.timeoutPerPing;
    _pingSize = widget.currentSettings.pingSize;
    _timeoutPerChunk = widget.currentSettings.timeoutPerChunk;
    _retryCount = widget.currentSettings.retryCount;
    _useCustomDns = false;
    _autoPingEnabled = true;
    _showUsageStats = false;
    _censorAddresses = false;
    _initializeData();
  }

  Future<void> _initializeData() async {
    final storage = await StorageService.init();
    final systemDns = storage.loadUseSystemDns();
    final presets = storage.loadDnsPresets();

    setState(() {
      _dnsController.text = storage.loadCustomDns() ?? '';
      _useCustomDns = !systemDns;
      _autoPingEnabled = storage.loadAutoPingEnabled();
      _showUsageStats = storage.loadShowUsageStats();
      _censorAddresses = storage.loadCensorAddresses();
      _dnsPresets = presets.isEmpty ? _defaultPresets : presets;
    });

    final info = await PackageInfo.fromPlatform();
    setState(() {
      _packageInfo = info;
    });
  }

  void _saveSettings() async {
    final storage = await StorageService.init();
    await storage.saveCustomDns(_dnsController.text.trim());
    await storage.saveUseSystemDns(!_useCustomDns);
    await storage.saveAutoPingEnabled(_autoPingEnabled);
    await storage.saveShowUsageStats(_showUsageStats);
    await storage.saveCensorAddresses(_censorAddresses);
    await storage.saveDnsPresets(_dnsPresets);

    final settings = PingSettings(
      chunkSize: _chunkSize,
      timeoutPerPing: _timeoutPerPing,
      pingSize: _pingSize,
      timeoutPerChunk: _timeoutPerChunk,
      retryCount: _retryCount,
    );
    if (mounted) {
      Navigator.pop(context, settings);
    }
  }

  void _resetToDefaults() {
    setState(() {
      _chunkSize = PingSettings.defaultSettings.chunkSize;
      _timeoutPerPing = PingSettings.defaultSettings.timeoutPerPing;
      _pingSize = PingSettings.defaultSettings.pingSize;
      _timeoutPerChunk = PingSettings.defaultSettings.timeoutPerChunk;
      _retryCount = PingSettings.defaultSettings.retryCount;
    });
  }

  void _addDnsPreset() {
    final nameController = TextEditingController();
    final addressController = TextEditingController();

    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AppTheme.surfaceColor,
        title: const Text('Add DNS Preset'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameController,
              decoration: const InputDecoration(labelText: 'Name (e.g. Shecan)'),
              textCapitalization: TextCapitalization.words,
            ),
            const SizedBox(height: 16),
            TextField(
              controller: addressController,
              decoration: const InputDecoration(labelText: 'Address (e.g. 1.1.1.1)'),
              keyboardType: TextInputType.number,
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () {
              if (nameController.text.isNotEmpty && addressController.text.isNotEmpty) {
                setState(() {
                  _dnsPresets.add(
                    DnsPreset(
                      id: DateTime.now().millisecondsSinceEpoch.toString(),
                      name: nameController.text.trim(),
                      address: addressController.text.trim(),
                    ),
                  );
                });
                Navigator.pop(context);
              }
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }

  void _removeDnsPreset(String id) {
    if (_dnsPresets.length <= 1) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('At least one DNS preset is required')));
      return;
    }
    setState(() {
      _dnsPresets.removeWhere((p) => p.id == id);
    });
  }

  void _selectDnsPreset(DnsPreset preset) {
    setState(() {
      _dnsController.text = preset.address;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('SETTINGS'),
        actions: [
          TextButton(
            onPressed: _resetToDefaults,
            child: Text(
              'RESET',
              style: TextStyle(color: Colors.white.withValues(alpha: 0.5), fontSize: 12, letterSpacing: 1, fontWeight: FontWeight.w700),
            ),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
          children: [
            _buildSectionHeader('BATCH PROCESSING'),
            const SizedBox(height: 24),

            // Chunk Size
            _buildSliderSetting(
              label: 'CONCURRENCY',
              description: 'Number of parallel ICMP requests',
              value: _chunkSize.toDouble(),
              min: 1,
              max: 10,
              divisions: 9,
              displayValue: '\$_chunkSize UNITS',
              onChanged: (value) => setState(() => _chunkSize = value.round()),
            ),

            const SizedBox(height: 40),
            _buildSectionHeader('PACKET TIMEOUTS'),
            const SizedBox(height: 24),

            // Timeout per Ping
            _buildSliderSetting(
              label: 'REQUEST TIMEOUT',
              description: 'Max wait time for individual reply',
              value: _timeoutPerPing.toDouble(),
              min: 1,
              max: 15,
              divisions: 14,
              displayValue: '\${_timeoutPerPing}S',
              onChanged: (value) => setState(() => _timeoutPerPing = value.round()),
            ),

            const SizedBox(height: 32),

            // Timeout per Chunk
            _buildSliderSetting(
              label: 'BATCH TIMEOUT',
              description: 'Max time for a group of servers',
              value: _timeoutPerChunk.toDouble(),
              min: 5,
              max: 60,
              divisions: 11,
              displayValue: '\${_timeoutPerChunk}S',
              onChanged: (value) => setState(() => _timeoutPerChunk = value.round()),
            ),

            const SizedBox(height: 32),
            _buildCustomDnsToggle(),

            if (_useCustomDns) ...[const SizedBox(height: 24), _buildDnsPresetsList()],

            const SizedBox(height: 32),
            _buildSectionHeader('SYSTEM'),
            const SizedBox(height: 24),
            _buildAutoPingToggle(),
            const SizedBox(height: 16),
            _buildUsageStatsToggle(),
            const SizedBox(height: 16),
            _buildCensorToggle(),
            
            const SizedBox(height: 48),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(onPressed: _saveSettings, child: const Text('APPLY SETTINGS')),
            ),

            const SizedBox(height: 48),
            _buildAboutSection(),

            const SizedBox(height: 64),
            _buildSystemResetSection(),
          ],
        ),
      ),
    );
  }

  Widget _buildSectionHeader(String title) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: TextStyle(fontSize: 12, letterSpacing: 2, fontWeight: FontWeight.w900, color: Colors.white.withValues(alpha: 0.5)),
        ),
        const SizedBox(height: 8),
        Container(width: 40, height: 1, color: Colors.white.withValues(alpha: 0.1)),
      ],
    );
  }

  Widget _buildSliderSetting({
    required String label,
    required String description,
    required double value,
    required double min,
    required double max,
    required int divisions,
    required String displayValue,
    required ValueChanged<double> onChanged,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, letterSpacing: 1)),
                Text(description, style: TextStyle(fontSize: 11, color: Colors.white.withValues(alpha: 0.3))),
              ],
            ),
            Text(
              displayValue,
              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: AppTheme.successColor),
            ),
          ],
        ),
        const SizedBox(height: 12),
        SliderTheme(
          data: SliderTheme.of(context).copyWith(
            trackHeight: 2,
            thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 6),
            overlayShape: const RoundSliderOverlayShape(overlayRadius: 16),
            activeTrackColor: Colors.white,
            inactiveTrackColor: Colors.white.withValues(alpha: 0.05),
            thumbColor: Colors.white,
            overlayColor: Colors.white.withValues(alpha: 0.1),
          ),
          child: Slider(value: value, min: min, max: max, divisions: divisions, onChanged: onChanged),
        ),
      ],
    );
  }

  Widget _buildCustomDnsToggle() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.05), borderRadius: BorderRadius.circular(12)),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Icon(_useCustomDns ? Icons.settings_ethernet : Icons.dns_outlined, size: 18, color: Colors.white.withValues(alpha: 0.5)),
              const SizedBox(width: 12),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('CUSTOM DNS', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 1.2)),
                  Text('Manually define DNS providers', style: TextStyle(fontSize: 8, color: Colors.white.withValues(alpha: 0.3))),
                ],
              ),
            ],
          ),
          Switch(
            value: _useCustomDns,
            onChanged: (value) => setState(() => _useCustomDns = value),
            activeThumbColor: AppTheme.accentColor,
            activeTrackColor: AppTheme.accentColor.withValues(alpha: 0.2),
          ),
        ],
      ),
    );
  }

  Widget _buildAutoPingToggle() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.05), borderRadius: BorderRadius.circular(12)),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Icon(Icons.speed_outlined, size: 18, color: Colors.white.withValues(alpha: 0.5)),
              const SizedBox(width: 12),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('AUTO PING', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 1.2)),
                  Text('Ping servers on connect/disconnect', style: TextStyle(fontSize: 8, color: Colors.white.withValues(alpha: 0.3))),
                ],
              ),
            ],
          ),
          Switch(
            value: _autoPingEnabled,
            onChanged: (value) => setState(() => _autoPingEnabled = value),
            activeThumbColor: AppTheme.accentColor,
            activeTrackColor: AppTheme.accentColor.withValues(alpha: 0.2),
          ),
        ],
      ),
    );
  }

  Widget _buildUsageStatsToggle() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.05), borderRadius: BorderRadius.circular(12)),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Icon(Icons.data_usage_outlined, size: 18, color: Colors.white.withValues(alpha: 0.5)),
              const SizedBox(width: 12),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('USAGE STATS', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 1.2)),
                  Text('Show speed and memory usage in header', style: TextStyle(fontSize: 8, color: Colors.white.withValues(alpha: 0.3))),
                ],
              ),
            ],
          ),
          Switch(
            value: _showUsageStats,
            onChanged: (value) => setState(() => _showUsageStats = value),
            activeThumbColor: AppTheme.accentColor,
            activeTrackColor: AppTheme.accentColor.withValues(alpha: 0.2),
          ),
        ],
      ),
    );
  }

  Widget _buildCensorToggle() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.05), borderRadius: BorderRadius.circular(12)),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Icon(Icons.privacy_tip_outlined, size: 18, color: Colors.white.withValues(alpha: 0.5)),
              const SizedBox(width: 12),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('CENSOR ADDRESSES', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 1.2)),
                  Text('Hide middle characters with asterisks', style: TextStyle(fontSize: 8, color: Colors.white.withValues(alpha: 0.3))),
                ],
              ),
            ],
          ),
          Switch(
            value: _censorAddresses,
            onChanged: (value) => setState(() => _censorAddresses = value),
            activeThumbColor: AppTheme.accentColor,
            activeTrackColor: AppTheme.accentColor.withValues(alpha: 0.2),
          ),
        ],
      ),
    );
  }

  Widget _buildDnsPresetsList() {
    return Column(
      children: [
        ..._dnsPresets.map((preset) {
          final isSelected = _dnsController.text.trim() == preset.address;
          return _buildDnsPresetCard(preset, isSelected);
        }),
        const SizedBox(height: 8),
        _buildAddPresetButton(),
      ],
    );
  }

  Widget _buildDnsPresetCard(DnsPreset preset, bool isSelected) {
    return Container(
      margin: const EdgeInsets.symmetric(vertical: 4),
      decoration: BoxDecoration(
        color: isSelected ? Colors.white.withValues(alpha: 0.05) : Colors.transparent,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: isSelected ? Colors.white.withValues(alpha: 0.2) : Colors.white.withValues(alpha: 0.05), width: 1),
      ),
      child: InkWell(
        onTap: () => _selectDnsPreset(preset),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              // Selection Indicator
              Container(
                width: 4,
                height: 24,
                decoration: BoxDecoration(
                  color: isSelected ? AppTheme.accentColor : Colors.transparent,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const SizedBox(width: 16),

              // Preset Details
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      preset.name,
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                        color: isSelected ? Colors.white : Colors.white.withValues(alpha: 0.9),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      preset.address,
                      style: TextStyle(fontSize: 11, color: Colors.white.withValues(alpha: 0.5), fontFamily: 'monospace'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),

              // Remove Action
              IconButton(
                icon: const Icon(Icons.close, size: 18),
                onPressed: () => _removeDnsPreset(preset.id),
                color: Colors.white.withValues(alpha: 0.2),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildAddPresetButton() {
    return InkWell(
      onTap: _addDnsPreset,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 16),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: Colors.white.withValues(alpha: 0.1), width: 1, style: BorderStyle.solid),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.add_circle_outline, color: Colors.white.withValues(alpha: 0.3), size: 18),
            const SizedBox(width: 12),
            Text(
              'ADD NEW PRESET',
              style: TextStyle(fontSize: 10, letterSpacing: 2, fontWeight: FontWeight.w800, color: Colors.white.withValues(alpha: 0.3)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildAboutSection() {
    return Column(
      children: [
        _buildSectionHeader('ABOUT'),
        const SizedBox(height: 24),
        Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.03),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
          ),
          child: Column(
            children: [
              GestureDetector(
                onTap: () => _launchURL('https://github.com/danial2026/v2ray_client/'),
                child: Row(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: Image.asset(
                        'assets/logo.png',
                        width: 48,
                        height: 48,
                        fit: BoxFit.cover,
                        errorBuilder: (context, error, stackTrace) {
                          return const Icon(Icons.info_outline, color: AppTheme.accentColor, size: 36);
                        },
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Flaming Cherubim', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, letterSpacing: 0.5)),
                          GestureDetector(
                            onTap: () => _launchURL('https://www.danials.org/'),
                            child: Text(
                              'v\${_packageInfo.version}',
                              style: TextStyle(
                                fontSize: 12,
                                color: Colors.white.withValues(alpha: 0.4),
                                fontWeight: FontWeight.w600,
                                decoration: TextDecoration.underline,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              const Divider(color: Colors.white10),
              const SizedBox(height: 16),
              _buildAboutItem(label: 'DEVELOPER', value: 'Danial', icon: Icons.person_outline),
              const SizedBox(height: 12),
              _buildAboutItem(
                label: 'VERSION',
                value: 'v\${_packageInfo.version}',
                icon: Icons.info_outline,
                onTap: () {
                  Navigator.push(context, MaterialPageRoute(builder: (context) => const ChangelogPage()));
                },
              ),
              const SizedBox(height: 12),
              _buildAboutItem(
                label: 'WEBSITE',
                value: 'https://danials.org',
                icon: Icons.language,
                isLink: true,
                onTap: () => _launchURL('https://www.danials.org/'),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildAboutItem({required String label, required String value, required IconData icon, bool isLink = false, VoidCallback? onTap}) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(
          children: [
            Icon(icon, size: 16, color: Colors.white.withValues(alpha: 0.3)),
            const SizedBox(width: 12),
            Text(
              label,
              style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 1, color: Colors.white.withValues(alpha: 0.3)),
            ),
            const Spacer(),
            Text(
              value,
              style: TextStyle(
                fontSize: isLink ? 16 : 13,
                fontWeight: isLink ? FontWeight.w700 : FontWeight.w600,
                color: isLink ? Colors.white : Colors.white.withValues(alpha: 0.7),
                decoration: isLink ? TextDecoration.underline : null,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _launchURL(String url) async {
    try {
      final uri = Uri.parse(url);
      if (await canLaunchUrl(uri)) {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      } else {
        await launchUrl(uri, mode: LaunchMode.platformDefault);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Could not open URL: \$e')));
      }
    }
  }

  Widget _buildSystemResetSection() {
    return Column(
      children: [
        _buildSectionHeader('DANGER ZONE'),
        const SizedBox(height: 24),
        Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: AppTheme.errorColor.withValues(alpha: 0.05),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: AppTheme.errorColor.withValues(alpha: 0.1)),
          ),
          child: Column(
            children: [
              const Icon(Icons.restart_alt_rounded, size: 48, color: AppTheme.errorColor),
              const SizedBox(height: 16),
              const Text(
                'System Reset',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppTheme.errorColor),
              ),
              const SizedBox(height: 8),
              Text(
                'If the VPN is stuck or crashing, this will force stop all connections and relaunch the app.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 12, color: Colors.white.withValues(alpha: 0.6)),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.errorColor.withValues(alpha: 0.1),
                    foregroundColor: AppTheme.errorColor,
                    shadowColor: Colors.transparent,
                    side: BorderSide(color: AppTheme.errorColor.withValues(alpha: 0.5)),
                  ),
                  onPressed: () {
                    showDialog(
                      context: context,
                      builder: (context) => AlertDialog(
                        backgroundColor: AppTheme.surfaceColor,
                        title: const Text('Confirm Reset', style: TextStyle(color: AppTheme.errorColor)),
                        content: const Text(
                          'This will forcefully terminate all VPN processes and close the application. You will need to manually open the app again.',
                          style: TextStyle(color: Colors.white70),
                        ),
                        actions: [
                          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
                          ElevatedButton(
                            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.errorColor),
                            onPressed: () {
                              Navigator.pop(context);
                              V2RayService().fullSystemReset();
                            },
                            child: const Text('RESET & RELAUNCH'),
                          ),
                        ],
                      ),
                    );
                  },
                  child: const Text('RESET VPN & RELAUNCH APP'),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  @override
  void dispose() {
    _dnsController.dispose();
    super.dispose();
  }
}
`
  },
  {
    id: "webview-screen",
    name: "lib/screens/webview_screen.dart",
    content: `import 'dart:io';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../theme/app_theme.dart';
import '../services/storage_service.dart';

class WebViewScreen extends StatefulWidget {
  final String initialUrl;

  const WebViewScreen({
    super.key,
    this.initialUrl = 'https://danials.org/network',
  });

  @override
  State<WebViewScreen> createState() => _WebViewScreenState();
}

class _WebViewScreenState extends State<WebViewScreen> {
  late final WebViewController _controller;
  final TextEditingController _urlController = TextEditingController();
  bool _isLoading = true;
  double _progress = 0;
  String _currentUrl = '';
  List<String> _history = [];

  @override
  void initState() {
    super.initState();
    _currentUrl = widget.initialUrl;
    _urlController.text = _currentUrl;
    _loadHistory();

    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted);
    
    if (!Platform.isMacOS) {
      _controller.setBackgroundColor(Colors.black);
    }
    
    _controller
      ..setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (NavigationRequest request) {
            final url = request.url.toLowerCase();
            if (url.endsWith('.pdf') ||
                url.endsWith('.zip') ||
                url.endsWith('.apk') ||
                url.endsWith('.dmg') ||
                url.endsWith('.iso')) {
              _launchExternal(request.url);
              return NavigationDecision.prevent;
            }
            return NavigationDecision.navigate;
          },
          onProgress: (int progress) {
            setState(() {
              _progress = progress / 100;
            });
          },
          onPageStarted: (String url) {
            setState(() {
              _isLoading = true;
              _currentUrl = url;
              _urlController.text = url;
            });
          },
          onPageFinished: (String url) {
            setState(() {
              _isLoading = false;
              _currentUrl = url;
            });
            _addToHistory(url);
          },
          onWebResourceError: (WebResourceError error) {
            if (mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                    content: Text('Error: \${error.description}'),
                    backgroundColor: AppTheme.errorColor),
              );
            }
          },
        ),
      )
      ..loadRequest(Uri.parse(widget.initialUrl));
  }

  void _loadUrl(String url) {
    if (url.isEmpty) return;

    String finalUrl = url;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      finalUrl = 'https://\$url';
    }

    _controller.loadRequest(Uri.parse(finalUrl));
  }

  Future<void> _loadHistory() async {
    final storage = await StorageService.init();
    setState(() {
      _history = storage.loadUrlHistory();
    });
  }

  Future<void> _addToHistory(String url) async {
    if (url.isEmpty || url == 'about:blank') return;

    if (_history.isNotEmpty && _history.first == url) return;

    setState(() {
      _history.remove(url);
      _history.insert(0, url);
      if (_history.length > 20) _history.removeLast();
    });

    final storage = await StorageService.init();
    await storage.saveUrlHistory(_history);
  }

  Future<void> _launchExternal(String url) async {
    try {
      if (await canLaunchUrl(Uri.parse(url))) {
        await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
      }
    } catch (_) {}
  }

  void _showHistory() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.black,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      builder: (context) => Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: const Text('Browsing History',
                style: TextStyle(
                    color: Colors.white, fontWeight: FontWeight.bold)),
          ),
          Expanded(
            child: ListView.builder(
              itemCount: _history.length,
              itemBuilder: (context, index) {
                final url = _history[index];
                return ListTile(
                  leading: const Icon(Icons.history,
                      color: Colors.white54, size: 20),
                  title: Text(url,
                      style: const TextStyle(color: Colors.white, fontSize: 12),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis),
                  onTap: () {
                    Navigator.pop(context);
                    _loadUrl(url);
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        titleSpacing: 0,
        title: Container(
          height: 40,
          margin: const EdgeInsets.only(right: 16),
          decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(20)),
          child: TextField(
            controller: _urlController,
            style: const TextStyle(fontSize: 14, color: Colors.white),
            decoration: InputDecoration(
              hintText: 'Search or enter website name',
              hintStyle:
                  TextStyle(color: Colors.white.withValues(alpha: 0.3)),
              prefixIcon: Icon(Icons.lock_outline,
                  size: 16, color: Colors.white.withValues(alpha: 0.5)),
              border: InputBorder.none,
              contentPadding:
                  const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              isDense: true,
            ),
            textInputAction: TextInputAction.go,
            onSubmitted: _loadUrl,
          ),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.history, size: 20),
            onPressed: _showHistory,
          ),
          IconButton(
            icon: const Icon(Icons.refresh, size: 20),
            onPressed: () {
              setState(() {
                _isLoading = true;
                _progress = 0;
              });
              _controller.reload();
            },
          ),
        ],
      ),
      body: Column(
        children: [
          if (_isLoading)
            LinearProgressIndicator(
              value: _progress > 0 ? _progress : null,
              backgroundColor: Colors.transparent,
              color: AppTheme.successColor,
              minHeight: 2,
            ),
          Expanded(child: WebViewWidget(controller: _controller)),
          _buildBottomBar(),
        ],
      ),
    );
  }

  Widget _buildBottomBar() {
    return Container(
      color: Colors.black,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: SafeArea(
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              children: [
                IconButton(
                  icon: const Icon(Icons.arrow_back_ios, size: 18),
                  onPressed: () async {
                    if (await _controller.canGoBack()) {
                      await _controller.goBack();
                    }
                  },
                ),
                IconButton(
                  icon: const Icon(Icons.arrow_forward_ios, size: 18),
                  onPressed: () async {
                    if (await _controller.canGoForward()) {
                      await _controller.goForward();
                    }
                  },
                ),
              ],
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              decoration: BoxDecoration(
                color: AppTheme.successColor.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(4),
                border: Border.all(
                    color: AppTheme.successColor.withValues(alpha: 0.3),
                    width: 0.5),
              ),
              child: const Row(
                children: [
                  Icon(Icons.shield_outlined,
                      size: 10, color: AppTheme.successColor),
                  SizedBox(width: 4),
                  Text(
                    'PROXIED',
                    style: TextStyle(
                        color: AppTheme.successColor,
                        fontSize: 9,
                        fontWeight: FontWeight.w900),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
`
  }
];
