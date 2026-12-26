import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { DATA_PATH, ROOT_DIR, buildSampleData, loadConfig, resolveAvatarPath } from './fetch.mjs';
import { THEMES } from './theme.mjs';
import {
  renderAboutCard,
  renderCalendarCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderPortraitCard,
  renderProjectsCard,
  renderSocialsCard,
  renderStatsCard,
  renderStreakCard,
  renderTechStackCard,
} from './cards-renderers.mjs';

const __filename = fileURLToPath(import.meta.url);
export const CARDS_DIR = path.join(ROOT_DIR, 'profile', 'cards');

export const CARD_SPECS = [
  { name: 'portrait', width: 260, height: 260, render: renderPortraitCard },
  { name: 'header', width: 580, height: 260, render: renderHeaderCard },
  { name: 'about', width: 840, height: 282, render: renderAboutCard },
  { name: 'tech-stack', width: 840, height: 334, render: renderTechStackCard },
  { name: 'stats', width: 840, height: 252, render: renderStatsCard },
  { name: 'languages', width: 840, height: 258, render: renderLanguagesCard },
  { name: 'calendar', width: 840, height: 238, render: renderCalendarCard },
  { name: 'streak', width: 840, height: 194, render: renderStreakCard },
  { name: 'projects', width: 840, height: 456, render: renderProjectsCard },
  { name: 'socials', width: 840, height: 154, render: renderSocialsCard },
  { name: 'footer', width: 840, height: 134, render: renderFooterCard },
];

export async function extractPortraitGrid(config) {
  const size = Number(config?.profile?.avatar?.gridSize ?? 32);
  const avatarInfo = await resolveAvatarPath(config);

  if (!avatarInfo) {
    console.warn('[render] No avatar image found; using geometric fallback pixel grid.');
    const lums = new Float32Array(size * size);
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const dx = (c - (size - 1) / 2) / (size / 2);
        const dy = (r - (size - 1) / 2) / (size / 2);
        lums[r * size + c] = Math.max(0.08, Math.min(0.95, 0.85 - Math.hypot(dx, dy) * 0.65));
      }
    }
    return { size, lums, sourcePath: null };
  }

  const base = sharp(avatarInfo.absPath).rotate();
  const meta = await base.metadata();
  const imgW = meta.width ?? 1;
  const imgH = meta.height ?? 1;
  const crop = config?.profile?.avatar?.crop ?? { x: 0.12, y: 0.18, width: 0.76, height: 0.65 };

  // Make the extracted region square so the pixel portrait preserves facial proportions
  const rawW = Math.round(imgW * crop.width);
  const rawH = Math.round(imgH * crop.height);
  const side = Math.max(16, Math.min(imgW, imgH, Math.min(rawW, rawH)));
  const centerX = Math.round(imgW * (crop.x + crop.width / 2));
  const centerY = Math.round(imgH * (crop.y + crop.height / 2));
  const left = Math.max(0, Math.min(imgW - side, centerX - Math.round(side / 2)));
  const top = Math.max(0, Math.min(imgH - side, centerY - Math.round(side / 2)));

  const { data, info } = await sharp(avatarInfo.absPath)
    .rotate()
    .extract({ left, top, width: side, height: side })
    .resize(size, size, { fit: 'fill', kernel: 'lanczos3' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = info.width * info.height;
  const rawVals = new Float32Array(pixels);
  const sorted = [];
  for (let i = 0; i < pixels; i += 1) {
    const v = data[i * info.channels] / 255;
    rawVals[i] = v;
    sorted.push(v);
  }
  sorted.sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length * 0.03)] ?? 0;
  const hi = sorted[Math.floor(sorted.length * 0.97)] ?? 1;
  const span = Math.max(0.15, hi - lo);

  const lums = new Float32Array(pixels);
  for (let i = 0; i < pixels; i += 1) {
    const norm = (rawVals[i] - lo) / span;
    lums[i] = Math.max(0.02, Math.min(0.98, norm));
  }

  return { size, lums, sourcePath: avatarInfo.relPath };
}

async function loadData(config) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    console.warn('[render] profile/data/github.json not found; using clearly labeled sample data.');
    return buildSampleData(config.github?.username ?? 'vabhi4331', 'Local data file not yet generated');
  }
}

export async function renderAllCards() {
  const config = await loadConfig();
  const data = await loadData(config);
  const portraitGrid = await extractPortraitGrid(config);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const generated = [];
  for (const themeName of ['dark', 'light']) {
    const theme = THEMES[themeName];
    for (const spec of CARD_SPECS) {
      const fileName = `${spec.name}-${themeName}.svg`;
      const outPath = path.join(CARDS_DIR, fileName);

      // Preserve existing rendered pixel-art portrait SVGs when the source photo
      // is not stored in Git (e.g., in GitHub Actions).
      if (spec.name === 'portrait' && !portraitGrid.sourcePath) {
        try {
          const existing = await fs.stat(outPath);
          if (existing.isFile() && existing.size > 200) {
            console.log(
              `[render] Preserved existing ${fileName} (source photo not present in repo).`,
            );
            generated.push({
              fileName,
              outPath,
              bytes: existing.size,
              width: spec.width,
              height: spec.height,
              theme: themeName,
              preserved: true,
            });
            continue;
          }
        } catch {
          // Existing portrait not found; fall back to geometric grid below
        }
      }

      const svg = await spec.render({ config, data, portraitGrid, theme });
      await fs.writeFile(outPath, svg, 'utf8');
      generated.push({
        fileName,
        outPath,
        bytes: Buffer.byteLength(svg, 'utf8'),
        width: spec.width,
        height: spec.height,
        theme: themeName,
      });
    }
  }

  return {
    generated,
    isSample: Boolean(data.isSample),
    avatarSource: portraitGrid.sourcePath,
  };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  renderAllCards()
    .then(({ generated, isSample, avatarSource }) => {
      console.log(
        `[render] Generated ${generated.length} SVG cards in profile/cards/ (avatar: ${avatarSource ?? 'fallback'}, data: ${isSample ? 'SAMPLE' : 'LIVE'}).`,
      );
    })
    .catch((err) => {
      console.error(`[render] ERROR: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    });
}
