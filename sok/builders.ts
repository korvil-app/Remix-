import type { SokCreationType, SokMode } from './types.ts';

export interface ExtractedCodeArtifact {
  type: SokCreationType;
  title: string;
  code: string;
  language: string;
}

const HTML_RENDERABLE_MODES: SokMode[] = [
  'site',
  'app',
  'video',
  'game3d',
  'music',
  'slides',
  'sheet',
  'doc',
];

export function extractArtifactFromResponse(
  text: string,
  mode: SokMode,
  prompt: string
): ExtractedCodeArtifact | undefined {
  const htmlMatch = text.match(/```html\s*([\s\S]*?)```/i);
  const genericMatch = text.match(/```([a-zA-Z0-9_+-]*)\s*([\s\S]*?)```/);

  if (HTML_RENDERABLE_MODES.includes(mode)) {
    const rawHtml = htmlMatch?.[1]?.trim() || genericMatch?.[2]?.trim();
    if (
      rawHtml &&
      (rawHtml.includes('<html') ||
        rawHtml.includes('<div') ||
        rawHtml.includes('<canvas') ||
        rawHtml.includes('<script') ||
        rawHtml.includes('<table') ||
        rawHtml.includes('<section'))
    ) {
      let normalizedHtml = rawHtml.includes('<html')
        ? rawHtml
        : wrapBodyIntoHtmlDocument(rawHtml, prompt);
      if (mode === 'video') {
        normalizedHtml = ensureVideoExportControls(normalizedHtml);
      } else if (mode === 'doc' || mode === 'slides' || mode === 'sheet') {
        normalizedHtml = ensurePrintControls(normalizedHtml);
      }
      return {
        type: mode as SokCreationType,
        title: summarizeTitle(prompt, labelForMode(mode)),
        code: normalizedHtml,
        language: 'html',
      };
    }

    // Specialized built-in studios when model returns prose or short code
    if (mode === 'video') {
      return {
        type: 'video',
        title: summarizeTitle(prompt, 'Animação'),
        code: buildInteractiveVideoStudioHtml(prompt),
        language: 'html',
      };
    }
    if (mode === 'game3d') {
      return {
        type: 'game3d',
        title: summarizeTitle(prompt, 'Cena 3D'),
        code: buildThreeJsStudioHtml(prompt),
        language: 'html',
      };
    }
    if (mode === 'music') {
      return {
        type: 'music',
        title: summarizeTitle(prompt, 'Música'),
        code: buildWebAudioMusicStudioHtml(prompt),
        language: 'html',
      };
    }
    if (mode === 'slides') {
      return {
        type: 'slides',
        title: summarizeTitle(prompt, 'Apresentação'),
        code: buildSlidesHtmlFromText(prompt, text),
        language: 'html',
      };
    }
    if (mode === 'sheet') {
      return {
        type: 'sheet',
        title: summarizeTitle(prompt, 'Planilha'),
        code: buildSpreadsheetHtml(prompt),
        language: 'html',
      };
    }
    if (mode === 'doc') {
      return {
        type: 'doc',
        title: summarizeTitle(prompt, 'Documento'),
        code: buildPrintableDocHtml(prompt, text),
        language: 'html',
      };
    }
  }

  if (genericMatch && genericMatch[2]?.trim()) {
    const lang = (genericMatch[1] || 'txt').toLowerCase();
    const code = genericMatch[2].trim();
    const isRenderableHtml =
      lang === 'html' &&
      (code.includes('<body') || code.includes('<div') || code.includes('<main') || code.includes('<canvas'));
    const resolvedType: SokCreationType =
      mode === 'site' || mode === 'app' || mode === 'game3d'
        ? mode
        : isRenderableHtml
        ? 'site'
        : 'code';
    return {
      type: resolvedType,
      title: summarizeTitle(prompt, isRenderableHtml ? 'Página HTML' : `Código ${lang.toUpperCase()}`),
      code,
      language: lang,
    };
  }

  return undefined;
}

