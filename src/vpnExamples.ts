import { CodeFile } from "./types";
import { vpnScreens } from "./vpnScreens";
import { vpnServices } from "./vpnServices";
import { vpnMain } from "./vpnMain";
import { vpnWidgets } from "./vpnWidgets";
import { vpnTheme } from "./vpnTheme";
import { vpnAndroidDebug } from "./vpnAndroidDebug";
import { vpnAndroidProfile } from "./vpnAndroidProfile";

export const BASE_VPN_EXAMPLES: CodeFile[] = [
  {
    id: "vpn-service",
    name: "MyVpnService.java",
    content: `package com.example.androidvpn.service;

import android.content.Intent;
import android.net.VpnService;
import android.os.ParcelFileDescriptor;
import android.util.Log;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;

/**
 * Custom VpnService implementing split tunneling, custom DNS,
 * MTU settings, and reconnect behavior.
 */
public class MyVpnService extends VpnService implements Runnable {
    private static final String TAG = "MyVpnService";
    
    private Thread mThread;
    private ParcelFileDescriptor mInterface;
    
    // Configurable parameters
    private String mServerAddress = "192.168.1.1"; // Default gateway
    private String mDnsServer = "8.8.8.8"; // Google DNS
    private int mRouteMtu = 1500;
    private boolean mEnableIPv6 = false;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Log.i(TAG, "VPN service starting...");
        
        // Handle input configuration from intent
        if (intent != null) {
            mServerAddress = intent.getStringExtra("SERVER_ADDRESS");
            mDnsServer = intent.getStringExtra("DNS_SERVER");
            mRouteMtu = intent.getIntExtra("MTU", 1500);
            mEnableIPv6 = intent.getBooleanExtra("ENABLE_IPV6", false);
        }
        
        // Start VPN loop thread
        mThread = new Thread(this, "VPNRunnable");
        mThread.start();
        
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        Log.i(TAG, "VPN service destroying...");
        stopVpn();
    }

    @Override
    public void run() {
        try {
            runVpn();
        } catch (Exception e) {
            Log.e(TAG, "Error in VPN execution", e);
        } finally {
            stopVpn();
        }
    }

    private void runVpn() throws IOException {
        // Initialize VpnService builder
        Builder builder = new Builder();
        
        // Configure general parameters
        builder.setSession("Android VPN Tunnel")
               .setMtu(mRouteMtu)
               .addAddress("10.0.0.2", 24) // Assigned virtual IPv4 address
               .addRoute("0.0.0.0", 0); // Route all IPv4 traffic through VPN
        
        // Configure DNS Leak Prevention
        if (mDnsServer != null && !mDnsServer.isEmpty()) {
            builder.addDnsServer(mDnsServer);
        }
        
        // Support IPv6 Split Tunneling if configured
        if (mEnableIPv6) {
            builder.addAddress("fd00::2", 64)
                   .addRoute("::", 0); // Route all IPv6 traffic
        }
        
        // Split Tunneling Example - Exclude specific package
        try {
            builder.addDisallowedApplication("com.android.chrome");
            Log.d(TAG, "Chrome package disallowed (Split Tunneling active)");
        } catch (Exception e) {
            Log.w(TAG, "Failed to exclude Google Chrome", e);
        }

        // Establish the interface
        mInterface = builder.establish();
        if (mInterface == null) {
            Log.e(TAG, "Failed to establish VPN interface!");
            return;
        }
        
        Log.i(TAG, "VPN interface established on: " + mInterface.getFd());

        // Stream IO Loop (Usually routed into local proxy or Native JNI Core such as WireGuard-go or OpenVPN binary)
        FileInputStream in = new FileInputStream(mInterface.getFileDescriptor());
        FileOutputStream out = new FileOutputStream(mInterface.getFileDescriptor());
        
        byte[] buffer = new byte[32768];
        while (mThread != null && !mThread.isInterrupted()) {
            int length = in.read(buffer);
            if (length > 0) {
                // Forward packet to the remote VPN server socket or pass into JNI proxy tunnel
                Log.v(TAG, "Packet read from system tun interface: " + length + " bytes");
                // TODO: out.write(buffer, 0, length);
            }
            try {
                Thread.sleep(100);
            } catch (InterruptedException e) {
                break;
            }
        }
    }

    private void stopVpn() {
        if (mThread != null) {
            mThread.interrupt();
            mThread = null;
        }
        if (mInterface != null) {
            try {
                mInterface.close();
            } catch (IOException e) {
                Log.e(TAG, "Error closing VPN interface", e);
            }
            mInterface = null;
        }
        Log.i(TAG, "VPN service stopped.");
    }
}
`
  },
  {
    id: "build-gradle",
    name: "app/build.gradle",
    content: `plugins {
    id 'com.android.application'
    id 'org.jetbrains.kotlin.android'
}

android {
    namespace 'com.example.androidvpn'
    compileSdk 34

    defaultConfig {
        applicationId "com.example.androidvpn"
        minSdk 21
        targetSdk 34
        versionCode 1
        versionName "1.0.0"

        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"
        
        // NDK and ABI Split configurations
        externalNativeBuild {
            cmake {
                cppFlags "-std=c++17 -frtti -fexceptions"
                arguments "-DANDROID_STL=c++_shared"
                abiFilters "armeabi-v7a", "arm64-v8a", "x86", "x86_64"
            }
        }
        
        ndk {
            abiFilters "armeabi-v7a", "arm64-v8a", "x86", "x86_64"
        }
    }

    buildTypes {
        release {
            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
            
            // Note: Keystore configurations should be linked here, never hardcoded!
            signingConfig signingConfigs.debug
        }
    }
    
    // Configure JNI source compilation
    externalNativeBuild {
        cmake {
            path "src/main/cpp/CMakeLists.txt"
            version "3.22.1"
        }
    }
    
    // Package exclusions for VPN binary stability
    packagingOptions {
        resources {
            excludes += '/META-INF/{AL2.0,LGPL2.1}'
            pickFirsts += 'lib/armeabi-v7a/libwireguard.so'
            pickFirsts += 'lib/arm64-v8a/libwireguard.so'
        }
    }
    
    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }
    
    kotlinOptions {
        jvmTarget = '17'
    }
}

dependencies {
    implementation 'androidx.core:core-ktx:1.12.0'
    implementation 'androidx.appcompat:appcompat:1.6.1'
    implementation 'com.google.android.material:material:1.11.0'
    implementation 'androidx.constraintlayout:constraintlayout:2.1.4'
    
    // Core Coroutines & Network libs
    implementation 'org.jetbrains.kotlinx:kotlinx-coroutines-android:1.7.3'
    implementation 'com.squareup.okhttp3:okhttp:4.12.0'
    
    testImplementation 'junit:junit:4.13.2'
    androidTestImplementation 'androidx.test.ext:junit:1.1.5'
    androidTestImplementation 'androidx.test.espresso:espresso-core:3.5.1'
}
`
  },
  {
    id: "cmake-lists",
    name: "src/main/cpp/CMakeLists.txt",
    content: `cmake_minimum_required(VERSION 3.22.1)

# Name your library and set compiler flags
project("vpn_core")

# Search and configure log and other Android NDK system libraries
find_library(log-lib log)
find_library(android-lib android)

# Source files for JNI interfaces & VPN native backend
set(SOURCE_FILES
        vpn_jni.cpp
        tunnel_proxy.cpp
        crypt_utils.cpp
)

# Build a shared native library from source files
add_library(
        vpn_core
        SHARED
        \${SOURCE_FILES}
)

# Direct paths to external native protocol binaries if compiling them manually
# e.g., compiled static assets of wireguard-go or openvpn core libs
target_include_directories(
        vpn_core PRIVATE
        \${CMAKE_CURRENT_SOURCE_DIR}/include
)

# Link log and native libraries
target_link_libraries(
        vpn_core
        \${log-lib}
        \${android-lib}
)
`
  },
  {
    id: "proguard-rules",
    name: "proguard-rules.pro",
    content: `# Security obfuscation settings for Android VPN Client
# Protect JNI bindings from breaking during shrink process
-keepclasseswithmembernames class * {
    native <methods>;
}

# Keep VpnService subclass from being obfuscated completely
-keep class * extends android.net.VpnService { *; }

# Keep wireguard core / protocol library bindings if present
-keep class com.wireguard.android.backend.** { *; }
-keep class com.wireguard.crypto.** { *; }

# Keep Jackson/OkHttp JSON models
-keepclassmembers class * {
    @com.google.gson.annotations.SerializedName <fields>;
}

# General optimization settings
-repackageclasses 'com.example.androidvpn.obf'
-allowaccessmodification
-dontwarn okio.**
-dontwarn javax.annotation.**
`
  },
  {
    id: "android-manifest",
    name: "src/main/AndroidManifest.xml",
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.example.androidvpn">

    <!-- VPN Permissions -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    
    <application
        android:allowBackup="false"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.AndroidVpn">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:theme="@style/Theme.AndroidVpn.NoActionBar">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Must require the android.permission.BIND_VPN_SERVICE permission! -->
        <service
            android:name=".service.MyVpnService"
            android:permission="android.permission.BIND_VPN_SERVICE"
            android:exported="false">
            <intent-filter>
                <action android:name="android.net.VpnService" />
            </intent-filter>
        </service>

    </application>
</manifest>
`
  },
  {
    id: "settings-gradle",
    name: "android/settings.gradle.kts",
    content: `pluginManagement {
    val flutterSdkPath =
        run {
            val properties = java.util.Properties()
            file("local.properties").inputStream().use { properties.load(it) }
            val flutterSdkPath = properties.getProperty("flutter.sdk")
            require(flutterSdkPath != null) { "flutter.sdk not set in local.properties" }
            flutterSdkPath
        }

    includeBuild("$flutterSdkPath/packages/flutter_tools/gradle")

    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

plugins {
    id("dev.flutter.flutter-plugin-loader") version "1.0.0"
    id("com.android.application") version "8.11.1" apply false
    id("org.jetbrains.kotlin.android") version "2.2.20" apply false
}

include(":app")
`
  },
  {
    id: "gradle-properties",
    name: "android/gradle.properties",
    content: `org.gradle.jvmargs=-Xmx8G -XX:MaxMetaspaceSize=4G -XX:ReservedCodeCacheSize=512m -XX:+HeapDumpOnOutOfMemoryError
android.useAndroidX=true
`
  },
  {
    id: "build-gradle-kts",
    name: "android/build.gradle.kts",
    content: `allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
`
  },
  {
    id: "gradle-wrapper-properties",
    name: "android/gradle/wrapper/gradle-wrapper.properties",
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.14-all.zip
`
  },
  {
    id: "proguard-rules-pro-real",
    name: "android/app/proguard-rules.pro",
    content: `# Flutter wrapper
-keep class io.flutter.app.** { *; }
-keep class io.flutter.plugin.**  { *; }
-keep class io.flutter.util.**  { *; }
-keep class io.flutter.view.**  { *; }
-keep class io.flutter.embedding.**  { *; }
-keep class io.flutter.plugin.editing.**  { *; }
-keep class io.flutter.plugin.platform.**  { *; }
-keep class io.flutter.plugins.**  { *; }
-keep class com.flaming.cherubim.MainActivity { *; }

# V2Ray Dan Plugin
-keep class com.v2ray.dan.** { *; }

# V2Ray Go Bindings (gomobile)
-keep class libv2ray.** { *; }
-keep class go.** { *; }

# Prevent obfuscation of native methods
-keepclasseswithmembernames class * {
    native <methods>;
}

# Keep the native library loader
-keep class com.v2ray.dan.V2RayCoreManager { *; }
-keep class com.v2ray.dan.V2RayVPNService { *; }
-keep class com.v2ray.dan.V2RayProxyOnlyService { *; }

# Google Play Core (Fixes missing class warnings in R8)
-dontwarn com.google.android.play.core.splitcompat.SplitCompatApplication
-dontwarn com.google.android.play.core.splitinstall.SplitInstallException
-dontwarn com.google.android.play.core.splitinstall.SplitInstallManager
-dontwarn com.google.android.play.core.splitinstall.SplitInstallManagerFactory
-dontwarn com.google.android.play.core.splitinstall.SplitInstallRequest$Builder
-dontwarn com.google.android.play.core.splitinstall.SplitInstallRequest
-dontwarn com.google.android.play.core.splitinstall.SplitInstallSessionState
-dontwarn com.google.android.play.core.splitinstall.SplitInstallStateUpdatedListener
-dontwarn com.google.android.play.core.tasks.OnFailureListener
-dontwarn com.google.android.play.core.tasks.OnSuccessListener
-dontwarn com.google.android.play.core.tasks.Task
`
  },
  {
    id: "app-build-gradle-kts",
    name: "android/app/build.gradle.kts",
    content: `plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "com.flaming.cherubim"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        isCoreLibraryDesugaringEnabled = true
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    defaultConfig {
        // Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.flaming.cherubim"
        minSdk = flutter.minSdkVersion
        targetSdk = 34
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        multiDexEnabled = true
    }
    
    // ABI splits configuration for flutter_v2ray_client
    splits {
        abi {
            isEnable = true
            reset()
            include("x86_64", "armeabi-v7a", "arm64-v8a")
            isUniversalApk = true
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("debug")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )

            // NDK configuration for release builds
            ndk {
                abiFilters.addAll(setOf("x86_64", "armeabi-v7a", "arm64-v8a"))
                debugSymbolLevel = "FULL"
            }
        }
    }

    // Custom APK naming
    applicationVariants.all {
        val variant = this
        if (variant.buildType.name == "release") {
            variant.outputs.all {
                val output = this as com.android.build.gradle.internal.api.BaseVariantOutputImpl
                val baseName = "flaming-cherubim-v\${variant.versionName}"
                val currentName = output.name
                
                val abi = when {
                    currentName.contains("arm64", ignoreCase = true) -> "arm64-v8a"
                    currentName.contains("v7a", ignoreCase = true) -> "armeabi-v7a"
                    currentName.contains("x86_64", ignoreCase = true) -> "x86_64"
                    currentName.contains("universal", ignoreCase = true) -> "universal"
                    else -> null
                }
                
                output.outputFileName = if (abi != null) "\$baseName-\$abi.apk" else "\$baseName.apk"
            }
        }
    }
}

flutter {
    source = "../.."
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
}
`
  },
  {
    id: "android-manifest-real",
    name: "android/app/src/main/AndroidManifest.xml",
    content: `<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools"
    package="com.flaming.cherubim">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.CHANGE_NETWORK_STATE" />
    <uses-permission android:name="android.permission.BIND_VPN_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SYSTEM_EXEMPTED" />
    <!-- Add data sync permission for safer FGS type -->
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC" />

    <application
        android:label="Flaming Cherubim"
        android:name="\${applicationName}"
        android:icon="@mipmap/ic_launcher"
        android:enableOnBackInvokedCallback="true"
        android:hardwareAccelerated="true"
        android:usesCleartextTraffic="true"
        android:extractNativeLibs="true">
        
        <activity
            android:name="com.flaming.cherubim.MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:theme="@style/LaunchTheme"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|smallestScreenSize|locale|layoutDirection|fontScale|screenLayout|density|uiMode"
            android:hardwareAccelerated="true"
            android:windowSoftInputMode="adjustResize">
            <meta-data
              android:name="io.flutter.embedding.android.NormalTheme"
              android:resource="@style/NormalTheme"
              />
            <intent-filter>
                <action android:name="android.intent.action.MAIN"/>
                <category android:name="android.intent.category.LAUNCHER"/>
            </intent-filter>
        </activity>
        <meta-data
            android:name="flutterEmbedding"
            android:value="2" />

        <!-- Services for flutter_v2ray_client -->
        <service
            android:name="com.v2ray.dan.V2RayProxyOnlyService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="dataSync">
        </service>

        <service
            android:name="com.v2ray.dan.V2RayVPNService"
            android:enabled="true"
            android:exported="false"
            android:permission="android.permission.BIND_VPN_SERVICE"
            android:foregroundServiceType="specialUse">
            <intent-filter>
                <action android:name="android.net.VpnService" />
            </intent-filter>
            <property 
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" 
                android:value="vpn" 
                tools:replace="android:value" />
        </service>

        <receiver
            android:name="com.flaming.cherubim.ConnectWidgetProvider"
            android:exported="true">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.flaming.cherubim.action.WIDGET_CONNECT" />
                <action android:name="com.flaming.cherubim.action.WIDGET_DISCONNECT" />
                <action android:name="com.flaming.cherubim.action.UPDATE_WIDGET_STATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/connect_widget_info" />
        </receiver>

        <receiver
            android:name="com.flaming.cherubim.CircleWidgetProvider"
            android:exported="true">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.flaming.cherubim.action.CIRCLE_WIDGET_CONNECT" />
                <action android:name="com.flaming.cherubim.action.CIRCLE_WIDGET_DISCONNECT" />
                <action android:name="com.flaming.cherubim.action.UPDATE_WIDGET_STATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/circle_widget_info" />
        </receiver>
    </application>
    <queries>
        <intent>
            <action android:name="android.intent.action.PROCESS_TEXT"/>
            <data android:mimeType="text/plain"/>
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" />
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="http" />
        </intent>
    </queries>
</manifest>
`
  },
  {
    id: "main-activity",
    name: "android/app/src/main/kotlin/com/flaming/cherubim/MainActivity.kt",
    content: `package com.flaming.cherubim

import android.app.Activity
import android.content.Intent
import android.net.VpnService
import android.os.Build
import android.util.Log
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import android.net.TrafficStats
import android.os.Process

class MainActivity : FlutterActivity() {
    private val TAG = "MainActivity"
    private val VPN_PERMISSION_CHANNEL = "com.flaming.cherubim/vpn_permission"
    private val LOG_CHANNEL = "com.flaming.cherubim/logs"

    private val STATS_CHANNEL = "com.flaming.cherubim/stats"
    private val WIDGET_CHANNEL = "com.flaming.cherubim/widget"
    private val VPN_REQUEST_CODE = 1001
    
    private var vpnMethodChannel: MethodChannel? = null
    private var logChannel: MethodChannel? = null

    private var statsChannel: MethodChannel? = null
    private var widgetChannel: MethodChannel? = null
    private var pendingResult: MethodChannel.Result? = null
    
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        
        sendLog("INFO", "Configuring Flutter engine...")
        
        vpnMethodChannel = MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            VPN_PERMISSION_CHANNEL
        )
        
        vpnMethodChannel?.setMethodCallHandler { call, result ->
            when (call.method) {
                "requestVpnPermission" -> {
                    sendLog("INFO", "VPN permission requested from Flutter")
                    requestVpnPermission(result)
                }
                else -> {
                    sendLog("WARN", "Unknown VPN method called: \${call.method}")
                    result.notImplemented()
                }
            }
        }
        
        logChannel = MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            LOG_CHANNEL
        )
        
        statsChannel = MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            STATS_CHANNEL
        )
        
        statsChannel?.setMethodCallHandler { call, result ->
            if (call.method == "getUsageStats") {
                val uid = Process.myUid()
                val rx = TrafficStats.getUidRxBytes(uid)
                val tx = TrafficStats.getUidTxBytes(uid)
                
                val runtime = Runtime.getRuntime()
                val usedMemInBytes = runtime.totalMemory() - runtime.freeMemory()
                val usedMemInMB = usedMemInBytes.toDouble() / (1024 * 1024)
                
                result.success(mapOf(
                    "upload" to (if (tx == TrafficStats.UNSUPPORTED.toLong()) 0L else tx),
                    "download" to (if (rx == TrafficStats.UNSUPPORTED.toLong()) 0L else rx),
                    "memory" to usedMemInMB
                ))
            } else {
                result.notImplemented()
            }
        }
        
        widgetChannel = MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            WIDGET_CHANNEL
        )
        
        widgetChannel?.setMethodCallHandler { call, result ->
            val isConnected = call.argument<Boolean>("is_connected") ?: false
            
            if (call.method == "updateWidgetState") {
                val intent = Intent(ConnectWidgetProvider.ACTION_UPDATE_WIDGET_STATE)
                intent.setPackage(packageName)
                intent.putExtra("is_connected", isConnected)
                sendBroadcast(intent)
                result.success(null)
            } else if (call.method == "updateCircleWidgetState") {
                val intent = Intent(CircleWidgetProvider.ACTION_UPDATE_WIDGET_STATE)
                intent.setPackage(packageName)
                intent.putExtra("is_connected", isConnected)
                sendBroadcast(intent)
                result.success(null)
            } else {
                result.notImplemented()
            }
        }
        
        sendLog("INFO", "✓ Flutter engine configured successfully")
        sendLog("INFO", "✓ VPN permission channel: \$VPN_PERMISSION_CHANNEL")
        sendLog("INFO", "✓ Logging bridge channel: \$LOG_CHANNEL")
        sendLog("INFO", "✓ Stats channel: \$STATS_CHANNEL")
        sendLog("INFO", "Android version: \${Build.VERSION.SDK_INT} (\${Build.VERSION.RELEASE})")
        sendLog("INFO", "Device: \${Build.MANUFACTURER} \${Build.MODEL}")
    }
    
    private fun sendLog(level: String, message: String) {
        val fullMessage = "[Android] \$message"
        
        when (level) {
            "ERROR" -> Log.e(TAG, fullMessage)
            "WARN" -> Log.w(TAG, fullMessage)
            "DEBUG" -> Log.d(TAG, fullMessage)
            else -> Log.i(TAG, fullMessage)
        }
        
        try {
            logChannel?.invokeMethod("log", mapOf(
                "level" to level,
                "message" to fullMessage
            ))
        } catch (e: Exception) {
            Log.e(TAG, "Failed to send log to Flutter: \${e.message}")
        }
    }
    
    private fun requestVpnPermission(result: MethodChannel.Result) {
        try {
            sendLog("INFO", "========== VPN Permission Request ==========")
            sendLog("INFO", "Checking VPN permission status...")
            
            val intent = VpnService.prepare(this)
            
            if (intent != null) {
                sendLog("WARN", "VPN permission NOT granted - requesting user approval")
                sendLog("INFO", "Launching VPN permission dialog...")
                pendingResult = result
                startActivityForResult(intent, VPN_REQUEST_CODE)
            } else {
                sendLog("INFO", "✓ VPN permission ALREADY granted")
                sendLog("INFO", "========== VPN Permission: GRANTED ==========")
                result.success(true)
            }
        } catch (e: Exception) {
            sendLog("ERROR", "========== VPN Permission: FAILED ==========")
            sendLog("ERROR", "Exception requesting VPN permission: \${e.message}")
            sendLog("ERROR", "Stack trace: \${e.stackTraceToString()}")
            result.error("VPN_PERMISSION_ERROR", e.message, e.toString())
        }
    }
    
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        
        sendLog("DEBUG", "onActivityResult: requestCode=\$requestCode, resultCode=\$resultCode")
        
        if (requestCode == VPN_REQUEST_CODE) {
            val granted = resultCode == Activity.RESULT_OK
            
            sendLog("INFO", "========== VPN Permission Result ==========")
            if (granted) {
                sendLog("INFO", "✓ VPN permission GRANTED by user")
            } else {
                sendLog("WARN", "✗ VPN permission DENIED by user")
            }
            sendLog("INFO", "=========================================")
            
            pendingResult?.let { result ->
                try {
                    result.success(granted)
                    sendLog("DEBUG", "Permission result sent to Flutter: \$granted")
                } catch (e: Exception) {
                    sendLog("ERROR", "Error sending permission result to Flutter: \${e.message}")
                }
                pendingResult = null
            } ?: run {
                sendLog("WARN", "No pending result found for VPN permission")
            }
        }
    }
    
    override fun onDestroy() {
        sendLog("INFO", "MainActivity destroying - cleaning up channels")
        super.onDestroy()
        vpnMethodChannel?.setMethodCallHandler(null)
        logChannel?.setMethodCallHandler(null)
        statsChannel?.setMethodCallHandler(null)
        widgetChannel?.setMethodCallHandler(null)
        vpnMethodChannel = null
        logChannel = null
        statsChannel = null
        widgetChannel = null
        pendingResult = null
        sendLog("INFO", "MainActivity destroyed")
    }
}
`
  },
  {
    id: "connect-widget-provider",
    name: "android/app/src/main/kotlin/com/flaming/cherubim/ConnectWidgetProvider.kt",
    content: `package com.flaming.cherubim

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import com.v2ray.dan.V2RayVPNService

class ConnectWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_WIDGET_CONNECT = "com.flaming.cherubim.action.WIDGET_CONNECT"
        const val ACTION_WIDGET_DISCONNECT = "com.flaming.cherubim.action.WIDGET_DISCONNECT"
        const val ACTION_UPDATE_WIDGET_STATE = "com.flaming.cherubim.action.UPDATE_WIDGET_STATE"
        const val PREFS_NAME = "WidgetPrefs"
        const val PREF_IS_CONNECTED = "is_connected"
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onEnabled(context: Context) {}

    override fun onDisabled(context: Context) {}

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)

        if (intent.action == ACTION_WIDGET_CONNECT) {
            val appIntent = Intent(context, MainActivity::class.java)
            appIntent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            context.startActivity(appIntent)
        } else if (intent.action == ACTION_WIDGET_DISCONNECT) {
            val stopIntent = Intent(context, V2RayVPNService::class.java)
            stopIntent.action = V2RayVPNService.ACTION_STOP_VPN
            context.startService(stopIntent)
            
            setConnectedState(context, false)
            val appWidgetManager = AppWidgetManager.getInstance(context)
            val ids = appWidgetManager.getAppWidgetIds(ComponentName(context, ConnectWidgetProvider::class.java))
            for (id in ids) {
                updateAppWidget(context, appWidgetManager, id)
            }
        } else if (intent.action == ACTION_UPDATE_WIDGET_STATE) {
            val isConnected = intent.getBooleanExtra("is_connected", false)
            setConnectedState(context, isConnected)
            
            val appWidgetManager = AppWidgetManager.getInstance(context)
            val ids = appWidgetManager.getAppWidgetIds(ComponentName(context, ConnectWidgetProvider::class.java))
            for (id in ids) {
                updateAppWidget(context, appWidgetManager, id)
            }
        }
    }
}

private fun updateAppWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
    val isConnected = getConnectedState(context)
    val views = RemoteViews(context.packageName, R.layout.widget_connect)
    
    if (isConnected) {
        views.setTextViewText(R.id.widget_text, "DISCONNECT")
        views.setTextColor(R.id.widget_text, 0xFFFFFFFF.toInt())
        views.setInt(R.id.widget_root, "setBackgroundResource", R.drawable.widget_background_connected)
        
        val intent = Intent(context, ConnectWidgetProvider::class.java)
        intent.action = ConnectWidgetProvider.ACTION_WIDGET_DISCONNECT
        val pendingIntent = PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
    } else {
        views.setTextViewText(R.id.widget_text, "CONNECT")
        views.setTextColor(R.id.widget_text, 0xFF000000.toInt())
        views.setInt(R.id.widget_root, "setBackgroundResource", R.drawable.widget_background)
        
        val intent = Intent(context, ConnectWidgetProvider::class.java)
        intent.action = ConnectWidgetProvider.ACTION_WIDGET_CONNECT
        val pendingIntent = PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
    }

    appWidgetManager.updateAppWidget(appWidgetId, views)
}

private fun setConnectedState(context: Context, isConnected: Boolean) {
    val prefs = context.getSharedPreferences(ConnectWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit().putBoolean(ConnectWidgetProvider.PREF_IS_CONNECTED, isConnected).apply()
}

private fun getConnectedState(context: Context): Boolean {
    val prefs = context.getSharedPreferences(ConnectWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
    return prefs.getBoolean(ConnectWidgetProvider.PREF_IS_CONNECTED, false)
}
`
  },
  {
    id: "circle-widget-provider",
    name: "android/app/src/main/kotlin/com/flaming/cherubim/CircleWidgetProvider.kt",
    content: `package com.flaming.cherubim

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import com.v2ray.dan.V2RayVPNService

class CircleWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_WIDGET_CONNECT = "com.flaming.cherubim.action.CIRCLE_WIDGET_CONNECT"
        const val ACTION_WIDGET_DISCONNECT = "com.flaming.cherubim.action.CIRCLE_WIDGET_DISCONNECT"
        const val ACTION_UPDATE_WIDGET_STATE = "com.flaming.cherubim.action.UPDATE_WIDGET_STATE"
        const val PREFS_NAME = "CircleWidgetPrefs"
        const val PREF_IS_CONNECTED = "is_connected"
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onEnabled(context: Context) {}

    override fun onDisabled(context: Context) {}

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)

        if (intent.action == ACTION_WIDGET_CONNECT) {
            val appIntent = Intent(context, MainActivity::class.java)
            appIntent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            context.startActivity(appIntent)
        } else if (intent.action == ACTION_WIDGET_DISCONNECT) {
            val stopIntent = Intent(context, V2RayVPNService::class.java)
            stopIntent.action = V2RayVPNService.ACTION_STOP_VPN
            context.startService(stopIntent)
            
            setConnectedState(context, false)
            val appWidgetManager = AppWidgetManager.getInstance(context)
            val ids = appWidgetManager.getAppWidgetIds(ComponentName(context, CircleWidgetProvider::class.java))
            for (id in ids) {
                updateAppWidget(context, appWidgetManager, id)
            }
        } else if (intent.action == ACTION_UPDATE_WIDGET_STATE) {
            val isConnected = intent.getBooleanExtra("is_connected", false)
            setConnectedState(context, isConnected)
            
            val appWidgetManager = AppWidgetManager.getInstance(context)
            val ids = appWidgetManager.getAppWidgetIds(ComponentName(context, CircleWidgetProvider::class.java))
            for (id in ids) {
                updateAppWidget(context, appWidgetManager, id)
            }
        }
    }
}

private fun updateAppWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
    val isConnected = getConnectedState(context)
    val views = RemoteViews(context.packageName, R.layout.widget_circle)
    
    if (isConnected) {
        views.setTextViewText(R.id.widget_text, "DISCONNECT")
        views.setTextColor(R.id.widget_text, 0xFFFFFFFF.toInt())
        views.setImageViewResource(R.id.widget_circle_bg, R.drawable.widget_background_circle_connected)
        
        val intent = Intent(context, CircleWidgetProvider::class.java)
        intent.action = CircleWidgetProvider.ACTION_WIDGET_DISCONNECT
        val pendingIntent = PendingIntent.getBroadcast(context, 1, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
    } else {
        views.setTextViewText(R.id.widget_text, "CONNECT")
        views.setTextColor(R.id.widget_text, 0xFF000000.toInt())
        views.setImageViewResource(R.id.widget_circle_bg, R.drawable.widget_background_circle)
        
        val intent = Intent(context, CircleWidgetProvider::class.java)
        intent.action = CircleWidgetProvider.ACTION_WIDGET_CONNECT
        val pendingIntent = PendingIntent.getBroadcast(context, 1, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
    }

    appWidgetManager.updateAppWidget(appWidgetId, views)
}

private fun setConnectedState(context: Context, isConnected: Boolean) {
    val prefs = context.getSharedPreferences(CircleWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit().putBoolean(CircleWidgetProvider.PREF_IS_CONNECTED, isConnected).apply()
}

private fun getConnectedState(context: Context): Boolean {
    val prefs = context.getSharedPreferences(CircleWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
    return prefs.getBoolean(CircleWidgetProvider.PREF_IS_CONNECTED, false)
}
`
  },
  {
    id: "widget-background",
    name: "android/app/src/main/res/drawable/widget_background.xml",
    content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android">
    <solid android:color="#FFFFFF" />
    <corners android:radius="16dp" />
</shape>
`
  },
  {
    id: "widget-background-connected",
    name: "android/app/src/main/res/drawable/widget_background_connected.xml",
    content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android">
    <solid android:color="#F44336" />
    <corners android:radius="16dp" />
</shape>
`
  },
  {
    id: "widget-background-circle",
    name: "android/app/src/main/res/drawable/widget_background_circle.xml",
    content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="#FFFFFF" />
</shape>
`
  },
  {
    id: "widget-background-circle-connected",
    name: "android/app/src/main/res/drawable/widget_background_circle_connected.xml",
    content: `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="#F44336" />
</shape>
`
  },
  {
    id: "launch-background",
    name: "android/app/src/main/res/drawable/launch_background.xml",
    content: `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="?android:colorBackground" />
</layer-list>
`
  },
  {
    id: "ic-shield",
    name: "android/app/src/main/res/drawable/ic_shield.xml",
    content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M12,1L3,5v6c0,5.55 3.84,10.74 9,12 5.16,-1.26 9,-6.45 9,-12V5l-9,-4zm0,10.99h7c-0.53,4.12 -3.28,7.79 -7,8.94V12H5V6.3l7,-3.11v8.8z" />
</vector>
`
  },
  {
    id: "widget-circle-layout",
    name: "android/app/src/main/res/layout/widget_circle.xml",
    content: `<?xml version="1.0" encoding="utf-8"?>
<RelativeLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:padding="8dp">

    <FrameLayout
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:layout_centerInParent="true">

        <ImageView
            android:id="@+id/widget_circle_bg"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:layout_gravity="center"
            android:src="@drawable/widget_background_circle"
            android:scaleType="fitXY" />

        <TextView
            android:id="@+id/widget_text"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_gravity="center"
            android:text="CONNECT"
            android:textColor="#000000"
            android:textSize="12sp"
            android:textStyle="bold"
            android:letterSpacing="0.1"
            android:gravity="center" />

    </FrameLayout>

</RelativeLayout>
`
  },
  {
    id: "widget-connect-layout",
    name: "android/app/src/main/res/layout/widget_connect.xml",
    content: `<?xml version="1.0" encoding="utf-8"?>
<RelativeLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_background"
    android:padding="8dp">

    <TextView
        android:id="@+id/widget_text"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_centerInParent="true"
        android:text="CONNECT"
        android:textColor="#000000"
        android:textSize="14sp"
        android:textStyle="bold"
        android:letterSpacing="0.1"
        />

</RelativeLayout>
`
  },
  {
    id: "pubspec-yaml",
    name: "pubspec.yaml",
    content: `name: flaming_cherubim
description: "Flaming Cherubim — A high-performance, modern V2Ray VPN client with support for VLESS, VMess, and Reality protocols."
publish_to: 'none'

version: 0.0.8

environment:
  sdk: ^3.10.0

dependencies:
  flutter:
    sdk: flutter

  cupertino_icons: ^1.0.8
  
  v2ray_dan:
    path: packages/v2ray_dan
  
  provider: ^6.1.1
  
  shared_preferences: ^2.2.2
  
  uuid: ^4.2.2
  http: ^1.1.2
  webview_flutter: ^4.4.4
  package_info_plus: ^9.0.0
  url_launcher: ^6.3.2
  flutter_markdown_plus: ^1.0.5
  window_manager: ^0.5.1

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^6.0.0

flutter:
  uses-material-design: true
  
  assets:
    - assets/logo.png
    - CHANGELOG.md
`
  },
  {
    id: "analysis-options-yaml",
    name: "analysis_options.yaml",
    content: `include: package:flutter_lints/flutter.yaml

linter:
  rules:
    # avoid_print: false
    # prefer_single_quotes: true
`
  },
  {
    id: "v2ray-server-model",
    name: "lib/models/v2ray_server.dart",
    content: `import 'dart:convert';

class V2RayServer {
  final String id;
  final String name;
  final String address;
  final int port;
  final String uuid;
  final String protocol; // vmess, vless
  final int alterId;
  final String network; // tcp, ws, etc.
  final String type; // none, http, etc.
  final String? host;
  final String? path;
  final String tls; // tls, none
  final String? security; // aes-128-gcm, chacha20-poly1305, auto, none
  final String? encryption; // For VLESS
  final String? flow; // For VLESS (xtls-rprx-vision, etc.)
  final String? sni;
  final String? alpn;
  final String? fingerprint;
  final String? publicKey; // For Reality
  final String? shortId; // For Reality
  final String? spiderX; // For Reality

  V2RayServer({
    required this.id,
    required this.name,
    required this.address,
    required this.port,
    required this.uuid,
    this.protocol = 'vmess',
    this.alterId = 0,
    this.network = 'tcp',
    this.type = 'none',
    this.host,
    this.path,
    this.tls = 'none',
    this.security,
    this.encryption,
    this.flow,
    this.sni,
    this.alpn,
    this.fingerprint,
    this.publicKey,
    this.shortId,
    this.spiderX,
  });

  // Parse from any supported link
  factory V2RayServer.fromAnyLink(String link) {
    final trimmed = link.trim();
    if (trimmed.startsWith('vmess://')) {
      return V2RayServer.fromVmessLink(trimmed);
    } else if (trimmed.startsWith('vless://')) {
      return V2RayServer.fromVlessLink(trimmed);
    } else {
      throw Exception('Unsupported link protocol');
    }
  }

  // Parse from vmess:// share link
  factory V2RayServer.fromVmessLink(String vmessLink) {
    try {
      final trimmedLink = vmessLink.trim();
      if (!trimmedLink.startsWith('vmess://')) {
        throw Exception('Invalid vmess link format');
      }

      // Remove vmess:// prefix and handle potential whitespace
      String base64String = trimmedLink.replaceFirst('vmess://', '').replaceAll(RegExp(r'\\s+'), '');

      // Fix base64 padding if necessary
      while (base64String.length % 4 != 0) {
        base64String += '=';
      }

      // Decode base64
      String jsonString;
      try {
        jsonString = utf8.decode(base64.decode(base64String));
      } catch (e) {
        // Try URL-safe base64 if standard fails
        final urlSafeBase64 = base64String.replaceAll('-', '+').replaceAll('_', '/');
        jsonString = utf8.decode(base64.decode(urlSafeBase64));
      }

      final jsonData = json.decode(jsonString) as Map<String, dynamic>;

      // Generate unique ID
      final id = DateTime.now().millisecondsSinceEpoch.toString();

      final name = jsonData['ps'] as String? ?? 'Server \$id';
      final address = jsonData['add'] as String?;
      final portStr = jsonData['port']?.toString();
      final uuid = jsonData['id'] as String?;

      if (address == null || portStr == null || uuid == null) {
        throw Exception('Missing required fields in vmess JSON (add, port, or id)');
      }

      return V2RayServer(
        id: id,
        name: name,
        address: address,
        port: int.parse(portStr),
        uuid: uuid,
        protocol: 'vmess',
        alterId: int.parse(jsonData['aid']?.toString() ?? '0'),
        network: jsonData['net'] as String? ?? 'tcp',
        type: jsonData['type'] as String? ?? 'none',
        host: jsonData['host'] as String?,
        path: jsonData['path'] as String?,
        tls: jsonData['tls'] as String? ?? 'none',
        security: jsonData['scy'] as String?,
      );
    } catch (e) {
      throw Exception('Failed to parse vmess link: \$e');
    }
  }

  // Parse from vless:// share link
  factory V2RayServer.fromVlessLink(String vlessLink) {
    try {
      final uri = Uri.parse(vlessLink);
      if (uri.scheme != 'vless') {
        throw Exception('Invalid vless link format');
      }

      final id = DateTime.now().millisecondsSinceEpoch.toString();
      final uuid = uri.userInfo;
      final address = uri.host;
      final port = uri.port == 0 ? 443 : uri.port;

      String name = 'Server \$id';
      if (uri.fragment.isNotEmpty) {
        name = Uri.decodeComponent(uri.fragment);
      } else if (uri.queryParameters.containsKey('remark')) {
        name = Uri.decodeComponent(uri.queryParameters['remark']!);
      }

      final queryParams = uri.queryParameters;

      return V2RayServer(
        id: id,
        name: name,
        address: address,
        port: port,
        uuid: uuid,
        protocol: 'vless',
        network: queryParams['type'] ?? 'tcp',
        tls: queryParams['security'] ?? 'none',
        host: queryParams['host'],
        path: queryParams['path'],
        encryption: queryParams['encryption'] ?? 'none',
        flow: queryParams['flow'],
        sni: queryParams['sni'],
        alpn: queryParams['alpn'],
        fingerprint: queryParams['fp'] ?? queryParams['fingerprint'],
        publicKey: queryParams['pbk'],
        shortId: queryParams['sid'],
        spiderX: queryParams['spx'],
      );
    } catch (e) {
      throw Exception('Failed to parse vless link: \$e');
    }
  }

  // Convert to JSON for storage
  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'address': address,
      'port': port,
      'uuid': uuid,
      'protocol': protocol,
      'alterId': alterId,
      'network': network,
      'type': type,
      'host': host,
      'path': path,
      'tls': tls,
      'security': security,
      'encryption': encryption,
      'flow': flow,
      'sni': sni,
      'alpn': alpn,
      'fingerprint': fingerprint,
      'publicKey': publicKey,
      'shortId': shortId,
      'spiderX': spiderX,
    };
  }

  // Create from JSON
  factory V2RayServer.fromJson(Map<String, dynamic> json) {
    return V2RayServer(
      id: json['id'] as String,
      name: json['name'] as String,
      address: json['address'] as String,
      port: json['port'] as int,
      uuid: json['uuid'] as String,
      protocol: json['protocol'] as String? ?? 'vmess',
      alterId: json['alterId'] as int? ?? 0,
      network: json['network'] as String? ?? 'tcp',
      type: json['type'] as String? ?? 'none',
      host: json['host'] as String?,
      path: json['path'] as String?,
      tls: json['tls'] as String? ?? 'none',
      security: json['security'] as String?,
      encryption: json['encryption'] as String?,
      flow: json['flow'] as String?,
      sni: json['sni'] as String?,
      alpn: json['alpn'] as String?,
      fingerprint: json['fingerprint'] as String?,
      publicKey: json['publicKey'] as String?,
      shortId: json['shortId'] as String?,
      spiderX: json['spiderX'] as String?,
    );
  }

  // Generate V2Ray config JSON
  Map<String, dynamic> toV2RayConfig({List<String>? customDns}) {
    final outboundSettings = _buildOutboundSettings();

    return {
      'log': {'loglevel': 'warning'},
      'dns': {
        'hosts': {'dns.google': '8.8.8.8', 'proxy.google': '8.8.4.4'},
        'servers': customDns ?? ['8.8.8.8', '8.8.4.4', '1.1.1.1', 'localhost'],
      },
      'routing': {
        'domainStrategy': 'IPOnDemand',
        'rules': [
          {'type': 'field', 'port': 53, 'outboundTag': 'dns-out'},
          {
            'type': 'field',
            'ip': ['1.1.1.1', '8.8.8.8', '8.8.4.4'],
            'outboundTag': 'proxy',
          },
          {
            'type': 'field',
            'domain': ['geosite:google', 'geosite:github'],
            'outboundTag': 'proxy',
          },
          {'type': 'field', 'outboundTag': 'proxy', 'network': 'tcp,udp'},
        ],
      },
      'outbounds': [
        {'tag': 'proxy', 'protocol': protocol, 'settings': outboundSettings, 'streamSettings': _buildStreamSettings()},
        {'tag': 'direct', 'protocol': 'freedom', 'settings': {}},
        {'tag': 'block', 'protocol': 'blackhole', 'settings': {}},
        {'tag': 'dns-out', 'protocol': 'dns', 'settings': {}},
      ],
    };
  }

  Map<String, dynamic> _buildOutboundSettings() {
    if (protocol == 'vmess') {
      return {
        'vnext': [
          {
            'address': address,
            'port': port,
            'users': [
              {'id': uuid, 'alterId': alterId, 'security': security ?? 'auto'},
            ],
          },
        ],
      };
    } else {
      final userSettings = <String, dynamic>{'id': uuid, 'encryption': encryption ?? 'none'};

      if (flow != null && flow!.isNotEmpty) {
        userSettings['flow'] = flow!;
      }

      return {
        'vnext': [
          {
            'address': address,
            'port': port,
            'users': [userSettings],
          },
        ],
      };
    }
  }

  Map<String, dynamic> _buildStreamSettings() {
    final streamSettings = <String, dynamic>{
      'network': network,
      'security': tls == 'none' ? 'none' : tls,
    };

    if (network == 'ws') {
      streamSettings['wsSettings'] = {
        if (host != null) 'headers': {'Host': host},
        if (path != null) 'path': path,
      };
    }

    if (network == 'tcp' && type != 'none') {
      streamSettings['tcpSettings'] = {
        'header': {
          'type': type,
          if (type == 'http')
            'request': {
              'version': '1.1',
              'method': 'GET',
              'uri': ['/'],
              'headers': {
                'Host': [host ?? address],
                'User-Agent': ['Mozilla/5.5 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'],
                'Content-Type': ['application/octet-stream'],
                'Transfer-Encoding': ['chunked'],
              },
            },
        },
      };
    }

    if (tls != 'none') {
      streamSettings['tlsSettings'] = {
        'serverName': sni ?? host ?? address,
        'allowInsecure': true,
        if (alpn != null && alpn!.isNotEmpty) 'alpn': alpn!.split(','),
        if (fingerprint != null) 'fingerprint': fingerprint,
      };
    }

    if (tls == 'reality') {
      streamSettings['realitySettings'] = {
        'show': false,
        'fingerprint': fingerprint ?? 'chrome',
        'serverName': sni ?? host ?? address,
        'publicKey': publicKey ?? '',
        'shortId': shortId ?? '',
        'spiderX': spiderX ?? '',
      };
    }

    return streamSettings;
  }

  @override
  String toString() {
    return 'V2RayServer(name: \$name, address: \$address:\$port, protocol: \$protocol)';
  }

  String toShareLink() {
    if (protocol == 'vmess') {
      return _generateVmessShareLink();
    } else {
      return _generateVlessShareLink();
    }
  }

  String _generateVmessShareLink() {
    final vmessData = {
      'v': '2',
      'ps': name,
      'add': address,
      'port': port.toString(),
      'id': uuid,
      'aid': alterId.toString(),
      'net': network,
      'type': type,
      if (host != null) 'host': host,
      if (path != null) 'path': path,
      'tls': tls,
      if (security != null) 'scy': security,
    };

    final jsonString = json.encode(vmessData);
    final base64String = base64.encode(utf8.encode(jsonString));
    return 'vmess://\$base64String';
  }

  String _generateVlessShareLink() {
    String userInfo = uuid;
    String authority = '\$address:\$port';
    String query = '';

    if (network.isNotEmpty && network != 'tcp') {
      query += 'type=\$network';
    }

    if (security != null && security!.isNotEmpty && security != 'none') {
      if (query.isNotEmpty) query += '&';
      query += 'security=\$security';
    }

    if (host != null && host!.isNotEmpty) {
      if (query.isNotEmpty) query += '&';
      query += 'host=\${Uri.encodeComponent(host!)}';
    }

    if (path != null && path!.isNotEmpty) {
      if (query.isNotEmpty) query += '&';
      query += 'path=\${Uri.encodeComponent(path!)}';
    }

    if (encryption != null && encryption!.isNotEmpty) {
      if (query.isNotEmpty) query += '&';
      query += 'encryption=\$encryption';
    }

    if (flow != null && flow!.isNotEmpty) {
      if (query.isNotEmpty) query += '&';
      query += 'flow=\${Uri.encodeComponent(flow!)}';
    }

    final encodedName = Uri.encodeComponent(name);
    final fragment = encodedName;

    String url = 'vless://\$userInfo@\$authority';
    if (query.isNotEmpty) url += '?\$query';
    url += '#\$fragment';

    return url;
  }
}
`
  },
  {
    id: "proxy-mode-model",
    name: "lib/models/proxy_mode.dart",
    content: `enum ProxyMode {
  http,
  socks,
  both;

  String get displayName {
    switch (this) {
      case ProxyMode.http:
        return 'HTTP';
      case ProxyMode.socks:
        return 'SOCKS';
      case ProxyMode.both:
        return 'BOTH';
    }
  }

  String toJson() => name;

  static ProxyMode fromJson(String json) {
    try {
      return ProxyMode.values.firstWhere((e) => e.name == json);
    } catch (_) {
      return ProxyMode.socks; // Default fallback
    }
  }

  static ProxyMode get defaultMode => ProxyMode.socks;
}
`
  },
  {
    id: "ping-settings-model",
    name: "lib/models/ping_settings.dart",
    content: `class PingSettings {
  final int chunkSize; // How many servers to ping concurrently
  final int timeoutPerPing; // Timeout for single ping (seconds)
  final int pingSize; // Size of ping packet (bytes)
  final int timeoutPerChunk; // Total timeout for chunk (seconds)
  final int retryCount; // Number of ping attempts per server

  const PingSettings({this.chunkSize = 3, this.timeoutPerPing = 5, this.pingSize = 32, this.timeoutPerChunk = 15, this.retryCount = 3});

  // Default settings
  static const PingSettings defaultSettings = PingSettings();

  // Convert to JSON for storage
  Map<String, dynamic> toJson() {
    return {
      'chunkSize': chunkSize,
      'timeoutPerPing': timeoutPerPing,
      'pingSize': pingSize,
      'timeoutPerChunk': timeoutPerChunk,
      'retryCount': retryCount,
    };
  }

  // Create from JSON
  factory PingSettings.fromJson(Map<String, dynamic> json) {
    return PingSettings(
      chunkSize: json['chunkSize'] as int? ?? 3,
      timeoutPerPing: json['timeoutPerPing'] as int? ?? 5,
      pingSize: json['pingSize'] as int? ?? 32,
      timeoutPerChunk: json['timeoutPerChunk'] as int? ?? 15,
      retryCount: json['retryCount'] as int? ?? 3,
    );
  }

  // Create a copy with modified values
  PingSettings copyWith({int? chunkSize, int? timeoutPerPing, int? pingSize, int? timeoutPerChunk, int? retryCount}) {
    return PingSettings(
      chunkSize: chunkSize ?? this.chunkSize,
      timeoutPerPing: timeoutPerPing ?? this.timeoutPerPing,
      pingSize: pingSize ?? this.pingSize,
      timeoutPerChunk: timeoutPerChunk ?? this.timeoutPerChunk,
      retryCount: retryCount ?? this.retryCount,
    );
  }

  @override
  String toString() {
    return 'PingSettings(chunk: \$chunkSize, timeout: \${timeoutPerPing}s, size: \${pingSize}B)';
  }
}
`
  },
  {
    id: "ping-result-model",
    name: "lib/models/ping_result.dart",
    content: `class PingResult {
  final String serverId;
  final int? latencyMs;
  final bool isSuccess;
  final DateTime timestamp;
  final String? errorMessage;

  PingResult({required this.serverId, this.latencyMs, required this.isSuccess, required this.timestamp, this.errorMessage});

  // Create success result
  factory PingResult.success({required String serverId, required int latencyMs}) {
    return PingResult(serverId: serverId, latencyMs: latencyMs, isSuccess: true, timestamp: DateTime.now());
  }

  // Create failure result
  factory PingResult.failure({required String serverId, required String errorMessage}) {
    return PingResult(serverId: serverId, isSuccess: false, timestamp: DateTime.now(), errorMessage: errorMessage);
  }

  // Convert to JSON for storage
  Map<String, dynamic> toJson() {
    return {
      'serverId': serverId,
      'latencyMs': latencyMs,
      'isSuccess': isSuccess,
      'timestamp': timestamp.toIso8601String(),
      'errorMessage': errorMessage,
    };
  }

  // Create from JSON
  factory PingResult.fromJson(Map<String, dynamic> json) {
    return PingResult(
      serverId: json['serverId'] as String,
      latencyMs: json['latencyMs'] as int?,
      isSuccess: json['isSuccess'] as bool,
      timestamp: DateTime.parse(json['timestamp'] as String),
      errorMessage: json['errorMessage'] as String?,
    );
  }

  String get displayLatency {
    if (!isSuccess) return 'Failed';
    if (latencyMs == null) return 'N/A';
    if (latencyMs! < 1000) return '\${latencyMs}ms';
    return '\${(latencyMs! / 1000).toStringAsFixed(1)}s';
  }

  @override
  String toString() {
    return 'PingResult(serverId: \$serverId, latency: \$displayLatency, success: \$isSuccess)';
  }
}
`
  },
  {
    id: "dns-preset-model",
    name: "lib/models/dns_preset.dart",
    content: `class DnsPreset {
  final String id;
  final String name;
  final String address;

  DnsPreset({required this.id, required this.name, required this.address});

  Map<String, dynamic> toJson() => {'id': id, 'name': name, 'address': address};

  factory DnsPreset.fromJson(Map<String, dynamic> json) =>
      DnsPreset(id: json['id'] as String, name: json['name'] as String, address: json['address'] as String);
}
`
  }
];

export const VPN_EXAMPLES: CodeFile[] = [
  ...BASE_VPN_EXAMPLES,
  ...vpnScreens,
  ...vpnServices,
  ...vpnMain,
  ...vpnWidgets,
  ...vpnTheme,
  ...vpnAndroidDebug,
  ...vpnAndroidProfile
];

