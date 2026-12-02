import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  createZipArchiveUint8,
  getAndroidNativeProjectFiles,
  parseAndroidBuildGradle,
} from '../sok/androidProject.ts';

const rootDir = process.cwd();
const buildGradlePath = path.resolve(rootDir, 'android/app/build.gradle');
const downloadsDir = path.resolve(rootDir, 'public/downloads');
fs.mkdirSync(downloadsDir, { recursive: true });

const gradleContent = fs.existsSync(buildGradlePath)
  ? fs.readFileSync(buildGradlePath, 'utf8')
  : '';
const gradleSpec = parseAndroidBuildGradle(gradleContent);

function hasCommand(cmd) {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function walkSourceFiles(dirs, rootFiles) {
  const collected = [];
  const allowedExts = new Set([
    '.ts',
    '.tsx',
    '.js',
    '.mjs',
    '.json',
    '.html',
    '.css',
    '.svg',
    '.gradle',
    '.properties',
    '.xml',
    '.kt',
    '.yml',
    '.yaml',
  ]);

  const visit = (absDir, relBase) => {
    if (!fs.existsSync(absDir)) return;
    for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
      if (
        entry.name.startsWith('.') ||
        entry.name === 'node_modules' ||
        entry.name === 'dist' ||
        entry.name === 'build' ||
        entry.name === 'downloads'
      ) {
        continue;
      }
      const absPath = path.join(absDir, entry.name);
      const relPath = `${relBase}/${entry.name}`;
      if (entry.isDirectory()) {
        visit(absPath, relPath);
      } else if (entry.isFile() && allowedExts.has(path.extname(entry.name).toLowerCase())) {
        try {
          const stat = fs.statSync(absPath);
          if (stat.size <= 350_000) {
            collected.push({ path: relPath, content: fs.readFileSync(absPath, 'utf8') });
          }
        } catch {
          // Skip unreadable files
        }
      }
    }
  };

  for (const dir of dirs) {
    visit(path.resolve(rootDir, dir), dir);
  }
  for (const rel of rootFiles) {
    const abs = path.resolve(rootDir, rel);
    if (fs.existsSync(abs)) {
      collected.push({ path: rel, content: fs.readFileSync(abs, 'utf8') });
    }
  }
  return collected;
}

let builtApkPath = null;
const androidDir = path.resolve(rootDir, 'android');

if (hasCommand('java') && (fs.existsSync(path.join(androidDir, 'gradlew')) || hasCommand('gradle'))) {
  try {
    if (!fs.existsSync(path.join(androidDir, 'gradlew')) && hasCommand('gradle')) {
      execFileSync('gradle', ['wrapper', '--gradle-version', '8.7'], {
        cwd: androidDir,
        stdio: 'inherit',
      });
    }
    const gradlew = path.join(androidDir, 'gradlew');
    if (fs.existsSync(gradlew)) {
      fs.chmodSync(gradlew, 0o755);
      execFileSync('./gradlew', ['assembleRelease'], { cwd: androidDir, stdio: 'inherit' });
      const releaseApkDir = path.join(androidDir, 'app/build/outputs/apk/release');
      if (fs.existsSync(releaseApkDir)) {
        const apkFile = fs.readdirSync(releaseApkDir).find((f) => f.toLowerCase().endsWith('.apk'));
        if (apkFile) {
          const srcApk = path.join(releaseApkDir, apkFile);
          const destApk = path.join(downloadsDir, gradleSpec.apkFileName);
          fs.copyFileSync(srcApk, destApk);
          builtApkPath = destApk;
        }
      }
    }
  } catch (err) {
    console.warn('Gradle assembleRelease skipped or failed locally:', err instanceof Error ? err.message : err);
  }
}

// Package K-AI APP + S.O.K source release artifact (mirroring custom assembleRelease packageKaiSourceRelease)
const sourceFiles = walkSourceFiles(
  ['sok-app', 'src', 'sok', 'android'],
  ['index.html', 'package.json', 'capacitor.config.json', 'vite.config.ts']
);
sourceFiles.push({
  path: 'sok-apk-artifact.json',
  content: JSON.stringify(
    {
      applicationId: gradleSpec.applicationId,
      versionName: gradleSpec.versionName,
      versionCode: gradleSpec.versionCode,
      apkFileName: gradleSpec.apkFileName,
      sourceBundleFileName: gradleSpec.sourceBundleFileName,
      generatedAt: new Date().toISOString(),
    },
    null,
    2
  ),
});
const sourceArtifactZip = createZipArchiveUint8(sourceFiles);
const sourceArtifactPath = path.join(downloadsDir, gradleSpec.sourceBundleFileName);
fs.writeFileSync(sourceArtifactPath, Buffer.from(sourceArtifactZip));

const projectFiles = getAndroidNativeProjectFiles('https://korvil-app.github.io/kai-app/');
const zipBytes = createZipArchiveUint8(projectFiles);
const zipPath = path.join(downloadsDir, 'kai-app-android.zip');
fs.writeFileSync(zipPath, Buffer.from(zipBytes));

const manifestInfo = {
  ...gradleSpec,
  generatedAt: new Date().toISOString(),
  localApkBuilt: Boolean(builtApkPath),
  localApkUrl: builtApkPath ? `/downloads/${gradleSpec.apkFileName}` : null,
  sourceArtifactUrl: `/downloads/${gradleSpec.sourceBundleFileName}`,
  sourceArtifactBytes: sourceArtifactZip.byteLength,
  apiApkDownloadUrl: '/api/sok/android/apk',
  apiSourceArtifactUrl: '/api/sok/android/source-artifact',
  zipDownloadUrl: '/api/sok/android/project.zip',
  staticZipUrl: '/downloads/kai-app-android.zip',
};

fs.writeFileSync(
  path.join(downloadsDir, 'apk-manifest.json'),
  JSON.stringify(manifestInfo, null, 2)
);

console.log(JSON.stringify(manifestInfo, null, 2));
