export interface AndroidProjectFile {
  path: string;
  content: string;
}

export interface AndroidBuildGradleSpec {
  namespace: string;
  applicationId: string;
  minSdk: number;
  targetSdk: number;
  compileSdk: number;
  versionCode: number;
  versionName: string;
  apkFileName: string;
  sourceBundleFileName: string;
  hasCustomAssembleRelease: boolean;
}

export function parseAndroidBuildGradle(gradleContent: string): AndroidBuildGradleSpec {
  const nsMatch = gradleContent.match(/namespace\s+['"]([^'"]+)['"]/);
  const appIdMatch = gradleContent.match(/applicationId\s+['"]([^'"]+)['"]/);
  const compileSdkMatch = gradleContent.match(/compileSdk\s+(\d+)/);
  const minSdkMatch = gradleContent.match(/minSdk\s+(\d+)/);
  const targetSdkMatch = gradleContent.match(/targetSdk\s+(\d+)/);
  const versionCodeMatch = gradleContent.match(/versionCode\s+(\d+)/);
  const versionNameMatch = gradleContent.match(/versionName\s+['"]([^'"]+)['"]/);

  const applicationId = appIdMatch?.[1] || 'app.korvil.kai';
  const versionName = versionNameMatch?.[1] || '1.0.0';
  return {
    namespace: nsMatch?.[1] || applicationId,
    applicationId,
    compileSdk: Number(compileSdkMatch?.[1] || 35),
    minSdk: Number(minSdkMatch?.[1] || 24),
    targetSdk: Number(targetSdkMatch?.[1] || 35),
    versionCode: Number(versionCodeMatch?.[1] || 1),
    versionName,
    apkFileName: `kai-app-v${versionName}-release.apk`,
    sourceBundleFileName: `kai-app-v${versionName}-sok-artifact.zip`,
    hasCustomAssembleRelease: /assembleRelease/.test(gradleContent) && /packageKaiSourceRelease/.test(gradleContent),
  };
}

export function buildCapacitorConfigJson(appUrl = 'https://korvil-app.github.io/kai-app/'): string {
  return JSON.stringify(
    {
      appId: 'app.korvil.kai',
      appName: 'K-AI APP',
      webDir: 'dist',
      bundledWebRuntime: false,
      server: {
        url: appUrl,
        cleartext: false,
        androidScheme: 'https',
        allowNavigation: ['korvil-app.github.io', '*.pollinations.ai', '*.googleapis.com', '*.firebaseapp.com'],
      },
      android: {
        allowMixedContent: false,
        captureInput: true,
        webContentsDebuggingEnabled: false,
      },
    },
    null,
    2
  );
}

export function buildAndroidAssetLinksJson(): string {
  return JSON.stringify(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'app.korvil.kai',
          sha256_cert_fingerprints: [],
        },
      },
    ],
    null,
    2
  );
}