function labelForMode(mode: SokMode): string {
  switch (mode) {
    case 'site':
      return 'Site';
    case 'app':
      return 'Aplicativo';
    case 'game3d':
      return 'Projeto 3D';
    case 'music':
      return 'Música';
    case 'slides':
      return 'Slides';
    case 'sheet':
      return 'Planilha';
    case 'doc':
      return 'Documento';
    case 'video':
      return 'Animação';
    default:
      return 'Projeto';
  }
}

export function summarizeTitle(prompt: string, fallbackPrefix: string): string {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  if (!clean) return `${fallbackPrefix} S.O.K`;
  return clean.length > 48 ? `${clean.slice(0, 45)}...` : clean;
}

function wrapBodyIntoHtmlDocument(fragment: string, title: string): string {
  const safeTitle = title.replace(/[<>&"]/g, '');
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-slate-950 text-slate-100">
${fragment}
</body>
</html>`;
}

function ensurePrintControls(html: string): string {
  if (html.includes('window.print()') || html.includes('sok-print-btn')) return html;
  const printInject = `
<style>@media print { #sok-print-bar { display: none !important; } }</style>
<div id="sok-print-bar" style="position:fixed;bottom:14px;right:14px;z-index:9999;font-family:system-ui,sans-serif;">
  <button id="sok-print-btn" onclick="window.print()" style="background:#2563EB;color:#fff;border:0;border-radius:10px;padding:9px 14px;font-size:12px;font-weight:600;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.25);">Imprimir / PDF</button>
</div>`;
  return html.includes('</body>') ? html.replace('</body>', `${printInject}\n</body>`) : `${html}\n${printInject}`;
}

function ensureVideoExportControls(html: string): string {
  if (html.includes('MediaRecorder') || html.includes('sok-video-export')) {
    return html;
  }
  const recorderScript = `
<script id="sok-video-export">
(function(){
  window.addEventListener('DOMContentLoaded', function() {
    var canvas = document.querySelector('canvas');
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') return;
    var bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:9999;display:flex;gap:8px;font-family:system-ui,sans-serif;';
    var btn = document.createElement('button');
    btn.textContent = 'Gravar WebM (6s)';
    btn.style.cssText = 'background:#2563EB;color:#fff;border:none;border-radius:10px;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.3);';
    btn.onclick = function() {
      btn.disabled = true;
      btn.textContent = 'Gravando...';
      var stream = canvas.captureStream(30);
      var recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      var chunks = [];
      recorder.ondataavailable = function(e) { if (e.data.size > 0) chunks.push(e.data); };
      recorder.onstop = function() {
        var blob = new Blob(chunks, { type: 'video/webm' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'sok-animacao.webm';
        a.click();
        btn.disabled = false;
        btn.textContent = 'Gravar WebM (6s)';
      };
      recorder.start();
      setTimeout(function() { recorder.stop(); }, 6000);
    };
    bar.appendChild(btn);
    document.body.appendChild(bar);
  });
})();
</script>`;
  return html.includes('</body>') ? html.replace('</body>', `${recorderScript}\n</body>`) : `${html}\n${recorderScript}`;
}

export function buildInteractiveVideoStudioHtml(prompt: string): string {
  const safePrompt = prompt.replace(/[<>&"`]/g, '').slice(0, 120) || 'Animação S.O.K';
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safePrompt}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #090d16; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; padding: 16px; }
    .stage { width: 100%; max-width: 820px; background: #111827; border: 1px solid #1f2937; border-radius: 16px; overflow: hidden; }
    canvas { display: block; width: 100%; aspect-ratio: 16/9; background: #050811; }
    .controls { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-top: 1px solid #1f2937; gap: 12px; }
    button { background: #2563eb; color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; font-weight: 600; font-size: 13px; cursor: pointer; }
    button.secondary { background: #1f2937; color: #e2e8f0; }
    .caption { font-size: 13px; color: #94a3b8; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  </style>
</head>
<body>
  <div class="stage">
    <canvas id="scene" width="1280" height="720"></canvas>
    <div class="controls">
      <span class="caption">${safePrompt}</span>
      <div style="display:flex;gap:8px;flex-shrink:0;">
        <button id="toggleBtn" class="secondary">Pausar</button>
        <button id="recBtn">Exportar Vídeo WebM</button>
      </div>
    </div>
  </div>
  <script>
    const canvas = document.getElementById('scene');
    const ctx = canvas.getContext('2d');
    let playing = true;
    let t = 0;
    const particles = Array.from({ length: 48 }, (_, i) => ({
      x: (i * 97) % 1280,
      y: (i * 53) % 720,
      r: 2 + (i % 5),
      vx: 0.6 + (i % 4) * 0.35,
      vy: ((i % 3) - 1) * 0.4
    }));

    function draw() {
      if (playing) t += 0.016;
      const grad = ctx.createLinearGradient(0, 0, 1280, 720);
      grad.addColorStop(0, '#070b14');
      grad.addColorStop(0.5, '#0f1b35');
      grad.addColorStop(1, '#090d16');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);

      ctx.save();
      ctx.translate(640, 360);
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.strokeStyle = k === 0 ? 'rgba(37,99,235,0.45)' : 'rgba(148,163,184,0.18)';
        ctx.lineWidth = 2;
        ctx.ellipse(0, 0, 220 + k * 65, 110 + k * 35, t * (0.25 + k * 0.1), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      particles.forEach((p) => {
        if (playing) {
          p.x = (p.x + p.vx) % 1280;
          p.y = (p.y + p.vy + 720) % 720;
        }
        ctx.beginPath();
        ctx.fillStyle = 'rgba(96, 165, 250, 0.55)';
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });

      const pulse = Math.sin(t * 2) * 8;
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 42px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('${safePrompt}', 640, 355 + pulse * 0.35);
      ctx.fillStyle = '#93c5fd';
      ctx.font = '500 20px system-ui, sans-serif';
      ctx.fillText('Produzido no S.O.K · Sistema Operacional Korvil', 640, 405 + pulse * 0.2);

      requestAnimationFrame(draw);
    }
    draw();

    document.getElementById('toggleBtn').onclick = function() {
      playing = !playing;
      this.textContent = playing ? 'Pausar' : 'Reproduzir';
    };

    document.getElementById('recBtn').onclick = function() {
      const btn = this;
      if (!canvas.captureStream || typeof MediaRecorder === 'undefined') return;
      btn.disabled = true;
      btn.textContent = 'Gravando 5s...';
      const stream = canvas.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'sok-video.webm';
        a.click();
        btn.disabled = false;
        btn.textContent = 'Exportar Vídeo WebM';
      };
      rec.start();
      setTimeout(() => rec.stop(), 5000);
    };
  </script>
</body>
</html>`;
}

export function buildThreeJsStudioHtml(prompt: string): string {
  const safeTitle = prompt.replace(/[<>&"`]/g, '').slice(0, 90) || 'Cena 3D S.O.K';
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #090d16; font-family: system-ui, sans-serif; color: #f8fafc; }
    #mount { width: 100%; height: 100%; }
    .hud-top { position: fixed; top: 14px; left: 14px; background: rgba(15,23,42,0.88); border: 1px solid rgba(148,163,184,0.2); padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 600; }
    .dock { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; background: rgba(15,23,42,0.92); border: 1px solid rgba(148,163,184,0.2); padding: 8px 12px; border-radius: 12px; }
    button { background: #1e293b; color: #f8fafc; border: 0; padding: 7px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; }
    button.active { background: #2563eb; }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://esm.sh/three@0.170.0",
        "three/addons/": "https://esm.sh/three@0.170.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <div id="mount"></div>
  <div class="hud-top">${safeTitle} · Arraste ou use WASD</div>
  <div class="dock">
    <button id="btnOrbit" class="active">Girar</button>
    <button id="btnColor">Mudar Acabamento</button>
    <button id="btnReset">Centralizar</button>
  </div>
  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

    const mount = document.getElementById('mount');
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !isSoftwareGl;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090d16');
    scene.fog = new THREE.FogExp2('#090d16', 0.035);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(48, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.position.set(4.8, 3.2, 5.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.set(0, 1, 0);

    const keyLight = new THREE.DirectionalLight('#fff4e6', 2.4);
    keyLight.position.set(6, 9, 5);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);
    scene.add(new THREE.HemisphereLight('#93c5fd', '#0f172a', 1.1));

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 7, 0.2, 48),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.75, metalness: 0.2 })
    );
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    scene.add(floor);
    scene.add(new THREE.GridHelper(12, 24, '#2563eb', '#1e293b'));

    // Composite 6-part Hero Model Group
    const hero = new THREE.Group();
    const hullMat = new THREE.MeshPhysicalMaterial({ color: '#2563eb', metalness: 0.75, roughness: 0.22, clearcoat: 0.8 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.18 });
    const coreMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.8, roughness: 0.3 });

    const basePedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.35, 32), trimMat);
    basePedestal.position.y = 0.175;
    hero.add(basePedestal);

    const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), hullMat);
    torso.position.y = 1.45;
    torso.castShadow = true;
    hero.add(torso);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 16, 64), trimMat);
    ring1.position.y = 1.45;
    ring1.rotation.x = Math.PI / 3;
    hero.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.05, 16, 64), coreMat);
    ring2.position.y = 1.45;
    ring2.rotation.y = Math.PI / 4;
    hero.add(ring2);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), trimMat);
    head.position.y = 2.65;
    hero.add(head);

    scene.add(hero);

    let spinning = true;
    const keys = {};
    window.addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; });
    window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

    document.getElementById('btnOrbit').onclick = (e) => {
      spinning = !spinning;
      e.target.classList.toggle('active', spinning);
    };
    const palette = ['#2563eb', '#059669', '#d97706', '#e11d48'];
    let colorIdx = 0;
    document.getElementById('btnColor').onclick = () => {
      colorIdx = (colorIdx + 1) % palette.length;
      hullMat.color.set(palette[colorIdx]);
    };
    document.getElementById('btnReset').onclick = () => {
      hero.position.set(0, 0, 0);
      camera.position.set(4.8, 3.2, 5.4);
      controls.target.set(0, 1, 0);
    };

    const clock = new THREE.Clock();
    function tick() {
      const dt = Math.min(clock.getDelta(), 0.05);
      if (spinning) {
        torso.rotation.y += dt * 0.8;
        ring1.rotation.z += dt * 0.6;
        ring2.rotation.x -= dt * 0.7;
      }
      const speed = 3.2 * dt;
      if (keys['w'] || keys['arrowup']) hero.position.z -= speed;
      if (keys['s'] || keys['arrowdown']) hero.position.z += speed;
      if (keys['a'] || keys['arrowleft']) hero.position.x -= speed;
      if (keys['d'] || keys['arrowright']) hero.position.x += speed;
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) setTimeout(() => requestAnimationFrame(tick), 80);
      else requestAnimationFrame(tick);
    }
    tick();

    window.addEventListener('resize', () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    });
  </script>
