import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS_DIR } from './render.mjs';

const __filename = fileURLToPath(import.meta.url);
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT ?? 4173);

const CARD_ORDER = [
  { name: 'portrait', alt: 'Animated pixel portrait of Abhishek Verma in black, purple, and cyan' },
  { name: 'header', alt: 'ABHI animated profile header for Abhishek Verma' },
  { name: 'about', alt: 'Git log timeline introducing Abhishek Verma and his mission' },
  { name: 'tech-stack', alt: 'Tech stack matrix showing 16 languages, frameworks, AI, game dev, and cloud tools' },
  { name: 'stats', alt: 'GitHub statistics card for vabhi4331' },
  { name: 'languages', alt: 'Language distribution across public owned repositories' },
  { name: 'calendar', alt: '53-week GitHub contribution calendar matrix' },
  { name: 'streak', alt: 'GitHub contribution streak summary' },
  { name: 'projects', alt: 'Featured projects grid including Rentora and Ramayan Roblox Game' },
  { name: 'socials', alt: 'Verified social links for Abhishek Verma' },
  { name: 'footer', alt: 'Animated terminal footer for Abhishek Verma' },
];

function buildPreviewHtml() {
  const renderStack = (theme) => {
    const isDark = theme === 'dark';
    const badgeColor = isDark ? '#22d3ee' : '#0891b2';
    return `
      <section class="pane pane-${theme}" data-theme-pane="${theme}" aria-label="${theme} theme preview">
        <div class="pane-label">
          <span class="dot" style="background:${badgeColor}"></span>
          GitHub ${isDark ? 'Dark' : 'Light'} Mode Simulation
          <span class="hex">${isDark ? '#0d1117' : '#ffffff'}</span>
        </div>
        <div class="readme-frame">
          <div class="hero-row">
            <img class="card-img portrait" src="/cards/portrait-${theme}.svg" alt="${CARD_ORDER[0].alt}" />
            <img class="card-img header" src="/cards/header-${theme}.svg" alt="${CARD_ORDER[1].alt}" />
          </div>
          ${CARD_ORDER.slice(2)
            .map(
              (c) =>
                `<img class="card-img full" src="/cards/${c.name}-${theme}.svg" alt="${c.alt}" />`,
            )
            .join('\n          ')}
          <div class="verified-links">
            <a href="https://github.com/vabhi4331" target="_blank" rel="noopener noreferrer">GitHub · @vabhi4331 ↗</a>
            <a href="https://www.linkedin.com/in/abhishek-verma-0b6890331/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
            <a href="https://www.instagram.com/abhi__verma_09_/" target="_blank" rel="noopener noreferrer">Instagram · @abhi__verma_09_ ↗</a>
            <a href="https://www.roblox.com/share?code=ff11a2197e2cb94698c3abb301130178&type=Profile&source=ProfileShare&stamp=1798308864455" target="_blank" rel="noopener noreferrer">Roblox Profile ↗</a>
            <a href="mailto:vabhi4331@gmail.com">Email · vabhi4331@gmail.com</a>
            <a href="https://rentora-eta.vercel.app/" target="_blank" rel="noopener noreferrer">Rentora Live App ↗</a>
          </div>
        </div>
      </section>`;
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ABHI — GitHub Profile README Preview</title>
  <style>
    :root {
      color-scheme: dark light;
      --ui-bg: #080811;
      --ui-surface: #111022;
      --ui-border: #2a2448;
      --ui-text: #f2f5ff;
      --ui-muted: #9e99bf;
      --ui-purple: #a855f7;
      --ui-cyan: #22d3ee;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
      background: radial-gradient(circle at 15% 0%, rgba(168,85,247,0.16), transparent 45%),
                  radial-gradient(circle at 85% 0%, rgba(34,211,238,0.14), transparent 45%),
                  var(--ui-bg);
      color: var(--ui-text);
      min-height: 100vh;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 24px;
      background: rgba(11, 10, 20, 0.9);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--ui-border);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .brand-tag {
      font-family: ui-monospace, monospace;
      font-size: 11px;
      padding: 3px 8px;
      border-radius: 999px;
      background: rgba(168,85,247,0.18);
      border: 1px solid rgba(168,85,247,0.5);
      color: #d8b4fe;
    }
    .controls {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    button {
      cursor: pointer;
      border: 1px solid var(--ui-border);
      background: var(--ui-surface);
      color: var(--ui-text);
      padding: 7px 14px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      transition: border-color 0.15s ease, background 0.15s ease;
    }
    button:hover { border-color: var(--ui-cyan); }
    button.active {
      background: linear-gradient(90deg, rgba(168,85,247,0.32), rgba(34,211,238,0.28));
      border-color: var(--ui-cyan);
    }
    main {
      max-width: 1840px;
      margin: 0 auto;
      padding: 24px;
      display: grid;
      gap: 24px;
      grid-template-columns: 1fr;
    }
    main.mode-split {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    @media (max-width: 1220px) {
      main.mode-split { grid-template-columns: 1fr; }
    }
    .pane {
      border-radius: 16px;
      border: 1px solid var(--ui-border);
      overflow: hidden;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35);
    }
    .pane-dark { background: #0d1117; color: #e6edf3; }
    .pane-light { background: #ffffff; color: #1f2328; }
    .pane-label {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 18px;
      font-family: ui-monospace, monospace;
      font-size: 12px;
      font-weight: 600;
      border-bottom: 1px solid rgba(130, 130, 160, 0.25);
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
    .hex { margin-left: auto; opacity: 0.68; }
    .readme-frame {
      max-width: 888px;
      margin: 0 auto;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .hero-row {
      display: grid;
      grid-template-columns: 260fr 580fr;
      gap: 12px;
      align-items: stretch;
    }
    .card-img {
      display: block;
      width: 100%;
      height: auto;
      border-radius: 16px;
    }
    .verified-links {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      justify-content: center;
      padding-top: 8px;
      font-size: 13px;
      font-weight: 600;
    }
    .pane-dark .verified-links a {
      color: #67e8f9;
      text-decoration: none;
      padding: 7px 14px;
      border-radius: 8px;
      border: 1px solid #263149;
      background: #121726;
    }
    .pane-light .verified-links a {
      color: #0e7490;
      text-decoration: none;
      padding: 7px 14px;
      border-radius: 8px;
      border: 1px solid #d0d7de;
      background: #f6f8fa;
    }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <span>ABHI · GitHub Profile Preview</span>
      <span class="brand-tag">LOCAL DARK / LIGHT</span>
    </div>
    <div class="controls" role="group" aria-label="Preview controls">
      <button type="button" data-mode="split" class="active">Side-by-Side</button>
      <button type="button" data-mode="dark">Dark Mode</button>
      <button type="button" data-mode="light">Light Mode</button>
      <button type="button" id="replay-btn">Replay Animations</button>
    </div>
  </header>
  <main id="stage" class="mode-split">
    ${renderStack('dark')}
    ${renderStack('light')}
  </main>
  <script>
    const stage = document.getElementById('stage');
    const darkPane = document.querySelector('[data-theme-pane="dark"]');
    const lightPane = document.querySelector('[data-theme-pane="light"]');
    const modeButtons = document.querySelectorAll('[data-mode]');

    function setMode(mode) {
      modeButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.mode === mode));
      stage.classList.toggle('mode-split', mode === 'split');
      darkPane.classList.toggle('hidden', mode === 'light');
      lightPane.classList.toggle('hidden', mode === 'dark');
    }

    modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => setMode(btn.dataset.mode));
    });

    document.getElementById('replay-btn').addEventListener('click', () => {
      const ts = Date.now();
      document.querySelectorAll('img.card-img').forEach((img) => {
        const clean = img.src.split('?')[0];
        img.src = clean + '?v=' + ts;
      });
    });
  </script>
</body>
</html>`;
}

function startServer() {
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');

    const reqUrl = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
    if (reqUrl.pathname === '/' || reqUrl.pathname === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(buildPreviewHtml());
      return;
    }

    if (reqUrl.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (reqUrl.pathname.startsWith('/cards/')) {
      const rawName = reqUrl.pathname.slice('/cards/'.length);
      const safeName = path.basename(rawName);
      if (safeName !== rawName || !/^[a-z0-9-]+\.svg$/i.test(safeName)) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Invalid card name');
        return;
      }
      const target = path.join(CARDS_DIR, safeName);
      try {
        const svg = await fs.readFile(target);
        res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
        res.end(svg);
      } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Card not found');
      }
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  });

  server.listen(PORT, HOST, () => {
    console.log(`[preview] Serving dark/light profile preview at http://${HOST}:${PORT}/`);
  });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  startServer();
}