export function getAndroidNativeProjectFiles(
  appUrl = 'https://korvil-app.github.io/kai-app/'
): AndroidProjectFile[] {
  return [
    {
      path: 'capacitor.config.json',
      content: buildCapacitorConfigJson(appUrl),
    },
    {
      path: 'android/settings.gradle',
      content: `rootProject.name = "K-AI APP"
include ':app'
`,
    },
    {
      path: 'android/build.gradle',
      content: `buildscript {
    ext.kotlin_version = '1.9.24'
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath 'com.android.tools.build:gradle:8.5.2'
        classpath "org.jetbrains.kotlin:kotlin-gradle-plugin:\$kotlin_version"
    }
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}
`,
    },
    {
      path: 'android/gradle.properties',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=true
`,
    },
    {
      path: 'android/app/build.gradle',
      content: `plugins {
    id 'com.android.application'
    id 'org.jetbrains.kotlin.android'
}

android {
    namespace 'app.korvil.kai'
    compileSdk 35

    defaultConfig {
        applicationId "app.korvil.kai"
        minSdk 24
        targetSdk 35
        versionCode 1
        versionName "1.0.0"
        setProperty("archivesBaseName", "kai-app-v\${versionName}")
    }

    buildTypes {
        release {
            minifyEnabled false
            signingConfig signingConfigs.debug
        }
        debug {
            minifyEnabled false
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
    implementation 'androidx.core:core-ktx:1.13.1'
    implementation 'androidx.appcompat:appcompat:1.7.0'
}

def sokArtifactZipName = "kai-app-v\${android.defaultConfig.versionName}-sok-artifact.zip"
def sokArtifactDir = file("\${buildDir}/outputs/apk/release")

tasks.register("packageKaiSourceRelease", Zip) {
    group = "korvil"
    description = "Empacota o código fonte do K-AI APP e gera artefato de download para o sistema S.O.K no assembleRelease."
    archiveFileName.set(sokArtifactZipName)
    destinationDirectory.set(sokArtifactDir)
    from(rootProject.file("..")) {
        include "sok-app/**"
        include "src/**"
        include "sok/**"
        include "public/**"
        include "index.html"
        include "package.json"
        include "capacitor.config.json"
        include "vite.config.ts"
        include "android/app/build.gradle"
    }
}

tasks.matching { it.name == "assembleRelease" }.configureEach {
    finalizedBy("packageKaiSourceRelease")
}
`,
    },
    {
      path: 'android/app/src/main/res/values/strings.xml',
      content: `<resources>
    <string name="app_name">K-AI APP</string>
</resources>
`,
    },
    {
      path: 'android/app/src/main/AndroidManifest.xml',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="app.korvil.kai">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-permission android:name="android.permission.VIBRATE" />

    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.AppCompat.DayNight.NoActionBar"
        android:usesCleartextTraffic="false">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTask"
            android:windowSoftInputMode="adjustResize"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden|uiMode">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="korvil-app.github.io" android:pathPrefix="/kai-app" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
    },
    {
      path: 'android/app/src/main/java/app/korvil/kai/MainActivity.kt',
      content: `package app.korvil.kai

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        fileUploadCallback?.onReceiveValue(uris)
        fileUploadCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestRuntimePermissions()

        webView = WebView(this)
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val url = request?.url?.toString() ?: return false
                if (url.startsWith("https://korvil-app.github.io") || url.contains(".run.app")) {
                    return false
                }
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest?) {
                runOnUiThread {
                    request?.grant(request.resources)
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback
                val intent = fileChooserParams?.createIntent() ?: return false
                fileChooserLauncher.launch(intent)
                return true
            }
        }

        val targetUrl = intent?.dataString ?: "${appUrl}"
        webView.loadUrl(targetUrl)
        setContentView(webView)
    }

    private fun requestRuntimePermissions() {
        val needed = arrayOf(
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO
        ).filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (needed.isNotEmpty()) {
            permissionLauncher.launch(needed.toTypedArray())
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}
`,
    },
    {
      path: '.github/workflows/build-apk.yml',
      content: `name: Build K-AI APP Android APK

on:
  workflow_dispatch:
  push:
    branches: [main]
    paths:
      - 'android/**'
      - 'capacitor.config.json'
      - '.github/workflows/build-apk.yml'

permissions:
  contents: write

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'
      - name: Setup Android SDK
        uses: android-actions/setup-android@v3
      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'
      - name: Build Release APK & Custom assembleRelease Artifact
        working-directory: android
        run: |
          gradle wrapper --gradle-version 8.7
          chmod +x gradlew
          ./gradlew assembleRelease
          mkdir -p dist-apk
          cp app/build/outputs/apk/release/*.apk dist-apk/ || true
          cp app/build/outputs/apk/release/*.zip dist-apk/ || true
      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        if: always()
        with:
          name: kai-app-android-apk
          path: android/app/build/outputs/apk/**/*.apk
      - name: Publish Release APK & Source Artifact
        if: success()
        uses: softprops/action-gh-release@v2
        with:
          tag_name: kai-app-latest-apk
          name: K-AI APP Android APK
          files: android/dist-apk/*
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
`,
    },
    {
      path: 'README-ANDROID-APK.txt',
      content: `K-AI APP — PROJETO ANDROID NATIVO (app.korvil.kai)
URL do K-AI APP: ${appUrl}
Fonte S.O.K: https://korvil-app.github.io/sok/

1. No Android Studio: abra a pasta "android/" e clique em Build > Build APK(s).
2. Pelo GitHub Actions (automático): ao publicar para korvil-app/kai-app, o workflow ".github/workflows/build-apk.yml" gera o arquivo "app-debug.apk" na aba Actions e na Release "kai-app-latest-apk".
3. O aplicativo Android nativo abre o K-AI APP com permissões de câmera (Scanner + GCM), microfone (voz "Cai") e armazenamento sem congelar os modelos de IA.
`,
    },
  ];
}

// Pure JS/TS minimal CRC32 + Uncompressed ZIP builder (zero dependencies, works in Browser & Node)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32Bytes(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZipArchiveUint8(files: AndroidProjectFile[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.path);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32Bytes(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + endRecord.length;
  const result = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    result.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    result.set(part, pos);
    pos += part.length;
  }
  result.set(endRecord, pos);
  return result;
}
