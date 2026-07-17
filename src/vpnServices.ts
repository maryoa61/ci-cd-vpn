import { CodeFile } from "./types";

export const vpnServices: CodeFile[] = [
  {
    id: "v2ray-service",
    name: "lib/services/v2ray_service.dart",
    content: `import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/services.dart';
import 'package:v2ray_dan/v2ray_dan.dart';
import '../models/v2ray_server.dart';
import '../models/proxy_mode.dart';
import 'logger_service.dart';
import 'storage_service.dart';

enum VPNConnectionStatus { disconnected, connecting, connected, disconnecting, error }

class V2RayService {
  static final V2RayService _instance = V2RayService._internal();
  factory V2RayService() => _instance;

  late final V2ray _v2rayPlugin;
  late final LoggerService _logger;
  StorageService? _storage;

  VPNConnectionStatus _status = VPNConnectionStatus.disconnected;
  V2RayServer? _currentServer;
  String? _lastError;
  String? _filesDir;
  bool _isInitialized = false;
  Timer? _logPollingTimer;
  bool _isConnectInProgress = false;
  ProxyMode _proxyMode = ProxyMode.socks; // Default to SOCKS

  VPNConnectionStatus get status => _status;
  V2RayServer? get currentServer => _currentServer;
  String? get lastError => _lastError;

  // Stream for status changes
  final StreamController<VPNConnectionStatus> _statusController = StreamController<VPNConnectionStatus>.broadcast();
  Stream<VPNConnectionStatus> get statusStream => _statusController.stream;

  V2RayService._internal() {
    _logger = LoggerService();
    _v2rayPlugin = V2ray(
      onStatusChanged: (status) {
        final newStatus = _mapPluginStatus(status.state);
        if (_status != newStatus) {
          _status = newStatus;
          _logger.info('Native Status Broadcast: \${status.state} -> \$newStatus');
          _statusController.add(_status);
        }
      },
    );
    _logger.info('V2RayService Singleton initialized');
    _setupAndroidLogReceiver();
  }

  // Setup receiver for Android/Kotlin logs
  void _setupAndroidLogReceiver() {
    try {
      // Use the plugin's MethodChannel name
      const platform = MethodChannel('com.flaming.cherubim/logs');

      platform.setMethodCallHandler((call) async {
        if (call.method == 'log') {
          final level = call.arguments['level'] as String?;
          final message = call.arguments['message'] as String?;

          if (message != null) {
            // Forward Android logs to Flutter logger
            switch (level) {
              case 'ERROR':
                _logger.error(message);
                break;
              case 'WARN':
                _logger.warning(message);
                break;
              case 'DEBUG':
                _logger.debug(message);
                break;
              default:
                _logger.info(message);
            }
          }
        }
      });

      _logger.info('✓ Android log receiver setup complete');
    } catch (e) {
      _logger.warning('Failed to setup Android log receiver: \$e');
    }
  }

  VPNConnectionStatus _mapPluginStatus(String state) {
    switch (state.toLowerCase()) {
      case 'connected':
        return VPNConnectionStatus.connected;
      case 'connecting':
        return VPNConnectionStatus.connecting;
      case 'disconnecting':
        return VPNConnectionStatus.disconnecting;
      case 'disconnected':
        return VPNConnectionStatus.disconnected;
      case 'error':
        return VPNConnectionStatus.error;
      default:
        return VPNConnectionStatus.disconnected;
    }
  }

  // Initialize V2Ray core
  Future<void> init() async {
    if (_isInitialized) {
      _logger.info('V2Ray core already initialized, skipping...');
      return;
    }

    try {
      _logger.info('========== Initializing V2Ray Core ==========');

      // CRITICAL: Initialize the V2Ray plugin before first use
      // This is required by flutter_v2ray_client and sets up the native services
      _logger.info('Calling v2ray.initialize()...');
      try {
        _filesDir = await _v2rayPlugin
            .initialize(notificationIconResourceType: 'drawable', notificationIconResourceName: 'ic_stat_v2ray')
            .timeout(
              const Duration(seconds: 10),
              onTimeout: () {
                throw TimeoutException('V2Ray initialization timed out');
              },
            );
        _logger.info('V2Ray plugin initialized successfully');
        _logger.info('App files directory: \$_filesDir');
      } catch (e, stackTrace) {
        _logger.error('FATAL: V2Ray plugin initialization failed: \$e', stackTrace: stackTrace);
        throw Exception('Failed to initialize V2Ray plugin: \$e');
      }

      // Verify plugin is working by getting core version
      _logger.info('Verifying V2Ray core is responsive...');
      try {
        final version = await _v2rayPlugin.getCoreVersion().timeout(const Duration(seconds: 3), onTimeout: () => '');
        if (version != null && version.isNotEmpty) {
          _logger.info('✓ V2Ray core version: \$version');
        } else {
          _logger.warning('Could not retrieve core version (may not be critical)');
        }
      } catch (e) {
        _logger.warning('Core version check failed (non-fatal): \$e');
      }

      _isInitialized = true;
      _logger.info('========== V2Ray initialization complete ==========');
    } catch (e, stackTrace) {
      _lastError = 'Failed to initialize V2Ray: \$e';
      _status = VPNConnectionStatus.error;
      _logger.error(_lastError!, stackTrace: stackTrace);
      _statusController.add(_status);
      rethrow; // Re-throw so the app knows initialization failed
    }
  }

  // Check for VPN permission
  Future<bool> checkPermission() async {
    _logger.info('Checking VPN permission...');
    try {
      final hasPermission = await _v2rayPlugin.requestPermission().timeout(
        const Duration(seconds: 30),
        onTimeout: () {
          _logger.error('VPN permission request timed out');
          return false;
        },
      );

      _logger.info('VPN permission status: \${hasPermission ? "granted" : "denied"}');
      return hasPermission;
    } catch (e, stackTrace) {
      _logger.error('VPN permission check failed: \$e', stackTrace: stackTrace);
      return false;
    }
  }

  // Full System Reset
  Future<void> fullSystemReset() async {
    _logger.warning('========== INITIATING FULL SYSTEM RESET ==========');

    // Force stop V2Ray
    try {
      await _v2rayPlugin.stopV2Ray();
    } catch (e) {
      _logger.error('Reset: Failed to stop V2Ray (ignoring): \$e');
    }

    // Clear internal state
    _status = VPNConnectionStatus.disconnected;
    _currentServer = null;
    _lastError = null;
    _statusController.add(_status);

    _logger.warning('========== SYSTEM RESET COMPLETE ==========');

    // Force App Exit (User must manually relaunch)
    exit(0);
  }

  // Connect to a V2Ray server
  Future<bool> connect(
    V2RayServer server, {
    String? customDns,
    bool proxyOnly = false,
    bool useSystemDns = true,
    ProxyMode? proxyMode,
  }) async {
    _logger.info('========== Starting connection process ==========');
    _logger.info('Mode: \${proxyOnly ? "Proxy Only" : "VPN (System-wide)"}');
    _logger.info('Server: \${server.name} (\${server.address}:\${server.port})');
    _logger.info('Protocol: \${server.protocol}');

    // Set proxy mode (with default)
    _proxyMode = proxyMode ?? ProxyMode.socks;
    _logger.info('Proxy Mode: \${_proxyMode.displayName}');

    // Platform validation
    if (!Platform.isAndroid && !Platform.isMacOS) {
      _logger.error('Unsupported platform: \${Platform.operatingSystem}');
      _cleanupAfterError('Flaming Cherubim currently only supports VPN connections on Android and macOS.');
      return false;
    }

    try {
      // Use a slightly longer timeout to prevent premature "stuck" declarations
      return await _runConnectLogic(server, customDns, proxyOnly, useSystemDns).timeout(
        const Duration(seconds: 45), // Increased timeout to allow for macOS admin prompt interaction
        onTimeout: () {
          _logger.error('Connection logic timed out after 45 seconds');
          _cleanupAfterError('Connection timed out');
          return false;
        },
      );
    } catch (e, stackTrace) {
      _logger.error('========== Connection failed ==========');
      _logger.error('Error: \$e', stackTrace: stackTrace);
      _cleanupAfterError('Connection error: \$e');
      return false;
    }
  }

  Future<void> _cleanupAfterError(String errorMsg) async {
    _status = VPNConnectionStatus.error;
    _lastError = errorMsg;
    _currentServer = null;
    _statusController.add(_status);

    // Try to cleanup any partial connection
    try {
      _logger.info('Attempting cleanup after failed connection...');
      await _v2rayPlugin.stopV2Ray();
    } catch (cleanupError) {
      _logger.warning('Cleanup failed (non-fatal): \$cleanupError');
    }
  }

  Future<bool> _runConnectLogic(V2RayServer server, String? customDns, bool proxyOnly, bool useSystemDns) async {
    // Guard against concurrent connection attempts
    if (_isConnectInProgress) {
      throw Exception('Connection already in progress, please wait');
    }
    _isConnectInProgress = true;
    
    try {
      return await _runConnectLogicInternal(server, customDns, proxyOnly, useSystemDns);
    } finally {
      _isConnectInProgress = false;
    }
  }

  Future<bool> _runConnectLogicInternal(V2RayServer server, String? customDns, bool proxyOnly, bool useSystemDns) async {
    // Step 1: Force reset existing connections
    _logger.info('Ensuring previous connections are closed...');
    try {
      await disconnect();
      await Future.delayed(const Duration(milliseconds: 500));
    } catch (e) {
      _logger.warning('Reset warning (non-fatal): \$e');
    }

    // Step 2: Update status to connecting
    _logger.info('Step 1/7: Updating status to CONNECTING');
    _status = VPNConnectionStatus.connecting;
    _statusController.add(_status);
    _currentServer = server;
    _lastError = null;

    // Step 3: Check VPN permission for VPN mode
    if (!proxyOnly) {
      _logger.info('Step 2/7: Checking VPN permission...');
      try {
        final hasPermission = await _v2rayPlugin.requestPermission();
        _logger.info('VPN Permission granted: \$hasPermission');

        if (!hasPermission) {
          throw Exception('VPN permission denied by user. Cannot establish VPN connection.');
        }
      } catch (e, stackTrace) {
        _logger.error('VPN permission check failed: \$e', stackTrace: stackTrace);
        throw Exception('VPN permission error: \$e');
      }
    } else {
      _logger.info('Step 2/7: Skipping VPN permission (proxy-only mode)');
    }

    // Step 4: Generate V2Ray configuration manually
    _logger.info('Step 3/7: Generating V2Ray configuration manually...');

    String configJson;
    try {
      final config = server.toV2RayConfig(customDns: customDns?.split(',').map((e) => e.trim()).where((e) => e.isNotEmpty).toList());

      config['inbounds'] = [
        {
          'tag': 'socks',
          'port': 10808,
          'listen': '127.0.0.1',
          'protocol': 'socks',
          'sniffing': {
            'enabled': true,
            'destOverride': ['http', 'tls'],
          },
          'settings': {'auth': 'noauth', 'udp': true},
        },
        {
          'tag': 'http',
          'port': 10809,
          'listen': '127.0.0.1',
          'protocol': 'http',
          'sniffing': {
            'enabled': true,
            'destOverride': ['http', 'tls'],
          },
        },
      ];

      config['routing'] = {
        'domainStrategy': 'IPOnDemand',
        'rules': [
          {'type': 'field', 'outboundTag': 'proxy', 'network': 'tcp,udp'},
        ],
      };

      config['log'] = {'loglevel': 'info', 'access': 'none', 'error': 'none'};

      configJson = json.encode(config);

      final Map<String, dynamic> fullConfig = json.decode(configJson);

      fullConfig['log'] = {
        'loglevel': 'info',
        'access': _filesDir != null ? '\$_filesDir/access.log' : 'none',
        'error': _filesDir != null ? '\$_filesDir/error.log' : 'none',
      };

      fullConfig['inbounds'] = [
        {
          "tag": "socks-in",
          "port": 10808,
          "listen": "127.0.0.1",
          "protocol": "socks",
          "sniffing": {
            "enabled": true,
            "destOverride": ["http", "tls"],
          },
          "settings": {"auth": "noauth", "udp": true},
        },
        {
          "tag": "http-in",
          "port": 10809,
          "listen": "127.0.0.1",
          "protocol": "http",
          "sniffing": {
            "enabled": true,
            "destOverride": ["http", "tls"],
          },
        },
      ];

      if (fullConfig['outbounds'] == null) fullConfig['outbounds'] = [];
      List<dynamic> outboundsList = fullConfig['outbounds'];

      if (!outboundsList.any((o) => o['tag'] == 'direct')) {
        outboundsList.add({'tag': 'direct', 'protocol': 'freedom', 'settings': {}});
      }
      if (!outboundsList.any((o) => o['tag'] == 'dns-out')) {
        outboundsList.add({'tag': 'dns-out', 'protocol': 'dns', 'settings': {}});
      }

      _logger.info('Step 4/7: Fetching system DNS...');
      List<String> systemDnsServers = [];
      try {
        systemDnsServers = await _v2rayPlugin.getSystemDns();
        _logger.info('Device DNS servers: \$systemDnsServers');
      } catch (e) {
        _logger.warning('Failed to fetch system DNS, will use fallback: \$e');
      }

      _logger.info('Step 5/7: Resolving server IP...');
      String resolvedIp = server.address;
      bool isIp = RegExp(r'^\d+\.\d+\.\d+\.\d+\$').hasMatch(server.address);

      if (!isIp) {
        try {
          final addresses = await InternetAddress.lookup(server.address);
          if (addresses.isNotEmpty) {
            resolvedIp = addresses.first.address;
            _logger.info('Cloud domain \${server.address} resolved to \$resolvedIp');
          }
        } catch (e) {
          _logger.warning('DNS lookup failed for \${server.address}: \$e');
        }
      }

      if (fullConfig['outbounds'] != null && fullConfig['outbounds'].isNotEmpty) {
        for (var outbound in fullConfig['outbounds']) {
          if (outbound['tag'] == 'proxy' && outbound['settings'] != null && outbound['settings']['vnext'] != null) {
            outbound['settings']['vnext'][0]['address'] = resolvedIp;
            _logger.info('Updated outbound address to resolved IP: \$resolvedIp');
          }
        }
      }

      final List<String> effectiveDns = [];
      if (customDns != null && customDns.isNotEmpty) {
        effectiveDns.addAll(customDns.split(',').map((e) => e.trim()).where((e) => e.isNotEmpty));
        _logger.info('Using Custom DNS: \$effectiveDns');
      } 
      
      if (effectiveDns.isEmpty) {
        if (systemDnsServers.isNotEmpty) {
           effectiveDns.addAll(systemDnsServers);
        } else {
           effectiveDns.addAll(["8.8.8.8", "1.1.1.1"]);
        }
        _logger.info('Using System/Default DNS: \$effectiveDns');
      }

      fullConfig['dns'] = {
        "servers": [...effectiveDns, "localhost"],
        "queryStrategy": "UseIP",
      };

      fullConfig['routing'] = {
        "domainStrategy": "IPIfNonMatch",
        "rules": [
          {"type": "field", "port": 53, "outboundTag": "dns-out"},
          {
            "type": "field",
            "ip": [resolvedIp],
            "outboundTag": "direct",
          },
          if (!isIp)
            {
              "type": "field",
              "domain": [server.address],
              "outboundTag": "direct",
            },
          {
            "type": "field",
            "ip": ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "127.0.0.0/8", "::1/128", "fc00::/7", "fe80::/10"],
            "outboundTag": "direct",
          },
          {
            "type": "field",
            "ip": systemDnsServers.isNotEmpty ? systemDnsServers : ["8.8.8.8", "1.1.1.1", "1.0.0.1", "8.8.4.4"],
            "outboundTag": "direct",
          },
          {
            "type": "field",
            "inboundTag": ["socks-in", "http-in"],
            "outboundTag": "proxy",
          },
          {"type": "field", "network": "tcp,udp", "outboundTag": "proxy"},
        ],
      };

      configJson = json.encode(fullConfig);

      _logger.info('Config refined successfully - Length: \${configJson.length} bytes');
    } catch (e, stackTrace) {
      _logger.error('Failed to generate config: \$e', stackTrace: stackTrace);
      throw Exception('Config generation failed: \$e');
    }

    _logger.info('Step 5/7: Starting V2Ray core...');
    final startTime = DateTime.now();

    try {
      await _v2rayPlugin
          .startV2Ray(
            remark: server.name,
            config: configJson,
            proxyOnly: proxyOnly,
            useSystemDns: useSystemDns,
            bypassSubnets: [],
            blockedApps: null,
          )
          .timeout(
            const Duration(seconds: 20),
            onTimeout: () {
              _logger.error('V2Ray startup timed out after 20 seconds');
              throw TimeoutException('V2Ray startup timeout - server may be unreachable');
            },
          );

      final startDuration = DateTime.now().difference(startTime);
      _logger.info('V2Ray core started successfully in \${startDuration.inMilliseconds}ms');
    } catch (e, stackTrace) {
      _logger.error('Failed to start V2Ray core: \$e', stackTrace: stackTrace);
      throw Exception('V2Ray startup failed: \$e');
    }

    _logger.info('Step 6/7: Waiting for core initialization...');
    await Future.delayed(const Duration(milliseconds: 2000));

    _logger.info('Step 7/7: Verifying V2Ray core is responsive...');

    try {
      final coreVersion = await _v2rayPlugin.getCoreVersion().timeout(const Duration(seconds: 3), onTimeout: () => '');

      if (coreVersion != null && coreVersion.isNotEmpty) {
        _logger.info('✓ V2Ray core is responsive. Version: \$coreVersion');
      } else {
        _logger.warning('Could not verify core version, but continuing...');
      }
    } catch (e) {
      _logger.warning('Core verification failed (non-fatal): \$e');
    }

    _logger.info('Connection verification complete');

    if (_status != VPNConnectionStatus.connected) {
      _logger.info('Updating status to CONNECTED');
      _status = VPNConnectionStatus.connected;
      _statusController.add(_status);
    }

    _logger.info('========== Connection successful ==========');
    _logger.info('Server: \${server.name}');
    _logger.info('Mode: \${proxyOnly ? "Proxy (use localhost:10808)" : "VPN (system-wide)"}');

    if (proxyOnly) {
      _logger.info('Configure your apps to use:');
      _logger.info('  - SOCKS5: 127.0.0.1:10808');
      _logger.info('  - HTTP: 127.0.0.1:10809');
    }

    if (Platform.isMacOS) {
      _logger.info('Enabling macOS system proxy (\${_proxyMode.displayName} mode)...');
      await setSystemProxy(_proxyMode);
    }

    _logger.info('========== Post-Connection Diagnostics ==========');
    await _runPostConnectionDiagnostics();

    _startLogPolling();

    return true;
  }

  // Disconnect from V2Ray server
  Future<void> disconnect() async {
    _logger.info('========== Starting disconnection process ==========');
    _logger.info('Disconnecting from: \${_currentServer?.name ?? "VPN"}');

    try {
      _status = VPNConnectionStatus.disconnecting;
      _statusController.add(_status);

      _stopLogPolling();

      _logger.info('Stopping V2Ray core...');
      final stopTime = DateTime.now();

      try {
        await _v2rayPlugin.stopV2Ray().timeout(
          const Duration(seconds: 10),
          onTimeout: () {
            _logger.warning('Stop V2Ray timed out after 10 seconds');
            throw TimeoutException('Disconnect timeout');
          },
        );

        final stopDuration = DateTime.now().difference(stopTime);
        _logger.info('V2Ray core stopped in \${stopDuration.inMilliseconds}ms');
      } catch (e, stackTrace) {
        _logger.error('Failed to stop V2Ray cleanly: \$e', stackTrace: stackTrace);
      }

      if (Platform.isMacOS) {
        await clearSystemProxy();
      }

      await Future.delayed(const Duration(milliseconds: 800));

      _status = VPNConnectionStatus.disconnected;
      _statusController.add(_status);
      _currentServer = null;
      _lastError = null;

      _logger.info('========== Disconnection complete ==========');
    } catch (e, stackTrace) {
      _logger.error('========== Disconnection failed ==========');
      _logger.error('Error: \$e', stackTrace: stackTrace);

      _status = VPNConnectionStatus.error;
      _lastError = 'Disconnect error: \$e';
      _statusController.add(_status);

      _currentServer = null;
    }
  }

  // Get connection status
  Future<bool> isConnected() async {
    return _status == VPNConnectionStatus.connected;
  }

  // Get server delay (ping)
  Future<int?> getServerDelay(V2RayServer server, {String? customDns}) async {
    try {
      final config = server.toV2RayConfig(customDns: customDns?.split(',').map((e) => e.trim()).where((e) => e.isNotEmpty).toList());
      final configJson = json.encode(config);

      return await _v2rayPlugin.getServerDelay(config: configJson, url: 'https://www.google.com/generate_204');
    } catch (e) {
      return null;
    }
  }

  // macOS System Proxy Control
  Future<bool> setSystemProxy(ProxyMode mode) async {
    if (!Platform.isMacOS) {
      _logger.warning('System proxy control is only available on macOS');
      return false;
    }

    try {
      _logger.info('Enabling macOS system proxy (\${mode.displayName} mode)...');
      
      const platform = MethodChannel('v2ray_dan');
      final result = await platform.invokeMethod('setSystemProxy', {
        'proxyMode': mode.name,
      });
      
      if (result == true) {
        _logger.info('✓ System proxy enabled successfully');
      } else {
        _logger.warning('Failed to enable system proxy (may need admin permissions)');
      }
      return result == true;
    } catch (e) {
      _logger.error('Error enabling system proxy: \$e');
      return false;
    }
  }

  Future<bool> clearSystemProxy() async {
    if (!Platform.isMacOS) {
      return false;
    }

    try {
      _logger.info('Disabling macOS system proxy...');
      final result = await _v2rayPlugin.clearSystemProxy();
      if (result) {
        _logger.info('✓ System proxy disabled successfully');
      } else {
        _logger.warning('Failed to disable system proxy');
      }
      return result;
    } catch (e) {
      _logger.error('Error disabling system proxy: \$e');
      return false;
    }
  }

  // Parse vmess:// or vless:// link
  Future<V2RayServer?> parseVmessLink(String link) async {
    try {
      return V2RayServer.fromAnyLink(link);
    } catch (e) {
      _lastError = 'Failed to parse link: \$e';
      return null;
    }
  }

  // Run post-connection diagnostics
  Future<void> _runPostConnectionDiagnostics() async {
    try {
      _logger.info('Running post-connection diagnostics...');

      await Future.delayed(const Duration(seconds: 2));

      _logger.info('Diagnostic 1/3: Fetching V2Ray core logs...');
      try {
        final coreLogs = await _v2rayPlugin.getLogs();
        if (coreLogs != null && coreLogs.isNotEmpty) {
          _logger.info('V2Ray Core Logs (last \${coreLogs.length} entries):');
          final logsToShow = coreLogs.length > 10 ? coreLogs.sublist(coreLogs.length - 10) : coreLogs;
          for (final log in logsToShow) {
            _logger.info('  [V2Ray Core] \$log');
          }
        } else {
          _logger.warning('No V2Ray core logs available');
        }
      } catch (e) {
        _logger.warning('Failed to fetch V2Ray core logs: \$e');
      }

      _logger.info('Diagnostic 2/3: Checking if V2Ray core is responsive...');
      try {
        final version = await _v2rayPlugin.getCoreVersion().timeout(const Duration(seconds: 3), onTimeout: () => '');
        if (version.isNotEmpty) {
          _logger.info('✓ V2Ray core is responsive - Version: \$version');
        } else {
          _logger.warning('V2Ray core version check returned empty');
        }
      } catch (e) {
        _logger.error('V2Ray core responsiveness check failed: \$e');
      }

      _logger.info('Diagnostic 3/3: Current connection state');
      _logger.info('  Status: \$_status');
      _logger.info('  Server: \${_currentServer?.name}');
      _logger.info('  Address: \${_currentServer?.address}:\${_currentServer?.port}');
      _logger.info('  Protocol: \${_currentServer?.protocol}');

      _logger.info('========== Diagnostics Complete ==========');
    } catch (e, stackTrace) {
      _logger.error('Post-connection diagnostics failed: \$e', stackTrace: stackTrace);
    }
  }

  // State management
  void _startLogPolling() {
    _logPollingTimer?.cancel();
    _logPollingTimer = Timer.periodic(const Duration(seconds: 2), (timer) async {
      if (_status != VPNConnectionStatus.connected) {
        timer.cancel();
        return;
      }

      try {
        final logs = await _v2rayPlugin.getLogs();
        if (logs.isNotEmpty) {
          for (var logMsg in logs) {
            if (logMsg.contains('access:') || logMsg.contains('error:')) {
              _logger.info('[V2Ray Core] \$logMsg');
            }
          }
        }
      } catch (e) {
        // Silent error for polling
      }
    });
  }

  void _stopLogPolling() {
    _logPollingTimer?.cancel();
    _logPollingTimer = null;
  }

  // Dispose resources
  void dispose() {
    _stopLogPolling();
    _statusController.close();
  }
}
`
  },
  {
    id: "usage-stats-service",
    name: "lib/services/usage_stats_service.dart",
    content: `import 'dart:async';
import 'package:flutter/services.dart';

class UsageStatsService {
  static const platform = MethodChannel('com.flaming.cherubim/stats');
  
  final StreamController<UsageStats> _statsController = StreamController<UsageStats>.broadcast();
  Timer? _updateTimer;
  
  UsageStats _currentStats = UsageStats(
    uploadBytes: 0,
    downloadBytes: 0,
    memoryMB: 0,
  );

  Stream<UsageStats> get statsStream => _statsController.stream;
  UsageStats get currentStats => _currentStats;

  void startMonitoring() {
    _updateTimer?.cancel();
    _updateTimer = Timer.periodic(const Duration(seconds: 2), (_) async {
      await _fetchStats();
    });
  }

  void stopMonitoring() {
    _updateTimer?.cancel();
  }

  Future<void> _fetchStats() async {
    try {
      final result = await platform.invokeMethod('getUsageStats');
      if (result != null) {
        _currentStats = UsageStats(
          uploadBytes: result['upload'] ?? 0,
          downloadBytes: result['download'] ?? 0,
          memoryMB: result['memory'] ?? 0,
        );
        _statsController.add(_currentStats);
      }
    } catch (e) {
      // Stats fetch failed, ignore
    }
  }

  void dispose() {
    _updateTimer?.cancel();
    _statsController.close();
  }
}

class UsageStats {
  final int uploadBytes;
  final int downloadBytes;
  final double memoryMB;

  UsageStats({
    required this.uploadBytes,
    required this.downloadBytes,
    required this.memoryMB,
  });

  String get uploadFormatted => _formatBytes(uploadBytes);
  String get downloadFormatted => _formatBytes(downloadBytes);
  String get memoryFormatted => '\${memoryMB.toStringAsFixed(1)} MB';

  static String _formatBytes(int bytes) {
    if (bytes < 1024) return '\$bytes B';
    if (bytes < 1024 * 1024) return '\${(bytes / 1024).toStringAsFixed(1)} KB';
    if (bytes < 1024 * 1024 * 1024) return '\${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
    return '\${(bytes / (1024 * 1024 * 1024)).toStringAsFixed(2)} GB';
  }
}
`
  },
  {
    id: "storage-service",
    name: "lib/services/storage_service.dart",
    content: `import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/v2ray_server.dart';
import '../models/ping_settings.dart';
import '../models/ping_result.dart';
import '../models/dns_preset.dart';
import '../models/proxy_mode.dart';

class StorageService {
  static const String _serversKey = 'v2ray_servers';
  static const String _pingSettingsKey = 'ping_settings';
  static const String _pingResultsKey = 'ping_results';
  static const String _customDnsKey = 'custom_dns';
  static const String _selectedServerKey = 'selected_server_id';
  static const String _proxyOnlyKey = 'proxy_only';
  static const String _useSystemDnsKey = 'use_system_dns';
  static const String _dnsPresetsKey = 'dns_presets';
  static const String _autoPingEnabledKey = 'auto_ping_enabled';
  static const String _showUsageStatsKey = 'show_usage_stats';
  static const String _censorAddressesKey = 'censor_addresses';
  static const String _urlHistoryKey = 'url_history';
  static const String _proxyModeKey = 'proxy_mode';

  final SharedPreferences _prefs;

  StorageService(this._prefs);

  // Initialize storage service
  static Future<StorageService> init() async {
    final prefs = await SharedPreferences.getInstance();
    return StorageService(prefs);
  }

  // Custom DNS operations
  Future<void> saveCustomDns(String? dns) async {
    if (dns == null) {
      await _prefs.remove(_customDnsKey);
    } else {
      await _prefs.setString(_customDnsKey, dns);
    }
  }

  String? loadCustomDns() {
    return _prefs.getString(_customDnsKey);
  }

  // Server operations
  Future<void> saveServers(List<V2RayServer> servers) async {
    final jsonList = servers.map((s) => s.toJson()).toList();
    await _prefs.setString(_serversKey, json.encode(jsonList));
  }

  List<V2RayServer> loadServers() {
    final jsonString = _prefs.getString(_serversKey);
    if (jsonString == null) return [];

    final List<dynamic> jsonList = json.decode(jsonString);
    return jsonList.map((json) => V2RayServer.fromJson(json)).toList();
  }

  Future<void> addServer(V2RayServer server) async {
    final servers = loadServers();
    servers.add(server);
    await saveServers(servers);
  }

  Future<void> updateServer(V2RayServer server) async {
    final servers = loadServers();
    final index = servers.indexWhere((s) => s.id == server.id);
    if (index != -1) {
      servers[index] = server;
      await saveServers(servers);
    }
  }

  Future<void> removeServer(String serverId) async {
    final servers = loadServers();
    servers.removeWhere((s) => s.id == serverId);
    await saveServers(servers);
  }

  // Ping settings operations
  Future<void> savePingSettings(PingSettings settings) async {
    await _prefs.setString(_pingSettingsKey, json.encode(settings.toJson()));
  }

  PingSettings loadPingSettings() {
    final jsonString = _prefs.getString(_pingSettingsKey);
    if (jsonString == null) return PingSettings.defaultSettings;

    return PingSettings.fromJson(json.decode(jsonString));
  }

  // Ping results operations
  Future<void> savePingResults(Map<String, PingResult> results) async {
    final jsonMap = results.map((key, value) => MapEntry(key, value.toJson()));
    await _prefs.setString(_pingResultsKey, json.encode(jsonMap));
  }

  Map<String, PingResult> loadPingResults() {
    final jsonString = _prefs.getString(_pingResultsKey);
    if (jsonString == null) return {};

    final Map<String, dynamic> jsonMap = json.decode(jsonString);
    return jsonMap.map((key, value) => MapEntry(key, PingResult.fromJson(value)));
  }

  // Selected server operations
  Future<void> saveSelectedServerId(String? serverId) async {
    if (serverId == null) {
      await _prefs.remove(_selectedServerKey);
    } else {
      await _prefs.setString(_selectedServerKey, serverId);
    }
  }

  String? loadSelectedServerId() {
    return _prefs.getString(_selectedServerKey);
  }

  // Proxy Only operations
  Future<void> saveProxyOnly(bool proxyOnly) async {
    await _prefs.setBool(_proxyOnlyKey, proxyOnly);
  }

  bool loadProxyOnly() {
    return _prefs.getBool(_proxyOnlyKey) ?? false;
  }

  // System DNS operations
  Future<void> saveUseSystemDns(bool useSystemDns) async {
    await _prefs.setBool(_useSystemDnsKey, useSystemDns);
  }

  bool loadUseSystemDns() {
    return _prefs.getBool(_useSystemDnsKey) ?? true;
  }

  // DNS Presets operations
  Future<void> saveDnsPresets(List<DnsPreset> presets) async {
    final jsonList = presets.map((p) => p.toJson()).toList();
    await _prefs.setString(_dnsPresetsKey, json.encode(jsonList));
  }

  List<DnsPreset> loadDnsPresets() {
    final jsonString = _prefs.getString(_dnsPresetsKey);
    if (jsonString == null) return [];

    final List<dynamic> jsonList = json.decode(jsonString);
    return jsonList.map((j) => DnsPreset.fromJson(j)).toList();
  }

  // Auto-ping settings
  Future<void> saveAutoPingEnabled(bool enabled) async {
    await _prefs.setBool(_autoPingEnabledKey, enabled);
  }

  bool loadAutoPingEnabled() {
    return _prefs.getBool(_autoPingEnabledKey) ?? false;
  }

  // Usage Stats settings
  Future<void> saveShowUsageStats(bool show) async {
    await _prefs.setBool(_showUsageStatsKey, show);
  }

  bool loadShowUsageStats() {
    return _prefs.getBool(_showUsageStatsKey) ?? false;
  }

  // Censoring settings
  Future<void> saveCensorAddresses(bool censor) async {
    await _prefs.setBool(_censorAddressesKey, censor);
  }

  bool loadCensorAddresses() {
    return _prefs.getBool(_censorAddressesKey) ?? false;
  }

  // URL History
  Future<void> saveUrlHistory(List<String> history) async {
    await _prefs.setStringList(_urlHistoryKey, history);
  }

  List<String> loadUrlHistory() {
    return _prefs.getStringList(_urlHistoryKey) ?? [];
  }

  // Proxy Mode operations (macOS)
  Future<void> saveProxyMode(ProxyMode mode) async {
    await _prefs.setString(_proxyModeKey, mode.toJson());
  }

  ProxyMode loadProxyMode() {
    final modeStr = _prefs.getString(_proxyModeKey);
    if (modeStr == null) return ProxyMode.defaultMode;
    return ProxyMode.fromJson(modeStr);
  }

  // Clear all data
  Future<void> clearAll() async {
    await _prefs.clear();
  }
}
`
  },
  {
    id: "ping-service",
    name: "lib/services/ping_service.dart",
    content: `import 'dart:async';
import 'dart:io';
import '../models/v2ray_server.dart';
import '../models/ping_result.dart';
import '../models/ping_settings.dart';

import '../services/v2ray_service.dart';
import '../services/logger_service.dart';

class PingService {
  final LoggerService _logger = LoggerService();

  Future<PingResult> pingServer(V2RayServer server, PingSettings settings, [dynamic provider]) async {
    _logger.info('Pinging server: \${server.name} (\${server.address}:\${server.port})');
    
    if (provider is V2RayService) {
      try {
        final delay = await provider.getServerDelay(server);
        if (delay != null && delay > 0) {
          _logger.info('✓ Server \${server.name} responded in \${delay}ms');
          return PingResult.success(serverId: server.id, latencyMs: delay);
        } else {
          _logger.warning('✗ Server \${server.name} ping timeout or unreachable');
          return PingResult.failure(serverId: server.id, errorMessage: 'Timeout');
        }
      } catch (e, stackTrace) {
        _logger.error('✗ Server \${server.name} ping failed: \$e', stackTrace: stackTrace);
        return PingResult.failure(serverId: server.id, errorMessage: e.toString());
      }
    }

    final address = server.address;

    try {
      final timeoutArg = Platform.isMacOS ? '3000' : '3';
      
      _logger.debug('Using system ping for \${server.name} at \$address (timeout: \$timeoutArg)');
      final result = await Process.run('ping', ['-c', '1', '-W', timeoutArg, address]).timeout(const Duration(seconds: 4));

      if (result.exitCode == 0) {
        final output = result.stdout as String;
        var match = RegExp(r'time=([\\d.]+)\\s*ms').firstMatch(output);
        if (match != null) {
          final latency = double.parse(match.group(1)!).round();
          _logger.info('✓ Server \${server.name} ICMP ping: \${latency}ms');
          return PingResult.success(serverId: server.id, latencyMs: latency);
        }

        match = RegExp(r'min/avg/max/stddev = [\\d.]+/([\\d.]+)/').firstMatch(output);
        if (match != null) {
          final latency = double.parse(match.group(1)!).round();
          _logger.info('✓ Server \${server.name} ICMP ping (stats): \${latency}ms');
          return PingResult.success(serverId: server.id, latencyMs: latency);
        }

        _logger.warning('Ping output parse failed for \${server.name}. Output: "\${output.trim()}"');
      }

      _logger.warning('✗ Server \${server.name} ping failed with exit code: \${result.exitCode}');
      return PingResult.failure(serverId: server.id, errorMessage: 'Ping failed (Exit: \${result.exitCode})');
    } on TimeoutException catch (e) {
      _logger.warning('✗ Server \${server.name} ping timeout after 3 seconds');
      return PingResult.failure(serverId: server.id, errorMessage: 'Timeout: \${e.toString()}');
    } catch (e, stackTrace) {
      _logger.error('✗ Server \${server.name} network error: \$e', stackTrace: stackTrace);
      return PingResult.failure(serverId: server.id, errorMessage: 'Error: \${e.toString()}');
    }
  }

  Future<Map<String, PingResult>> pingAllServers(
    List<V2RayServer> servers,
    PingSettings settings,
    dynamic provider, {
    void Function(int completed, int total)? onProgress,
  }) async {
    final results = <String, PingResult>{};
    final totalServers = servers.length;
    int completedServers = 0;

    for (final server in servers) {
      final result = await pingServer(server, settings);
      results[server.id] = result;

      completedServers++;
      if (onProgress != null) {
        onProgress(completedServers, totalServers);
      }

      await Future.delayed(const Duration(milliseconds: 100));
    }

    return results;
  }

  void cancelPing() {}
}
`
  },
  {
    id: "logger-service",
    name: "lib/services/logger_service.dart",
    content: `import 'dart:async';
import 'dart:convert';

class LogEntry {
  final String message;
  final DateTime timestamp;
  final String level; // 'INFO', 'ERROR', 'WARNING', 'DEBUG'
  final StackTrace? stackTrace;

  LogEntry({required this.message, required this.timestamp, this.level = 'INFO', this.stackTrace});

  String get formattedTime {
    return '\${timestamp.hour.toString().padLeft(2, '0')}:\${timestamp.minute.toString().padLeft(2, '0')}:\${timestamp.second.toString().padLeft(2, '0')}.\${timestamp.millisecond.toString().padLeft(3, '0')}';
  }

  @override
  String toString() {
    final baseMsg = '[\$formattedTime] [\$level] \$message';
    if (stackTrace != null) {
      return '\$baseMsg\\nStack trace:\\n\$stackTrace';
    }
    return baseMsg;
  }
}

class LoggerService {
  static final LoggerService _instance = LoggerService._internal();
  final List<LogEntry> _logs = [];
  final StreamController<LogEntry> _logController = StreamController<LogEntry>.broadcast();

  static const int _maxLogEntries = 1000;

  LoggerService._internal();

  factory LoggerService() {
    return _instance;
  }

  Stream<LogEntry> get logsStream => _logController.stream;
  List<LogEntry> get logs => List.unmodifiable(_logs);
  int get logsCount => _logs.length;

  void log(String message, {String level = 'INFO', StackTrace? stackTrace}) {
    final entry = LogEntry(message: message, timestamp: DateTime.now(), level: level, stackTrace: stackTrace);

    _logs.add(entry);

    if (_logs.length > _maxLogEntries) {
      _logs.removeAt(0);
    }

    _logController.add(entry);
    print(entry.toString());
  }

  void info(String message) => log(message, level: 'INFO');

  void error(String message, {StackTrace? stackTrace}) => log(message, level: 'ERROR', stackTrace: stackTrace);

  void warning(String message) => log(message, level: 'WARNING');

  void debug(String message) => log(message, level: 'DEBUG');

  void logObject(String prefix, Object? object, {String level = 'DEBUG'}) {
    try {
      final jsonStr = JsonEncoder.withIndent('  ').convert(object);
      log('\$prefix:\\n\$jsonStr', level: level);
    } catch (e) {
      log('\$prefix: \${object.toString()}', level: level);
    }
  }

  List<LogEntry> getLogsByLevel(String level) {
    return _logs.where((entry) => entry.level == level).toList();
  }

  List<LogEntry> getRecentLogs(int count) {
    final startIndex = _logs.length > count ? _logs.length - count : 0;
    return _logs.sublist(startIndex);
  }

  void clearLogs() {
    _logs.clear();
  }

  String getAllLogsAsString() {
    return _logs.map((entry) => entry.toString()).join('\\n');
  }

  void dispose() {
    _logController.close();
  }
}
`
  },
  {
    id: "ip-info-service",
    name: "lib/services/ip_info_service.dart",
    content: `import 'dart:convert';
import 'package:http/http.dart' as http;

class IpInfoService {
  static const String _apiUrl = 'http://ip-api.com/json/';

  Future<IpInfo?> fetchIpInfo() async {
    try {
      final response = await http.get(Uri.parse(_apiUrl)).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return IpInfo(
          ip: data['query'] ?? 'Unknown',
          countryCode: data['countryCode'] ?? 'XX',
          country: data['country'] ?? 'Unknown',
        );
      }
    } catch (e) {
      // Failed to fetch IP info
    }
    return null;
  }
}

class IpInfo {
  final String ip;
  final String countryCode;
  final String country;

  IpInfo({
    required this.ip,
    required this.countryCode,
    required this.country,
  });

  String get flagEmoji {
    if (countryCode == 'XX') return '🌐';
    return countryCode.toUpperCase().replaceAllMapped(RegExp(r'[A-Z]'), (match) => String.fromCharCode(match.group(0)!.codeUnitAt(0) + 127397));
  }
}
`
  }
];