</body>
</html>`;
}

export function buildWebAudioMusicStudioHtml(prompt: string): string {
  const safeTitle = prompt.replace(/[<>&"`]/g, '').slice(0, 90) || 'Estúdio Musical S.O.K';
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #090d16; color: #f8fafc; font-family: system-ui, sans-serif; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
    .card { width: 100%; max-width: 640px; background: #111827; border: 1px solid #1f2937; border-radius: 16px; padding: 20px; space-y: 16px; }
    h1 { font-size: 18px; margin-bottom: 6px; }
    p { font-size: 13px; color: #94a3b8; margin-bottom: 16px; }
    canvas { width: 100%; height: 120px; background: #050811; border-radius: 12px; display: block; margin-bottom: 16px; }
    .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    button { background: #2563eb; color: #fff; border: 0; border-radius: 10px; padding: 10px 16px; font-size: 13px; font-weight: 600; cursor: pointer; }
    button.sec { background: #1e293b; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${safeTitle}</h1>
    <p>Sintetizador e sequenciador Web Audio gerado no S.O.K</p>
    <canvas id="viz" width="600" height="120"></canvas>
    <div class="row">
      <button id="playBtn">Tocar Música</button>
      <button id="stopBtn" class="sec">Parar</button>
      <button id="wavBtn" class="sec">Baixar WAV</button>
    </div>
  </div>
  <script>
    const notes = [261.63, 329.63, 392.00, 523.25, 392.00, 329.63, 293.66, 392.00];
    let ctx = null, timer = null, step = 0;
    const canvas = document.getElementById('viz');
    const cctx = canvas.getContext('2d');

    function drawBars(active) {
      cctx.fillStyle = '#050811';
      cctx.fillRect(0, 0, 600, 120);
      for (let i = 0; i < 24; i++) {
        const h = active ? 20 + Math.abs(Math.sin(step * 0.4 + i)) * 85 : 14;
        cctx.fillStyle = i % 2 === 0 ? '#2563eb' : '#60a5fa';
        cctx.fillRect(14 + i * 24, 110 - h, 14, h);
      }
    }
    drawBars(false);

    function playNote(freq) {
      if (!ctx) ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    }

    document.getElementById('playBtn').onclick = () => {
      if (timer) return;
      if (!ctx) ctx = new AudioContext();
      timer = setInterval(() => {
        playNote(notes[step % notes.length]);
        step++;
        drawBars(true);
      }, 280);
    };

    document.getElementById('stopBtn').onclick = () => {
      clearInterval(timer);
      timer = null;
      drawBars(false);
    };

    document.getElementById('wavBtn').onclick = () => {
      const sampleRate = 22050, duration = 4, len = sampleRate * duration;
      const buf = new ArrayBuffer(44 + len * 2);
      const v = new DataView(buf);
      const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
      v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 2, true);
      for (let i = 0; i < len; i++) {
        const t = i / sampleRate;
        const note = notes[Math.floor(t * 3) % notes.length];
        const env = Math.exp(-((t * 3) % 1) * 3);
        const s = Math.sin(2 * Math.PI * note * t) * 0.4 * env;
        v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true);
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
      a.download = 'sok-musica.wav';
      a.click();
    };
  </script>
</body>
</html>`;
}

function buildSlidesHtmlFromText(prompt: string, bodyText: string): string {
  const safeTitle = prompt.replace(/[<>&"]/g, '').slice(0, 90) || 'Apresentação S.O.K';
  const sections = bodyText
    .split(/\n#{1,3}\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
  const slides =
    sections.length > 1
      ? sections
      : [safeTitle, bodyText.slice(0, 420), 'Conclusão e Próximos Passos'];

  return ensurePrintControls(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #0b1120; color: #f8fafc; font-family: system-ui, sans-serif; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px; }
    .deck { width: 100%; max-width: 820px; aspect-ratio: 16/9; background: #111827; border: 1px solid #1f2937; border-radius: 18px; padding: 40px; display: flex; flex-direction: column; justify-content: space-between; }
    .slide { display: none; height: 100%; flex-direction: column; justify-content: center; gap: 16px; }
    .slide.active { display: flex; }
    h2 { font-size: 26px; color: #60a5fa; }
    p { font-size: 16px; line-height: 1.6; color: #e2e8f0; white-space: pre-wrap; }
    .nav { display: flex; align-items: center; justify-content: space-between; width: 100%; max-width: 820px; margin-top: 14px; }
    button { background: #2563eb; color: #fff; border: 0; padding: 9px 16px; border-radius: 10px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <div class="deck">
    ${slides
      .map(
        (s, idx) =>
          `<div class="slide ${idx === 0 ? 'active' : ''}"><h2>Slide ${idx + 1} · ${safeTitle}</h2><p>${s.replace(/[<>&]/g, '')}</p></div>`
      )
      .join('')}
  </div>
  <div class="nav">
    <button onclick="go(-1)">Anterior</button>
    <span id="counter">1 / ${slides.length}</span>
    <button onclick="go(1)">Próximo</button>
  </div>
  <script>
    let idx = 0;
    const slides = document.querySelectorAll('.slide');
    window.go = function(d) {
      slides[idx].classList.remove('active');
      idx = (idx + d + slides.length) % slides.length;
      slides[idx].classList.add('active');
      document.getElementById('counter').textContent = (idx + 1) + ' / ' + slides.length;
    };
  </script>
</body>
</html>`);
}

function buildSpreadsheetHtml(prompt: string): string {
  const safeTitle = prompt.replace(/[<>&"]/g, '').slice(0, 90) || 'Planilha S.O.K';
  return ensurePrintControls(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; padding: 20px; }
    .top { display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #cbd5e1; }
    th, td { border: 1px solid #cbd5e1; padding: 10px; font-size: 14px; text-align: left; }
    th { background: #e2e8f0; }
    td[contenteditable] { outline: none; }
    td[contenteditable]:focus { background: #eff6ff; }
    button { background: #2563eb; color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <div class="top">
    <h2>${safeTitle}</h2>
    <div style="display:flex;gap:8px;">
      <button onclick="addRow()">+ Linha</button>
      <button onclick="exportCsv()">Baixar CSV</button>
    </div>
  </div>
  <table id="sheet">
    <thead><tr><th>Item</th><th>Categoria</th><th>Quantidade</th><th>Valor (R$)</th></tr></thead>
    <tbody>
      <tr><td contenteditable>Produto A</td><td contenteditable>Geral</td><td contenteditable oninput="calc()">2</td><td contenteditable oninput="calc()">150</td></tr>
      <tr><td contenteditable>Serviço B</td><td contenteditable>Operação</td><td contenteditable oninput="calc()">1</td><td contenteditable oninput="calc()">320</td></tr>
    </tbody>
    <tfoot><tr><th colspan="3">Total Geral</th><th id="total">R$ 620.00</th></tr></tfoot>
  </table>
  <script>
    function calc() {
      let sum = 0;
      document.querySelectorAll('#sheet tbody tr').forEach(tr => {
        const q = parseFloat(tr.cells[2].textContent.replace(',', '.')) || 0;
        const v = parseFloat(tr.cells[3].textContent.replace(',', '.')) || 0;
        sum += q * v;
      });
      document.getElementById('total').textContent = 'R$ ' + sum.toFixed(2);
    }
    function addRow() {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td contenteditable>Novo item</td><td contenteditable>Geral</td><td contenteditable oninput="calc()">1</td><td contenteditable oninput="calc()">0</td>';
      document.querySelector('#sheet tbody').appendChild(tr);
      calc();
    }
    function exportCsv() {
      const rows = Array.from(document.querySelectorAll('#sheet tr')).map(tr =>
        Array.from(tr.children).map(td => '"' + td.textContent.replace(/"/g, '""') + '"').join(',')
      );
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([rows.join('\\n')], { type: 'text/csv;charset=utf-8;' }));
      a.download = 'sok-planilha.csv';
      a.click();
    }
    calc();
  </script>
</body>
</html>`);
}

function buildPrintableDocHtml(prompt: string, bodyText: string): string {
  const safeTitle = prompt.replace(/[<>&"]/g, '').slice(0, 90) || 'Documento S.O.K';
  const safeBody = bodyText.replace(/[<>&]/g, '').replace(/\n/g, '<br/>');
  return ensurePrintControls(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body { background: #e2e8f0; font-family: Georgia, serif; color: #0f172a; padding: 24px; }
    .page { max-width: 794px; margin: 0 auto; background: #fff; padding: 48px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); line-height: 1.7; }
    h1 { font-family: system-ui, sans-serif; font-size: 24px; margin-bottom: 8px; }
    .meta { font-family: system-ui, sans-serif; font-size: 12px; color: #64748b; border-bottom: 1px solid #cbd5e1; padding-bottom: 12px; margin-bottom: 24px; }
  </style>
</head>
<body>
  <article class="page">
    <h1>${safeTitle}</h1>
    <div class="meta">Gerado pelo S.O.K · Sistema Operacional Korvil</div>
    <div>${safeBody}</div>
  </article>
</body>
</html>`);
}
