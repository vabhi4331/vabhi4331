import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export const THEMES = {
  dark: {
    name: 'dark',
    bgCanvas: '#06060b',
    bgCard: '#0a0913',
    bgCardAlt: '#0e0c1b',
    bgTile: '#121024',
    bgTileStrong: '#17142e',
    bgChip: '#1a1633',
    border: '#262142',
    borderStrong: '#3c3168',
    gridLine: '#19162d',
    textPrimary: '#f2f5ff',
    textSecondary: '#b4afd4',
    textMuted: '#837da8',
    purple: '#a855f7',
    purpleBright: '#c084fc',
    purpleSoft: '#2e164f',
    cyan: '#22d3ee',
    cyanBright: '#67e8f9',
    cyanSoft: '#0b2f3c',
    indigo: '#6366f1',
    emerald: '#34d399',
    emeraldSoft: '#0b2e24',
    amber: '#fbbf24',
    amberSoft: '#352608',
    shadowColor: '#000000',
    heatmap: ['#161329', '#3b1c71', '#7c3aed', '#0891b2', '#22d3ee'],
    langPalette: ['#a855f7', '#22d3ee', '#818cf8', '#06b6d4', '#c084fc', '#38bdf8', '#6d6891'],
    portraitEmpty: '#0e0c1b',
  },
  light: {
    name: 'light',
    bgCanvas: '#f4f3fa',
    bgCard: '#ffffff',
    bgCardAlt: '#f8f7fc',
    bgTile: '#f1effa',
    bgTileStrong: '#e9e6f6',
    bgChip: '#ebe7f7',
    border: '#d6d0ea',
    borderStrong: '#b5a8de',
    gridLine: '#eae6f5',
    textPrimary: '#0d0b18',
    textSecondary: '#3f395c',
    textMuted: '#5f597d',
    purple: '#7c3aed',
    purpleBright: '#6d28d9',
    purpleSoft: '#ede9fe',
    cyan: '#0891b2',
    cyanBright: '#0e7490',
    cyanSoft: '#cffafe',
    indigo: '#4f46e5',
    emerald: '#047857',
    emeraldSoft: '#d1fae5',
    amber: '#b45309',
    amberSoft: '#fef3c7',
    shadowColor: '#1e1642',
    heatmap: ['#eae6f6', '#ddd6fe', '#8b5cf6', '#06b6d4', '#0e7490'],
    langPalette: ['#7c3aed', '#0891b2', '#4f46e5', '#0e7490', '#9333ea', '#0284c7', '#6b6689'],
    portraitEmpty: '#ece9f6',
  },
};

// Minimal fallback vector paths (24x24 viewBox) for brand icons absent from simple-icons
const CUSTOM_ICON_PATHS = {
  linkedin:
    'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  fallback:
    'M12 2L2 7l10 5 10-5-10-5zm0 7L2 14l10 5 10-5-10-5z',
};

export function getIconPath(slug) {
  if (!slug) return CUSTOM_ICON_PATHS.fallback;
  const key = `si${slug.charAt(0).toUpperCase()}${slug.slice(1)}`;
  const icon = simpleIcons[key];
  if (icon?.path) return icon.path;
  return CUSTOM_ICON_PATHS[slug] ?? CUSTOM_ICON_PATHS.fallback;
}

export function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatNumber(num) {
  const n = Number(num ?? 0);
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-US');
}

export function formatBytes(bytes) {
  const b = Number(bytes ?? 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!y || !m || !d) return isoDate;
  return `${months[m - 1]} ${d}, ${y}`;
}

export function formatShortMonthDay(isoDate) {
  if (!isoDate) return '—';
  const [, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!m || !d) return isoDate;
  return `${months[m - 1]} ${d}`;
}

// Font loading and subsetting via subset-font (SIL OFL fonts from @fontsource/*)
const FONT_SPECS = {
  orbitron800: {
    family: 'Orbitron',
    weight: 800,
    file: path.join(ROOT_DIR, 'node_modules', '@fontsource', 'orbitron', 'files', 'orbitron-latin-800-normal.woff2'),
  },
  spaceGrotesk500: {
    family: 'Space Grotesk',
    weight: 500,
    file: path.join(ROOT_DIR, 'node_modules', '@fontsource', 'space-grotesk', 'files', 'space-grotesk-latin-500-normal.woff2'),
  },
  spaceGrotesk700: {
    family: 'Space Grotesk',
    weight: 700,
    file: path.join(ROOT_DIR, 'node_modules', '@fontsource', 'space-grotesk', 'files', 'space-grotesk-latin-700-normal.woff2'),
  },
  jetbrainsMono400: {
    family: 'JetBrains Mono',
    weight: 400,
    file: path.join(ROOT_DIR, 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-400-normal.woff2'),
  },
  jetbrainsMono600: {
    family: 'JetBrains Mono',
    weight: 600,
    file: path.join(ROOT_DIR, 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-600-normal.woff2'),
  },
};

const rawFontCache = new Map();
const subsetFontCache = new Map();

async function getRawFont(fontKey) {
  if (!rawFontCache.has(fontKey)) {
    const spec = FONT_SPECS[fontKey];
    rawFontCache.set(fontKey, await fs.readFile(spec.file));
  }
  return rawFontCache.get(fontKey);
}

export async function buildFontFacesCss(fontRequests) {
  const rules = [];
  for (const { key, text } of fontRequests) {
    const spec = FONT_SPECS[key];
    if (!spec) continue;
    // Always include a minimal safe ASCII baseline for consistent metrics & symbols
    const uniqueChars = [...new Set([...`${text} 0123456789.-:·`])].sort().join('');
    const cacheKey = `${key}::${uniqueChars}`;
    let base64 = subsetFontCache.get(cacheKey);
    if (!base64) {
      const raw = await getRawFont(key);
      const subsetted = await subsetFont(raw, uniqueChars, { targetFormat: 'woff2' });
      base64 = Buffer.from(subsetted).toString('base64');
      subsetFontCache.set(cacheKey, base64);
    }
    rules.push(
      `@font-face { font-family: '${spec.family}'; font-style: normal; font-weight: ${spec.weight}; src: url('data:font/woff2;base64,${base64}') format('woff2'); }`,
    );
  }
  return rules.join('\n    ');
}

export const FONT_DISPLAY = `'Orbitron', 'Space Grotesk', 'Segoe UI', system-ui, sans-serif`;
export const FONT_SANS = `'Space Grotesk', 'Segoe UI', system-ui, sans-serif`;
export const FONT_MONO = `'JetBrains Mono', ui-monospace, 'Cascadia Mono', Consolas, monospace`;

export function renderCornerBrackets(w, h, color, pad = 10, len = 12) {
  return `
  <g stroke="${color}" stroke-width="1.5" fill="none" stroke-linecap="square" opacity="0.72">
    <path d="M ${pad} ${pad + len} L ${pad} ${pad} L ${pad + len} ${pad}" />
    <path d="M ${w - pad - len} ${pad} L ${w - pad} ${pad} L ${w - pad} ${pad + len}" />
    <path d="M ${pad} ${h - pad - len} L ${pad} ${h - pad} L ${pad + len} ${h - pad}" />
    <path d="M ${w - pad - len} ${h - pad} L ${w - pad} ${h - pad} L ${w - pad} ${h - pad - len}" />
  </g>`;
}

export function renderGridBackground(w, h, t, idPrefix, opts = {}) {
  const step = opts.step ?? 24;
  return `
    <pattern id="${idPrefix}-grid" width="${step}" height="${step}" patternUnits="userSpaceOnUse">
      <path d="M ${step} 0 L 0 0 0 ${step}" fill="none" stroke="${t.gridLine}" stroke-width="1" />
    </pattern>
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="15" fill="url(#${idPrefix}-grid)" opacity="${opts.opacity ?? 0.65}" />`;
}

export function renderStatusBadge(x, y, label, tone, t) {
  const palettes = {
    purple: { bg: t.purpleSoft, border: t.purple, text: t.purpleBright },
    cyan: { bg: t.cyanSoft, border: t.cyan, text: t.cyanBright },
    emerald: { bg: t.emeraldSoft, border: t.emerald, text: t.emerald },
    amber: { bg: t.amberSoft, border: t.amber, text: t.amber },
    neutral: { bg: t.bgChip, border: t.borderStrong, text: t.textSecondary },
  };
  const p = palettes[tone] ?? palettes.neutral;
  const charW = 6.2;
  const badgeW = Math.max(58, Math.round(label.length * charW + 24));
  const dotCx = x + 10;
  return {
    width: badgeW,
    svg: `
    <g class="badge">
      <rect x="${x}" y="${y}" width="${badgeW}" height="20" rx="10" fill="${p.bg}" stroke="${p.border}" stroke-width="1" stroke-opacity="0.7" />
      <circle cx="${dotCx}" cy="${y + 10}" r="2.7" fill="${p.text}" class="pulse-dot" />
      <text x="${x + 17}" y="${y + 13.5}" font-family="${FONT_MONO}" font-size="9.5" font-weight="600" fill="${p.text}" letter-spacing="0.4">${escapeXml(label)}</text>
    </g>`,
  };
}

export function wrapSvgDocument({
  idPrefix,
  width,
  height,
  title,
  desc,
  theme,
  fontFacesCss = '',
  extraCss = '',
  defs = '',
  body = '',
}) {
  const t = theme;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-labelledby="${idPrefix}-title ${idPrefix}-desc">
  <title id="${idPrefix}-title">${escapeXml(title)}</title>
  <desc id="${idPrefix}-desc">${escapeXml(desc)}</desc>
  <defs>
    <linearGradient id="${idPrefix}-accent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${t.purple}" />
      <stop offset="52%" stop-color="${t.indigo}" />
      <stop offset="100%" stop-color="${t.cyan}" />
    </linearGradient>
    <linearGradient id="${idPrefix}-bg-glow" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${t.purple}" stop-opacity="${t.name === 'dark' ? '0.16' : '0.09'}" />
      <stop offset="45%" stop-color="${t.bgCard}" stop-opacity="0" />
      <stop offset="100%" stop-color="${t.cyan}" stop-opacity="${t.name === 'dark' ? '0.14' : '0.08'}" />
    </linearGradient>
    <clipPath id="${idPrefix}-card-clip">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="15" />
    </clipPath>
    ${defs}
  </defs>
  <style>
    ${fontFacesCss}
    .title-font { font-family: ${FONT_DISPLAY}; }
    .sans { font-family: ${FONT_SANS}; }
    .mono { font-family: ${FONT_MONO}; }

    @keyframes ${idPrefix}-fade-up {
      from { opacity: 0; transform: translateY(7px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes ${idPrefix}-pulse-soft {
      0%, 100% { opacity: 0.68; }
      50% { opacity: 1; }
    }
    @keyframes ${idPrefix}-bar-sweep {
      0% { transform: scaleX(0); opacity: 0.6; }
      100% { transform: scaleX(1); opacity: 1; }
    }
    @keyframes ${idPrefix}-shimmer {
      0% { transform: translateX(-120%); opacity: 0; }
      25% { opacity: 0.6; }
      75% { opacity: 0.6; }
      100% { transform: translateX(220%); opacity: 0; }
    }

    .reveal {
      animation: ${idPrefix}-fade-up 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .pulse-dot {
      animation: ${idPrefix}-pulse-soft 2.6s ease-in-out infinite;
    }
    .accent-sweep {
      transform-box: fill-box;
      transform-origin: left center;
      animation: ${idPrefix}-bar-sweep 0.9s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    ${extraCss}

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
      .reveal, .pop, .bar-fill, .cell, .accent-sweep {
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="16" fill="${t.bgCard}" stroke="${t.border}" stroke-width="1.5" />
  <g clip-path="url(#${idPrefix}-card-clip)">
    <rect x="1" y="1" width="${width - 2}" height="${height - 2}" fill="url(#${idPrefix}-bg-glow)" />
    ${body}
    <rect x="1" y="1" width="${width - 2}" height="3" fill="url(#${idPrefix}-accent)" class="accent-sweep" />
  </g>
</svg>
`;
}
