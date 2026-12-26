import {
  FONT_DISPLAY,
  FONT_MONO,
  FONT_SANS,
  buildFontFacesCss,
  escapeXml,
  formatBytes,
  formatNumber,
  formatShortDate,
  formatShortMonthDay,
  getIconPath,
  renderCornerBrackets,
  renderGridBackground,
  renderStatusBadge,
  wrapSvgDocument,
} from './theme.mjs';

function hexLerp(c1, c2, t) {
  const clamped = Math.max(0, Math.min(1, t));
  const r1 = parseInt(c1.slice(1, 3), 16);
  const g1 = parseInt(c1.slice(3, 5), 16);
  const b1 = parseInt(c1.slice(5, 7), 16);
  const r2 = parseInt(c2.slice(1, 3), 16);
  const g2 = parseInt(c2.slice(3, 5), 16);
  const b2 = parseInt(c2.slice(5, 7), 16);
  const r = Math.round(r1 + (r2 - r1) * clamped);
  const g = Math.round(g1 + (g2 - g1) * clamped);
  const b = Math.round(b1 + (b2 - b1) * clamped);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function mapPortraitColor(lum, rowRatio, colRatio, theme) {
  // Subtle futuristic black -> purple -> cyan ramp that preserves facial contrast
  // Plus a gentle cyan echo across the artistic blurred-eye streak band (rowRatio ~0.27..0.44)
  const eyeBand = Math.exp(-Math.pow((rowRatio - 0.36) / 0.085, 2));
  const boost = Math.pow(lum, theme.name === 'dark' ? 0.92 : 1.05);

  if (theme.name === 'dark') {
    const stops = [
      { at: 0.0, col: '#07060d' },
      { at: 0.2, col: '#18102d' },
      { at: 0.42, col: '#4a2186' },
      { at: 0.65, col: '#7b4dc8' },
      { at: 0.84, col: '#2fb8d6' },
      { at: 1.0, col: '#c7f7ff' },
    ];
    let base = stops[stops.length - 1].col;
    for (let i = 0; i < stops.length - 1; i += 1) {
      if (boost >= stops[i].at && boost <= stops[i + 1].at) {
        const localT = (boost - stops[i].at) / (stops[i + 1].at - stops[i].at);
        base = hexLerp(stops[i].col, stops[i + 1].col, localT);
        break;
      }
    }
    if (eyeBand > 0.25 && colRatio < 0.72) {
      return hexLerp(base, '#22d3ee', eyeBand * 0.22 * (1 - Math.abs(colRatio - 0.35)));
    }
    return base;
  }

  // Light theme: crisp ink/indigo portrait with rich violet shadows & soft ice-cyan highlights
  const lightStops = [
    { at: 0.0, col: '#0d091f' },
    { at: 0.24, col: '#2d1659' },
    { at: 0.48, col: '#6237b5' },
    { at: 0.7, col: '#5a93c2' },
    { at: 0.88, col: '#a8e1ef' },
    { at: 1.0, col: '#e8f5fa' },
  ];
  let base = lightStops[lightStops.length - 1].col;
  for (let i = 0; i < lightStops.length - 1; i += 1) {
    if (boost >= lightStops[i].at && boost <= lightStops[i + 1].at) {
      const localT = (boost - lightStops[i].at) / (lightStops[i + 1].at - lightStops[i].at);
      base = hexLerp(lightStops[i].col, lightStops[i + 1].col, localT);
      break;
    }
  }
  if (eyeBand > 0.3 && colRatio < 0.72) {
    return hexLerp(base, '#0891b2', eyeBand * 0.16);
  }
  return base;
}

// ---------------------------------------------------------------------------
// 1. PORTRAIT (260 x 260)
// ---------------------------------------------------------------------------
export async function renderPortraitCard({ config, portraitGrid, theme }) {
  const idPrefix = `portrait-${theme.name}`;
  const w = 260;
  const h = 260;
  const t = theme;
  const size = portraitGrid.size; // e.g. 32
  const innerSize = 216;
  const offsetX = Math.round((w - innerSize) / 2);
  const offsetY = 18;
  const step = innerSize / size;
  const gap = 0.42;
  const rectSize = Number((step - gap).toFixed(2));

  const fontFacesCss = await buildFontFacesCss([
    { key: 'jetbrainsMono600', text: `${config.profile.headerName} · PX ${size}×${size} · ONLINE` },
  ]);

  const cells = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const lum = portraitGrid.lums[row * size + col];
      const fill = mapPortraitColor(lum, row / (size - 1), col / (size - 1), t);
      const x = (offsetX + col * step).toFixed(1);
      const y = (offsetY + row * step).toFixed(1);
      const delay = ((row * 0.018 + col * 0.012) % 0.95).toFixed(2);
      // Use CSS class wave only on staggered groups to keep SVG concise and readable
      const group = (row + col) % 6;
      cells.push(
        `<rect x="${x}" y="${y}" width="${rectSize}" height="${rectSize}" rx="1.1" fill="${fill}" class="px g${group}" />`,
      );
      void delay;
    }
  }

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 20, opacity: 0.45 })}
    <rect x="${offsetX - 4}" y="${offsetY - 4}" width="${innerSize + 8}" height="${innerSize + 8}" rx="12" fill="${t.portraitEmpty}" stroke="${t.borderStrong}" stroke-width="1.2" />
    <g clip-path="url(#${idPrefix}-frame)">
      ${cells.join('\n      ')}
      <rect x="${offsetX}" y="${offsetY}" width="${innerSize}" height="28" fill="url(#${idPrefix}-scan)" class="scanline" />
      <rect x="${offsetX}" y="${offsetY}" width="${innerSize}" height="${innerSize}" fill="url(#${idPrefix}-vignette)" />
    </g>
    ${renderCornerBrackets(w, h, t.cyan, 8, 13)}
    <g class="reveal" style="animation-delay: 0.15s">
      <circle cx="24" cy="246" r="3" fill="${t.emerald}" class="pulse-dot" />
      <text x="33" y="249" class="mono" font-size="9" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.8">${escapeXml(config.profile.headerName)} · PX ${size}×${size}</text>
      <text x="${w - 18}" y="249" text-anchor="end" class="mono" font-size="9" font-weight="600" fill="${t.cyanBright}" letter-spacing="0.6">ONLINE</text>
    </g>`;

  const defs = `
    <clipPath id="${idPrefix}-frame">
      <rect x="${offsetX}" y="${offsetY}" width="${innerSize}" height="${innerSize}" rx="9" />
    </clipPath>
    <linearGradient id="${idPrefix}-scan" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${t.cyan}" stop-opacity="0" />
      <stop offset="50%" stop-color="${t.cyan}" stop-opacity="0.22" />
      <stop offset="100%" stop-color="${t.cyan}" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="${idPrefix}-vignette" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${t.bgCard}" stop-opacity="0.06" />
      <stop offset="82%" stop-color="${t.bgCard}" stop-opacity="0" />
      <stop offset="100%" stop-color="${t.bgCard}" stop-opacity="0.35" />
    </linearGradient>`;

  const extraCss = `
    @keyframes ${idPrefix}-px-in {
      0% { opacity: 0.28; }
      65% { opacity: 1; }
      100% { opacity: 1; }
    }
    @keyframes ${idPrefix}-scan-move {
      0% { transform: translateY(-40px); opacity: 0; }
      15% { opacity: 0.85; }
      85% { opacity: 0.85; }
      100% { transform: translateY(${innerSize + 20}px); opacity: 0; }
    }
    .px { animation: ${idPrefix}-px-in 0.85s ease-out both; }
    .g0 { animation-delay: 0.04s; }
    .g1 { animation-delay: 0.12s; }
    .g2 { animation-delay: 0.2s; }
    .g3 { animation-delay: 0.28s; }
    .g4 { animation-delay: 0.36s; }
    .g5 { animation-delay: 0.44s; }
    .scanline { animation: ${idPrefix}-scan-move 5.2s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) {
      .scanline { display: none !important; }
      .px { opacity: 1 !important; }
    }`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `Animated pixel portrait of ${config.profile.name}`,
    desc: `A ${size} by ${size} pixel-art portrait of ${config.profile.name} rendered in a futuristic black, purple, and cyan palette.`,
    theme: t,
    fontFacesCss,
    extraCss,
    defs,
    body,
  });
}

// ---------------------------------------------------------------------------
// 2. HEADER (580 x 260) — pairs flush beside Portrait (260 x 260)
// ---------------------------------------------------------------------------
export async function renderHeaderCard({ config, data, theme }) {
  const idPrefix = `header-${theme.name}`;
  const w = 580;
  const h = 260;
  const t = theme;
  const p = config.profile;
  const handle = `@${data?.user?.login ?? config.github.username}`;

  const roleLine1 = 'Computer Science Engineering Student';
  const roleLine2 = 'AI Developer  ·  Game Developer';

  const fontFacesCss = await buildFontFacesCss([
    { key: 'orbitron800', text: p.headerName },
    { key: 'spaceGrotesk700', text: p.name },
    { key: 'spaceGrotesk500', text: `${roleLine1} ${roleLine2} ${p.location}` },
    { key: 'jetbrainsMono600', text: `~/ ${config.github.username} ${handle} SYSTEM READY IST UTC+05:30` },
  ]);

  // Decorative contribution-grid constellation in upper-right / right margin
  const matrixCols = 9;
  const matrixRows = 7;
  const mCells = [];
  const startMx = 432;
  const startMy = 38;
  for (let c = 0; c < matrixCols; c += 1) {
    for (let r = 0; r < matrixRows; r += 1) {
      const dist = Math.hypot(c - 7.5, r - 1.5);
      const val = Math.max(0, Math.min(4, Math.floor(4.4 - dist * 0.55 + ((c * 3 + r * 5) % 3) * 0.45)));
      const fill = t.heatmap[val];
      const op = val === 0 ? 0.35 : 0.38 + val * 0.14;
      const cls = val >= 3 ? 'mx pulse-hi' : 'mx pulse-lo';
      const delay = (((c * 0.37 + r * 0.53) % 3.2)).toFixed(2);
      mCells.push(
        `<rect x="${startMx + c * 14}" y="${startMy + r * 14}" width="10" height="10" rx="2" fill="${fill}" opacity="${op.toFixed(2)}" class="${cls}" style="animation-delay:${delay}s" />`,
      );
    }
  }

  const badge = renderStatusBadge(28, 206, p.location.toUpperCase(), 'cyan', t);
  const tzBadge = renderStatusBadge(28 + badge.width + 10, 206, 'IST · UTC+05:30', 'purple', t);

  const defs = `
    <linearGradient id="${idPrefix}-word" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${t.textPrimary}" />
      <stop offset="48%" stop-color="${t.purpleBright}" />
      <stop offset="100%" stop-color="${t.cyanBright}" />
    </linearGradient>
    <linearGradient id="${idPrefix}-shine" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0" />
      <stop offset="50%" stop-color="${t.cyanBright}" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
    </linearGradient>`;

  const extraCss = `
    @keyframes ${idPrefix}-mx-pulse {
      0%, 100% { opacity: 0.45; }
      50% { opacity: 0.95; }
    }
    @keyframes ${idPrefix}-mx-pulse-lo {
      0%, 100% { opacity: 0.28; }
      50% { opacity: 0.62; }
    }
    @keyframes ${idPrefix}-shine-sweep {
      0% { transform: translateX(-160px); opacity: 0; }
      20% { opacity: 0.7; }
      80% { opacity: 0.7; }
      100% { transform: translateX(${w + 160}px); opacity: 0; }
    }
    .pulse-hi { animation: ${idPrefix}-mx-pulse 3.6s ease-in-out infinite; }
    .pulse-lo { animation: ${idPrefix}-mx-pulse-lo 4.8s ease-in-out infinite; }
    .shine-bar { transform: translateX(-160px); opacity: 0; animation: ${idPrefix}-shine-sweep 6s ease-in-out 0.6s infinite; }`;

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 24, opacity: 0.55 })}
    <g aria-hidden="true">${mCells.join('')}</g>
    <rect x="0" y="0" width="120" height="${h}" fill="url(#${idPrefix}-shine)" class="shine-bar" />
    ${renderCornerBrackets(w, h, t.purple, 10, 12)}

    <g class="reveal" style="animation-delay:0.05s">
      <circle cx="34" cy="34" r="3.5" fill="${t.cyan}" class="pulse-dot" />
      <text x="45" y="37.5" class="mono" font-size="11" font-weight="600" fill="${t.textMuted}" letter-spacing="1.1">~/${escapeXml(config.github.username)}</text>
      <text x="155" y="37.5" class="mono" font-size="11" font-weight="600" fill="${t.purpleBright}" letter-spacing="0.6">${escapeXml(handle)}</text>
    </g>

    <g class="reveal" style="animation-delay:0.12s">
      <text x="27" y="109" class="title-font" font-size="68" font-weight="800" fill="${t.purple}" opacity="0.22" letter-spacing="10" transform="translate(2,2)">${escapeXml(p.headerName)}</text>
      <text x="27" y="109" class="title-font" font-size="68" font-weight="800" fill="url(#${idPrefix}-word)" letter-spacing="10">${escapeXml(p.headerName)}</text>
      <rect x="28" y="121" width="290" height="3" rx="1.5" fill="url(#${idPrefix}-accent)" class="accent-sweep" />
    </g>

    <g class="reveal" style="animation-delay:0.22s">
      <text x="28" y="150" class="sans" font-size="20" font-weight="700" fill="${t.textPrimary}">${escapeXml(p.name)}</text>
      <text x="28" y="173" class="sans" font-size="13.5" font-weight="500" fill="${t.textSecondary}">${escapeXml(roleLine1)}</text>
      <text x="28" y="191" class="sans" font-size="13.5" font-weight="500" fill="${t.cyanBright}">${escapeXml(roleLine2)}</text>
    </g>

    <g class="reveal" style="animation-delay:0.3s">
      ${badge.svg}
      ${tzBadge.svg}
    </g>`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `${p.headerName} — ${p.name} profile header`,
    desc: `${p.name}, ${p.role}, based in ${p.location}.`,
    theme: t,
    fontFacesCss,
    extraCss,
    defs,
    body,
  });
}

// ---------------------------------------------------------------------------
// 3. GIT LOG ABOUT SECTION (840 x 282)
// ---------------------------------------------------------------------------
export async function renderAboutCard({ config, theme }) {
  const idPrefix = `about-${theme.name}`;
  const w = 840;
  const h = 282;
  const t = theme;
  const commits = config.aboutLog ?? [];

  const textBag = [
    '$ git log --graph --oneline --decorate -n 4',
    'ABOUT',
    'branch: main',
    config.profile.about,
    ...commits.map((c) => `${c.hash} ${c.ref} ${c.type}(${c.scope}): ${c.message} ${c.meta}`),
  ].join(' ');

  const fontFacesCss = await buildFontFacesCss([
    { key: 'jetbrainsMono400', text: textBag },
    { key: 'jetbrainsMono600', text: textBag },
    { key: 'spaceGrotesk500', text: config.profile.about },
  ]);

  const rowStartY = 74;
  const rowGap = 38;
  const graphX = 42;
  const branchX = 62;

  const commitRows = commits.map((c, idx) => {
    const y = rowStartY + idx * rowGap;
    const nodeColor = idx === 0 ? t.cyan : idx === 1 ? t.purpleBright : idx === 2 ? t.indigo : t.purple;
    const delay = (0.08 + idx * 0.1).toFixed(2);
    const refChip = c.ref
      ? `<text x="150" y="${y}" class="mono" font-size="10.5" font-weight="600" fill="${idx === 0 ? t.cyanBright : t.amber}">(${escapeXml(c.ref)})</text>`
      : '';
    const msgX = idx === 0 ? 326 : idx === 1 ? 248 : 150;
    const typeLabel = `${c.type}(${c.scope}):`;
    return `
      <g class="reveal" style="animation-delay:${delay}s">
        <circle cx="${idx === 2 ? branchX : graphX}" cy="${y - 4}" r="6" fill="${t.bgCard}" stroke="${nodeColor}" stroke-width="2.4" />
        ${idx === 0 ? `<circle cx="${graphX}" cy="${y - 4}" r="2.6" fill="${nodeColor}" class="pulse-dot" />` : ''}
        <text x="86" y="${y}" class="mono" font-size="11.5" font-weight="600" fill="${t.purpleBright}">${escapeXml(c.hash)}</text>
        ${refChip}
        <text x="${msgX}" y="${y}" class="mono" font-size="11.5" font-weight="600" fill="${nodeColor}">${escapeXml(typeLabel)}</text>
        <text x="${msgX + typeLabel.length * 7.1 + 8}" y="${y}" class="sans" font-size="12" font-weight="500" fill="${t.textPrimary}">${escapeXml(c.message)}</text>
        <text x="${w - 28}" y="${y}" text-anchor="end" class="mono" font-size="9.5" font-weight="400" fill="${t.textMuted}">${escapeXml(c.meta)}</text>
      </g>`;
  });

  // Git graph connecting curves
  const graphLines = `
    <path d="M ${graphX} ${rowStartY - 4} L ${graphX} ${rowStartY + 3 * rowGap - 4}" stroke="${t.borderStrong}" stroke-width="2" />
    <path d="M ${graphX} ${rowStartY + rowGap - 4} C ${graphX} ${rowStartY + rowGap + 12}, ${branchX} ${rowStartY + rowGap + 12}, ${branchX} ${rowStartY + 2 * rowGap - 4} C ${branchX} ${rowStartY + 2 * rowGap + 14}, ${graphX} ${rowStartY + 2 * rowGap + 14}, ${graphX} ${rowStartY + 3 * rowGap - 4}" fill="none" stroke="${t.purple}" stroke-width="1.8" opacity="0.85" />`;

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 28, opacity: 0.35 })}
    <rect x="18" y="16" width="${w - 36}" height="32" rx="8" fill="${t.bgTile}" stroke="${t.border}" stroke-width="1" />
    <circle cx="34" cy="32" r="4" fill="${t.purple}" />
    <circle cx="48" cy="32" r="4" fill="${t.indigo}" />
    <circle cx="62" cy="32" r="4" fill="${t.cyan}" />
    <text x="80" y="36" class="mono" font-size="11.5" font-weight="600" fill="${t.textSecondary}">$ git log --graph --oneline --decorate -n ${commits.length}</text>
    <text x="${w - 32}" y="36" text-anchor="end" class="mono" font-size="10.5" font-weight="600" fill="${t.cyanBright}">ABOUT · branch: main</text>

    ${graphLines}
    ${commitRows.join('')}

    <g class="reveal" style="animation-delay:0.48s">
      <rect x="24" y="216" width="${w - 48}" height="50" rx="8" fill="${t.bgTile}" stroke="${t.border}" stroke-width="1" />
      <rect x="24" y="216" width="3.5" height="50" rx="1.75" fill="url(#${idPrefix}-accent)" />
      ${(() => {
        const words = String(config.profile.about ?? '').split(/\s+/).filter(Boolean);
        const lines = [];
        let cur = '';
        for (const word of words) {
          const next = cur ? `${cur} ${word}` : word;
          if (next.length > 74 && cur) {
            lines.push(cur);
            cur = word;
          } else {
            cur = next;
          }
        }
        if (cur) lines.push(cur);
        const line1 = lines[0] ?? '';
        const line2 = lines.slice(1).join(' ');
        if (!line2) {
          return `<text x="40" y="245" class="sans" font-size="12.2" font-weight="500" fill="${t.textSecondary}">${escapeXml(line1)}</text>`;
        }
        return `<text x="40" y="236" class="sans" font-size="12" font-weight="500" fill="${t.textSecondary}">${escapeXml(line1)}</text>
      <text x="40" y="254" class="sans" font-size="12" font-weight="500" fill="${t.textSecondary}">${escapeXml(line2)}</text>`;
      })()}
    </g>`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `About ${config.profile.name} — Git log timeline`,
    desc: config.profile.about,
    theme: t,
    fontFacesCss,
    body,
  });
}

// ---------------------------------------------------------------------------
// 4. ANIMATED TECH STACK (840 x 334) — 4x4 matrix with simple-icons
// ---------------------------------------------------------------------------
export async function renderTechStackCard({ config, theme }) {
  const idPrefix = `stack-${theme.name}`;
  const w = 840;
  const h = 334;
  const t = theme;
  const items = config.techStack ?? [];

  const textBag = [
    'TECH STACK MATRIX',
    `${items.length} TECHNOLOGIES · 4×4 GRID`,
    ...items.flatMap((i) => [i.name, i.category]),
  ].join(' ');

  const fontFacesCss = await buildFontFacesCss([
    { key: 'jetbrainsMono600', text: textBag },
    { key: 'spaceGrotesk700', text: textBag },
  ]);

  const cols = 4;
  const padX = 24;
  const gapX = 12;
  const gapY = 12;
  const startY = 58;
  const tileW = Math.floor((w - padX * 2 - gapX * (cols - 1)) / cols); // 189
  const tileH = 56;

  const tiles = items.map((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = padX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const accent = item.accent === 'cyan' ? t.cyan : t.purple;
    const accentBright = item.accent === 'cyan' ? t.cyanBright : t.purpleBright;
    const accentSoft = item.accent === 'cyan' ? t.cyanSoft : t.purpleSoft;
    const iconPath = getIconPath(item.slug);
    const delay = ((row * 0.08 + col * 0.06)).toFixed(2);
    const waveDelay = ((col * 0.35 + row * 0.45) % 3.4).toFixed(2);

    // 5-cell decorative contribution-style accent strip (not a fake skill score)
    const cells = [0, 1, 2, 3, 4]
      .map((ci) => {
        const cx = x + tileW - 44 + ci * 7;
        const cy = y + 36;
        const shade = ci === 0 ? 0.25 : ci === 4 ? 0.9 : 0.4 + ci * 0.12;
        return `<rect x="${cx}" y="${cy}" width="5" height="5" rx="1" fill="${accent}" opacity="${shade.toFixed(2)}" class="stack-cell" style="animation-delay:${(Number(waveDelay) + ci * 0.18).toFixed(2)}s" />`;
      })
      .join('');

    return `
      <g class="reveal" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${t.bgTile}" stroke="${t.border}" stroke-width="1.2" />
        <rect x="${x}" y="${y}" width="3" height="${tileH}" rx="1.5" fill="${accent}" opacity="0.85" />
        <rect x="${x + 12}" y="${y + 12}" width="32" height="32" rx="8" fill="${accentSoft}" stroke="${accent}" stroke-width="0.9" stroke-opacity="0.45" />
        <g transform="translate(${x + 19}, ${y + 19}) scale(0.75)">
          <path d="${iconPath}" fill="${accentBright}" />
        </g>
        <text x="${x + 54}" y="${y + 26}" class="sans" font-size="13.5" font-weight="700" fill="${t.textPrimary}">${escapeXml(item.name)}</text>
        <text x="${x + 54}" y="${y + 42}" class="mono" font-size="9.5" font-weight="600" fill="${t.textMuted}" letter-spacing="0.6">${escapeXml(item.category)}</text>
        ${cells}
      </g>`;
  });

  const extraCss = `
    @keyframes ${idPrefix}-cell-wave {
      0%, 100% { opacity: 0.3; }
      50% { opacity: 1; }
    }
    .stack-cell { animation: ${idPrefix}-cell-wave 3.2s ease-in-out infinite; }`;

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 24, opacity: 0.35 })}
    <g>
      <circle cx="30" cy="32" r="4" fill="${t.purple}" class="pulse-dot" />
      <text x="42" y="36" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}" letter-spacing="1.2">TECH STACK MATRIX</text>
      <text x="${w - 24}" y="36" text-anchor="end" class="mono" font-size="10.5" font-weight="600" fill="${t.cyanBright}" letter-spacing="0.5">${items.length} TECHNOLOGIES · 4×4 GRID</text>
    </g>
    ${tiles.join('')}`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `Tech stack for ${config.profile.name}`,
    desc: `Sixteen technologies: ${items.map((i) => i.name).join(', ')}.`,
    theme: t,
    fontFacesCss,
    extraCss,
    body,
  });
}

// ---------------------------------------------------------------------------
// 5. GITHUB STATISTICS (840 x 252)
// ---------------------------------------------------------------------------
export async function renderStatsCard({ config, data, theme }) {
  const idPrefix = `stats-${theme.name}`;
  const w = 840;
  const h = 252;
  const t = theme;
  const s = data.stats;
  const isSample = Boolean(data.isSample);
  const badgeText = isSample ? 'SAMPLE DATA' : `LIVE · ${data.fetchedAt.slice(0, 10)}`;
  const badge = renderStatusBadge(w - 24 - Math.max(108, Math.round(badgeText.length * 6.2 + 24)), 22, badgeText, isSample ? 'amber' : 'emerald', t);

  const metrics = [
    { label: 'CONTRIBUTIONS', value: formatNumber(s.totalContributions), sub: 'last 12 months', accent: 'cyan' },
    { label: 'COMMITS', value: formatNumber(s.commits), sub: 'last 12 months', accent: 'purple' },
    { label: 'PUBLIC REPOS', value: formatNumber(s.publicRepos), sub: 'owned, non-fork', accent: 'purple' },
    { label: 'TOTAL STARS', value: formatNumber(s.totalStars), sub: 'across public repos', accent: 'cyan' },
    { label: 'PULL REQUESTS', value: formatNumber(s.pullRequests), sub: 'total opened', accent: 'cyan' },
    { label: 'ISSUES', value: formatNumber(s.issues), sub: 'total opened', accent: 'purple' },
    { label: 'CONTRIBUTED TO', value: formatNumber(s.contributedTo), sub: 'public repositories', accent: 'purple' },
    { label: 'FOLLOWERS', value: formatNumber(s.followers), sub: `@${data.user.login}`, accent: 'cyan' },
  ];

  const footerNote = isSample
    ? 'Sample preview only — live GitHub GraphQL metrics populate automatically via GitHub Actions GITHUB_TOKEN.'
    : `Source: GitHub GraphQL API (@${data.user.login}) · Public owned repositories`;

  const textBag = [
    'GITHUB STATISTICS',
    badgeText,
    footerNote,
    ...metrics.flatMap((m) => [m.label, m.value, m.sub]),
  ].join(' ');

  const fontFacesCss = await buildFontFacesCss([
    { key: 'jetbrainsMono400', text: textBag },
    { key: 'jetbrainsMono600', text: textBag },
    { key: 'spaceGrotesk700', text: metrics.map((m) => m.value).join(' ') },
  ]);

  const cols = 4;
  const padX = 24;
  const gapX = 12;
  const gapY = 12;
  const startY = 56;
  const tileW = Math.floor((w - padX * 2 - gapX * (cols - 1)) / cols);
  const tileH = 74;

  const tiles = metrics.map((m, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = padX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const accent = m.accent === 'cyan' ? t.cyan : t.purple;
    const accentBright = m.accent === 'cyan' ? t.cyanBright : t.purpleBright;
    const delay = (0.06 + idx * 0.05).toFixed(2);
    // Decorative equalizer spark strip
    const miniStrip = [0, 1, 2, 3, 4, 5, 6]
      .map((i) => {
        const bw = 6;
        const bh = 4 + ((idx * 3 + i * 5) % 9);
        const bx = x + tileW - 14 - (6 - i) * 8;
        const by = y + tileH - 10 - bh;
        return `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="1.5" fill="${accent}" opacity="${(0.24 + i * 0.1).toFixed(2)}" />`;
      })
      .join('');

    return `
      <g class="reveal" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${t.bgTile}" stroke="${t.border}" stroke-width="1.2" />
        <text x="${x + 14}" y="${y + 20}" class="mono" font-size="9.5" font-weight="600" fill="${t.textMuted}" letter-spacing="0.8">${escapeXml(m.label)}</text>
        <text x="${x + 14}" y="${y + 49}" class="sans" font-size="27" font-weight="700" fill="${accentBright}">${escapeXml(m.value)}</text>
        <text x="${x + 14}" y="${y + 64}" class="mono" font-size="9" font-weight="400" fill="${t.textMuted}">${escapeXml(m.sub)}</text>
        ${miniStrip}
      </g>`;
  });

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 26, opacity: 0.32 })}
    <circle cx="30" cy="32" r="4" fill="${t.cyan}" class="pulse-dot" />
    <text x="42" y="36" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}" letter-spacing="1.2">GITHUB STATISTICS</text>
    ${badge.svg}
    ${tiles.join('')}
    <text x="24" y="${h - 14}" class="mono" font-size="9.5" font-weight="400" fill="${isSample ? t.amber : t.textMuted}">${escapeXml(footerNote)}</text>`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `GitHub statistics for @${data.user.login}${isSample ? ' (sample data)' : ''}`,
    desc: `${isSample ? 'Sample preview statistics: ' : ''}${s.totalContributions} contributions, ${s.publicRepos} public repos, ${s.totalStars} stars, ${s.followers} followers.`,
    theme: t,
    fontFacesCss,
    body,
  });
}

// ---------------------------------------------------------------------------
// 6. LANGUAGE DISTRIBUTION (840 x 258)
// ---------------------------------------------------------------------------
export async function renderLanguagesCard({ config, data, theme }) {
  const idPrefix = `langs-${theme.name}`;
  const w = 840;
  const h = 258;
  const t = theme;
  const langs = data.languages ?? [];
  const isSample = Boolean(data.isSample);
  const badgeText = isSample ? 'SAMPLE DATA' : 'LIVE · PUBLIC REPOS';
  const badge = renderStatusBadge(w - 24 - Math.max(108, Math.round(badgeText.length * 6.2 + 24)), 22, badgeText, isSample ? 'amber' : 'emerald', t);

  const note = isSample
    ? 'Sample distribution for preview — live language bytes compute from public owned non-fork repos.'
    : 'Aggregated from GitHub GraphQL language byte counts across public owned non-fork repositories.';

  const textBag = [
    'LANGUAGE DISTRIBUTION',
    badgeText,
    note,
    'No public language data available yet.',
    ...langs.flatMap((l) => [l.name, `${l.percent.toFixed(1)}%`, formatBytes(l.bytes)]),
  ].join(' ');

  const fontFacesCss = await buildFontFacesCss([
    { key: 'jetbrainsMono400', text: textBag },
    { key: 'jetbrainsMono600', text: textBag },
    { key: 'spaceGrotesk700', text: langs.map((l) => l.name).join(' ') },
  ]);

  const barX = 24;
  const barY = 58;
  const barW = w - 48;
  const barH = 18;
  const totalPct = langs.reduce((sum, l) => sum + Number(l.percent ?? 0), 0) || 100;

  let cursor = barX;
  const segments = langs.map((l, idx) => {
    const col = t.langPalette[idx % t.langPalette.length];
    const segW = idx === langs.length - 1 ? Math.max(2, barX + barW - cursor) : Math.max(4, (l.percent / totalPct) * barW);
    const svg = `<rect x="${cursor.toFixed(1)}" y="${barY}" width="${segW.toFixed(1)}" height="${barH}" fill="${col}" class="accent-sweep" style="animation-delay:${(idx * 0.08).toFixed(2)}s" />`;
    cursor += segW;
    return svg;
  });

  let rowsSvg = '';
  if (langs.length === 0) {
    rowsSvg = `<text x="${w / 2}" y="150" text-anchor="middle" class="mono" font-size="12" fill="${t.textMuted}">No public language data available yet.</text>`;
  } else {
    const colW = (w - 48 - 36) / 2;
    rowsSvg = langs
      .slice(0, 8)
      .map((l, idx) => {
        const colIdx = idx % 2;
        const rowIdx = Math.floor(idx / 2);
        const x = 24 + colIdx * (colW + 36);
        const y = 104 + rowIdx * 34;
        const col = t.langPalette[idx % t.langPalette.length];
        const trackW = colW - 2;
        const fillW = Math.max(4, Math.min(trackW, (l.percent / 100) * trackW));
        const delay = (0.1 + idx * 0.06).toFixed(2);
        return `
          <g class="reveal" style="animation-delay:${delay}s">
            <circle cx="${x + 5}" cy="${y - 4}" r="4.5" fill="${col}" />
            <text x="${x + 17}" y="${y}" class="sans" font-size="13" font-weight="700" fill="${t.textPrimary}">${escapeXml(l.name)}</text>
            <text x="${x + colW - 58}" y="${y}" text-anchor="end" class="mono" font-size="10" font-weight="400" fill="${t.textMuted}">${escapeXml(formatBytes(l.bytes))}</text>
            <text x="${x + colW}" y="${y}" text-anchor="end" class="mono" font-size="11.5" font-weight="600" fill="${col}">${l.percent.toFixed(1)}%</text>
            <rect x="${x}" y="${y + 8}" width="${trackW}" height="6" rx="3" fill="${t.bgTileStrong}" />
            <rect x="${x}" y="${y + 8}" width="${fillW.toFixed(1)}" height="6" rx="3" fill="${col}" class="bar-fill accent-sweep" style="animation-delay:${(0.18 + idx * 0.06).toFixed(2)}s" />
          </g>`;
      })
      .join('');
  }

  const defs = `
    <clipPath id="${idPrefix}-bar-clip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="9" />
    </clipPath>`;

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 26, opacity: 0.3 })}
    <circle cx="30" cy="32" r="4" fill="${t.purple}" class="pulse-dot" />
    <text x="42" y="36" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}" letter-spacing="1.2">LANGUAGE DISTRIBUTION</text>
    ${badge.svg}
    <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="9" fill="${t.bgTileStrong}" />
    <g clip-path="url(#${idPrefix}-bar-clip)">
      ${segments.join('')}
    </g>
    ${rowsSvg}
    <text x="24" y="${h - 14}" class="mono" font-size="9.5" font-weight="400" fill="${isSample ? t.amber : t.textMuted}">${escapeXml(note)}</text>`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `Language distribution for ${config.profile.name}${isSample ? ' (sample data)' : ''}`,
    desc: langs.map((l) => `${l.name} ${l.percent.toFixed(1)}%`).join(', ') || 'No public language data yet.',
    theme: t,
    fontFacesCss,
    defs,
    body,
  });
}

// ---------------------------------------------------------------------------
// 7. CONTRIBUTION CALENDAR (840 x 238)
// ---------------------------------------------------------------------------
function bucketIntensity(count, maxCount) {
  if (count <= 0) return 0;
  if (maxCount <= 4) return Math.min(4, count);
  const ratio = count / maxCount;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.78) return 3;
  return 4;
}

export async function renderCalendarCard({ config, data, theme }) {
  const idPrefix = `cal-${theme.name}`;
  const w = 840;
  const h = 238;
  const t = theme;
  const weeks = data.calendar?.weeks ?? [];
  const total = data.calendar?.totalContributions ?? 0;
  const isSample = Boolean(data.isSample);
  const badgeText = isSample ? 'SAMPLE DATA' : 'LIVE · GRAPHQL';
  const badge = renderStatusBadge(w - 24 - Math.max(108, Math.round(badgeText.length * 6.2 + 24)), 22, badgeText, isSample ? 'amber' : 'emerald', t);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const summaryText = `${formatNumber(total)} contributions in the last year`;
  const footerNote = isSample
    ? 'Sample contribution matrix — real daily activity updates via GitHub Actions.'
    : `GitHub contribution calendar for @${data.user.login}`;

  const fontFacesCss = await buildFontFacesCss([
    { key: 'jetbrainsMono400', text: `${monthNames.join(' ')} Mon Wed Fri Less More ${footerNote}` },
    { key: 'jetbrainsMono600', text: `CONTRIBUTION CALENDAR ${badgeText} ${summaryText}` },
  ]);

  let maxCount = 0;
  for (const week of weeks) {
    for (const day of week.contributionDays ?? []) {
      maxCount = Math.max(maxCount, Number(day.contributionCount ?? 0));
    }
  }

  const gridLeft = 58;
  const gridTop = 76;
  const cell = 11.4;
  const gap = 2.8;
  const step = cell + gap; // 14.2

  const monthLabels = [];
  let prevMonth = -1;
  const cells = [];

  weeks.slice(-53).forEach((week, wi) => {
    const days = week.contributionDays ?? [];
    const firstDate = week.firstDay ?? days[0]?.date;
    if (firstDate) {
      const mIdx = Number(firstDate.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12 && mIdx !== prevMonth && wi < 51) {
        prevMonth = mIdx;
        monthLabels.push(
          `<text x="${(gridLeft + wi * step).toFixed(1)}" y="${gridTop - 10}" class="mono" font-size="9.5" font-weight="400" fill="${t.textMuted}">${monthNames[mIdx]}</text>`,
        );
      }
    }

    for (const day of days) {
      const d = Number(day.weekday ?? 0);
      const count = Number(day.contributionCount ?? 0);
      const level = bucketIntensity(count, maxCount);
      const fill = t.heatmap[level];
      const cx = (gridLeft + wi * step).toFixed(1);
      const cy = (gridTop + d * step).toFixed(1);
      const grp = (wi + d) % 8;
      cells.push(
        `<rect x="${cx}" y="${cy}" width="${cell}" height="${cell}" rx="2.4" fill="${fill}" class="cell c${grp}" />`,
      );
    }
  });

  const dayLabels = [
    { d: 1, text: 'Mon' },
    { d: 3, text: 'Wed' },
    { d: 5, text: 'Fri' },
  ]
    .map(
      (item) =>
        `<text x="${gridLeft - 10}" y="${(gridTop + item.d * step + 9).toFixed(1)}" text-anchor="end" class="mono" font-size="9" fill="${t.textMuted}">${item.text}</text>`,
    )
    .join('');

  const legendStartX = w - 24 - 116;
  const legendSwatches = t.heatmap
    .map(
      (c, i) => `<rect x="${legendStartX + 34 + i * 14}" y="198" width="10.5" height="10.5" rx="2.2" fill="${c}" />`,
    )
    .join('');

  const extraCss = `
    @keyframes ${idPrefix}-pop {
      0% { opacity: 0.15; transform: scale(0.86); }
      100% { opacity: 1; transform: scale(1); }
    }
    .cell { transform-box: fill-box; transform-origin: center; animation: ${idPrefix}-pop 0.55s ease-out both; }
    .c0 { animation-delay: 0.04s; }
    .c1 { animation-delay: 0.11s; }
    .c2 { animation-delay: 0.18s; }
    .c3 { animation-delay: 0.25s; }
    .c4 { animation-delay: 0.32s; }
    .c5 { animation-delay: 0.39s; }
    .c6 { animation-delay: 0.46s; }
    .c7 { animation-delay: 0.53s; }`;

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 28, opacity: 0.25 })}
    <circle cx="30" cy="32" r="4" fill="${t.cyan}" class="pulse-dot" />
    <text x="42" y="36" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}" letter-spacing="1.2">CONTRIBUTION CALENDAR</text>
    <text x="242" y="36" class="mono" font-size="10.5" font-weight="600" fill="${t.purpleBright}">${escapeXml(summaryText)}</text>
    ${badge.svg}

    <rect x="20" y="54" width="${w - 40}" height="134" rx="10" fill="${t.bgTile}" stroke="${t.border}" stroke-width="1" />
    ${monthLabels.join('')}
    ${dayLabels}
    ${cells.join('')}

    <text x="24" y="207" class="mono" font-size="9.5" fill="${isSample ? t.amber : t.textMuted}">${escapeXml(footerNote)}</text>
    <text x="${legendStartX}" y="207" class="mono" font-size="9.5" fill="${t.textMuted}">Less</text>
    ${legendSwatches}
    <text x="${legendStartX + 108}" y="207" class="mono" font-size="9.5" fill="${t.textMuted}">More</text>`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `Contribution calendar for @${data.user.login}${isSample ? ' (sample data)' : ''}`,
    desc: `${summaryText}${isSample ? ' (sample preview data)' : ''}.`,
    theme: t,
    fontFacesCss,
    extraCss,
    body,
  });
}

// ---------------------------------------------------------------------------
// 8. STREAK CARD (840 x 194)
// ---------------------------------------------------------------------------
export async function renderStreakCard({ config, data, theme }) {
  const idPrefix = `streak-${theme.name}`;
  const w = 840;
  const h = 194;
  const t = theme;
  const st = data.streaks;
  const total = data.stats.totalContributions;
  const isSample = Boolean(data.isSample);
  const badgeText = isSample ? 'SAMPLE DATA' : 'LIVE · STREAK';
  const badge = renderStatusBadge(w - 24 - Math.max(108, Math.round(badgeText.length * 6.2 + 24)), 20, badgeText, isSample ? 'amber' : 'emerald', t);

  const curRange =
    st.currentStreakStart && st.currentStreakEnd
      ? `${formatShortMonthDay(st.currentStreakStart)} – ${formatShortMonthDay(st.currentStreakEnd)}`
      : 'No active streak';
  const longRange =
    st.longestStreakStart && st.longestStreakEnd
      ? `${formatShortMonthDay(st.longestStreakStart)} – ${formatShortMonthDay(st.longestStreakEnd)}`
      : '—';
  const bestLabel = st.bestDayDate ? `Best day: ${st.bestDayCount} (${formatShortDate(st.bestDayDate)})` : 'Best day: 0';
  const firstDay = data.calendar?.weeks?.[0]?.firstDay;
  const totalRange = firstDay ? `${formatShortDate(firstDay)} – Present` : 'Last 12 months';
  const activeLabel = `${st.activeDays} / ${st.totalDays} active days`;

  const textBag = [
    'CONTRIBUTION STREAK',
    badgeText,
    'TOTAL CONTRIBUTIONS',
    'CURRENT STREAK',
    'LONGEST STREAK',
    'DAYS',
    formatNumber(total),
    String(st.currentStreak),
    String(st.longestStreak),
    curRange,
    longRange,
    bestLabel,
    totalRange,
    activeLabel,
  ].join(' ');

  const fontFacesCss = await buildFontFacesCss([
    { key: 'jetbrainsMono400', text: textBag },
    { key: 'jetbrainsMono600', text: textBag },
    { key: 'spaceGrotesk700', text: `${formatNumber(total)} ${st.currentStreak} ${st.longestStreak}` },
  ]);

  const ringCx = w / 2;
  const ringCy = 108;
  const ringR = 46;
  const circumference = 2 * Math.PI * ringR;
  const pct =
    st.currentStreak <= 0
      ? 0
      : st.longestStreak > 0
        ? Math.min(1, Math.max(0.06, st.currentStreak / st.longestStreak))
        : 1;
  const targetOffset = Number((circumference * (1 - pct)).toFixed(2));

  const extraCss = `
    @keyframes ${idPrefix}-ring-sweep {
      from { stroke-dashoffset: ${circumference.toFixed(2)}; }
      to { stroke-dashoffset: ${targetOffset}; }
    }
    .ring-progress {
      stroke-dasharray: ${circumference.toFixed(2)};
      stroke-dashoffset: ${targetOffset};
      animation: ${idPrefix}-ring-sweep 1.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }`;

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 26, opacity: 0.3 })}
    <circle cx="30" cy="30" r="4" fill="${t.purple}" class="pulse-dot" />
    <text x="42" y="34" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}" letter-spacing="1.2">CONTRIBUTION STREAK</text>
    ${badge.svg}

    <line x1="278" y1="62" x2="278" y2="170" stroke="${t.border}" stroke-width="1.2" />
    <line x1="562" y1="62" x2="562" y2="170" stroke="${t.border}" stroke-width="1.2" />

    <g class="reveal" style="animation-delay:0.06s" text-anchor="middle">
      <text x="144" y="84" class="mono" font-size="10" font-weight="600" fill="${t.textMuted}" letter-spacing="1">TOTAL CONTRIBUTIONS</text>
      <text x="144" y="128" class="sans" font-size="40" font-weight="700" fill="${t.purpleBright}">${escapeXml(formatNumber(total))}</text>
      <text x="144" y="152" class="mono" font-size="10" fill="${t.textSecondary}">${escapeXml(totalRange)}</text>
      <text x="144" y="169" class="mono" font-size="9.5" fill="${t.textMuted}">${escapeXml(activeLabel)}</text>
    </g>

    <g class="reveal" style="animation-delay:0.14s" text-anchor="middle">
      <circle cx="${ringCx}" cy="${ringCy}" r="${ringR}" fill="${t.bgTile}" stroke="${t.bgTileStrong}" stroke-width="6" />
      <circle cx="${ringCx}" cy="${ringCy}" r="${ringR}" fill="none" stroke="url(#${idPrefix}-accent)" stroke-width="6" stroke-linecap="round" transform="rotate(-90 ${ringCx} ${ringCy})" class="ring-progress" />
      <text x="${ringCx}" y="${ringCy + 10}" class="sans" font-size="34" font-weight="700" fill="${t.cyanBright}">${escapeXml(st.currentStreak)}</text>
      <text x="${ringCx}" y="${ringCy + 25}" class="mono" font-size="9" font-weight="600" fill="${t.textMuted}" letter-spacing="1.2">DAYS</text>
      <text x="${ringCx}" y="172" class="mono" font-size="10" font-weight="600" fill="${t.textPrimary}">CURRENT · ${escapeXml(curRange)}</text>
    </g>

    <g class="reveal" style="animation-delay:0.22s" text-anchor="middle">
      <text x="698" y="84" class="mono" font-size="10" font-weight="600" fill="${t.textMuted}" letter-spacing="1">LONGEST STREAK</text>
      <text x="698" y="128" class="sans" font-size="40" font-weight="700" fill="${t.textPrimary}">${escapeXml(st.longestStreak)}</text>
      <text x="698" y="152" class="mono" font-size="10" fill="${t.textSecondary}">${escapeXml(longRange)}</text>
      <text x="698" y="169" class="mono" font-size="9.5" fill="${t.cyanBright}">${escapeXml(bestLabel)}</text>
    </g>`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `Contribution streak for @${data.user.login}${isSample ? ' (sample data)' : ''}`,
    desc: `Current streak ${st.currentStreak} days, longest streak ${st.longestStreak} days, ${total} total contributions.`,
    theme: t,
    fontFacesCss,
    extraCss,
    body,
  });
}

// ---------------------------------------------------------------------------
// 9. PROJECT CARDS (840 x 456) — 7 projects, verified links ONLY
// ---------------------------------------------------------------------------
export async function renderProjectsCard({ config, data, theme }) {
  const idPrefix = `projects-${theme.name}`;
  const w = 840;
  const h = 456;
  const t = theme;
  const projects = config.projects ?? [];
  const verifiedRepos = data?.verifiedRepos ?? {};

  // Match Rentora & Ramayan prominently in row 1, 3 in row 2, 2 in row 3
  const byName = new Map(projects.map((p) => [p.name, p]));
  const row1 = [byName.get('Rentora'), byName.get('Ramayan Roblox Game')].filter(Boolean);
  const row2 = [byName.get('EVA'), byName.get('NEXUS'), byName.get('SmartAttend')].filter(Boolean);
  const row3 = [byName.get('Viva Mentor Agent'), byName.get('Sniper Showdown')].filter(Boolean);
  const placed = new Set([...row1, ...row2, ...row3].map((p) => p.name));
  for (const p of projects) {
    if (!placed.has(p.name)) row3.push(p);
  }

  const allText = [
    'FEATURED PROJECTS',
    `${projects.length} BUILDS · VERIFIED LINKS ONLY`,
    'Clickable verified links are listed below this card in README.md',
    ...projects.flatMap((p) => [p.name, p.category, p.status, p.summary, p.displayUrl ?? '', 'VERIFIED LIVE', 'IN DEVELOPMENT']),
  ].join(' ');

  const fontFacesCss = await buildFontFacesCss([
    { key: 'jetbrainsMono400', text: allText },
    { key: 'jetbrainsMono600', text: allText },
    { key: 'spaceGrotesk700', text: projects.map((p) => p.name).join(' ') },
    { key: 'spaceGrotesk500', text: projects.map((p) => p.summary).join(' ') },
  ]);

  function renderProjectTile(proj, x, y, tw, th, idx) {
    const repoMatch = proj.repoName ? verifiedRepos[proj.repoName] : null;
    const isVerified = Boolean((proj.verified && proj.url) || repoMatch?.url);
    const isInDev = proj.status === 'IN DEV';
    const accent = isVerified ? t.emerald : isInDev ? t.amber : idx % 2 === 0 ? t.purple : t.cyan;
    const tone = isVerified ? 'emerald' : isInDev ? 'amber' : idx % 2 === 0 ? 'purple' : 'cyan';
    const statusLabel = isVerified ? 'LIVE' : isInDev ? 'IN DEV' : proj.category;
    const badgeW = Math.max(58, Math.round(statusLabel.length * 6.2 + 24));
    const badge = renderStatusBadge(x + tw - 16 - badgeW, y + 16, statusLabel, tone, t);

    const footerText = isVerified
      ? `↗ ${proj.displayUrl ?? repoMatch?.url ?? proj.url}`
      : isInDev
        ? 'Roblox · Active development'
        : `${proj.category} · Link not yet published`;

    // Tiny decorative contribution-grid pixel flourish in top-left/bottom-right corner
    const flourish = [0, 1, 2, 3]
      .map((fi) => {
        const fx = x + tw - 16 - (3 - fi) * 8;
        const fy = y + th - 21;
        return `<rect x="${fx}" y="${fy}" width="5.5" height="5.5" rx="1.2" fill="${accent}" opacity="${(0.2 + fi * 0.2).toFixed(2)}" />`;
      })
      .join('');

    const delay = (0.06 + idx * 0.06).toFixed(2);
    return `
      <g class="reveal" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="12" fill="${t.bgTile}" stroke="${isVerified ? t.emerald : isInDev ? t.amber : t.borderStrong}" stroke-width="1.2" stroke-opacity="${isVerified || isInDev ? '0.68' : '0.85'}" />
        <rect x="${x}" y="${y}" width="${tw}" height="2.8" rx="1.4" fill="${accent}" opacity="0.85" />
        <text x="${x + 16}" y="${y + 30}" class="mono" font-size="9.5" font-weight="600" fill="${t.textMuted}" letter-spacing="0.9">${escapeXml(proj.category)}</text>
        ${badge.svg}
        <text x="${x + 16}" y="${y + 57}" class="sans" font-size="${tw > 300 ? '19' : '16.5'}" font-weight="700" fill="${t.textPrimary}">${escapeXml(proj.name)}</text>
        <text x="${x + 16}" y="${y + 76}" class="sans" font-size="11.5" font-weight="500" fill="${t.textSecondary}">${escapeXml(proj.summary)}</text>
        <text x="${x + 16}" y="${y + th - 14}" class="mono" font-size="9.8" font-weight="600" fill="${isVerified ? t.emerald : isInDev ? t.amber : t.textMuted}">${escapeXml(footerText)}</text>
        ${flourish}
      </g>`;
  }

  const padX = 24;
  const gap = 14;
  const tiles = [];
  let idx = 0;

  // Row 1: 2 wide hero cards
  const r1W = Math.floor((w - padX * 2 - gap) / 2);
  row1.forEach((p, i) => {
    tiles.push(renderProjectTile(p, padX + i * (r1W + gap), 56, r1W, 114, idx));
    idx += 1;
  });

  // Row 2: 3 equal cards
  const r2W = Math.floor((w - padX * 2 - gap * 2) / 3);
  row2.forEach((p, i) => {
    tiles.push(renderProjectTile(p, padX + i * (r2W + gap), 184, r2W, 114, idx));
    idx += 1;
  });

  // Row 3: 2 wide cards
  const r3W = Math.floor((w - padX * 2 - gap * (row3.length - 1)) / Math.max(1, row3.length));
  row3.forEach((p, i) => {
    tiles.push(renderProjectTile(p, padX + i * (r3W + gap), 312, r3W, 114, idx));
    idx += 1;
  });

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 26, opacity: 0.3 })}
    <circle cx="30" cy="32" r="4" fill="${t.purple}" class="pulse-dot" />
    <text x="42" y="36" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}" letter-spacing="1.2">FEATURED PROJECTS</text>
    <text x="${w - 24}" y="36" text-anchor="end" class="mono" font-size="10.2" font-weight="600" fill="${t.cyanBright}">${projects.length} BUILDS · VERIFIED LINKS ONLY</text>
    ${tiles.join('')}
    <text x="${w / 2}" y="${h - 12}" text-anchor="middle" class="mono" font-size="9.5" fill="${t.textMuted}">Clickable verified links are listed below this card in README.md</text>`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `Projects by ${config.profile.name}`,
    desc: `${projects.map((p) => p.name).join(', ')}. Rentora is live at https://rentora-eta.vercel.app/. Ramayan Roblox Game is in development.`,
    theme: t,
    fontFacesCss,
    body,
  });
}

// ---------------------------------------------------------------------------
// 10. SOCIAL LINKS (840 x 154)
// ---------------------------------------------------------------------------
export async function renderSocialsCard({ config, theme }) {
  const idPrefix = `socials-${theme.name}`;
  const w = 840;
  const h = 154;
  const t = theme;
  const socials = config.socials ?? [];
  const verified = socials.filter((s) => s.verified && s.url);
  const pending = socials.filter((s) => !s.verified || !s.url);

  const noteText =
    pending.length > 0
      ? `Add handles in profile/config.json to activate: ${pending.map((s) => s.label).join(', ')}`
      : 'All configured social links are verified and active.';

  const textBag = [
    'SOCIAL LINKS',
    `${verified.length} VERIFIED`,
    'MORE CHANNELS',
    'UNSET',
    noteText,
    ...socials.flatMap((s) => [s.label, s.handle ?? '', s.url ?? '']),
  ].join(' ');

  const fontFacesCss = await buildFontFacesCss([
    { key: 'jetbrainsMono400', text: textBag },
    { key: 'jetbrainsMono600', text: textBag },
    { key: 'spaceGrotesk700', text: socials.map((s) => s.label).join(' ') },
  ]);

  let content = '';
  if (verified.length >= 4) {
    const gap = 12;
    const cols = Math.min(verified.length, 6);
    const tileW = Math.floor((w - 48 - gap * (cols - 1)) / cols);
    const isCompact = cols >= 5;
    content = verified
      .slice(0, 6)
      .map((s, idx) => {
        const x = 24 + idx * (tileW + gap);
        const isCyan = idx % 2 === 0;
        const accent = isCyan ? t.cyan : t.purple;
        const accentBright = isCyan ? t.cyanBright : t.purpleBright;
        const accentSoft = isCyan ? t.cyanSoft : t.purpleSoft;
        const iconPath = getIconPath(s.slug);
        if (isCompact) {
          return `
          <g class="reveal" style="animation-delay:${(0.06 + idx * 0.06).toFixed(2)}s">
            <rect x="${x}" y="54" width="${tileW}" height="68" rx="10" fill="${t.bgTile}" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.65" />
            <rect x="${x + 12}" y="54" width="${tileW - 24}" height="2.6" rx="1.3" fill="${accent}" opacity="0.9" />
            <rect x="${x + 10}" y="65" width="26" height="26" rx="7" fill="${accentSoft}" stroke="${accent}" stroke-width="0.9" stroke-opacity="0.45" />
            <g transform="translate(${x + 15.5}, 70.5) scale(0.625)">
              <path d="${iconPath}" fill="${accentBright}" />
            </g>
            <text x="${x + 43}" y="82.5" class="sans" font-size="13" font-weight="700" fill="${t.textPrimary}">${escapeXml(s.label)}</text>
            <text x="${x + 11}" y="109" class="mono" font-size="8.6" font-weight="600" fill="${accentBright}">${escapeXml(s.handle ?? 'connected')}</text>
          </g>`;
        }
        return `
          <g class="reveal" style="animation-delay:${(0.06 + idx * 0.06).toFixed(2)}s">
            <rect x="${x}" y="54" width="${tileW}" height="66" rx="10" fill="${t.bgTile}" stroke="${accent}" stroke-width="1.2" stroke-opacity="0.65" />
            <rect x="${x + 12}" y="54" width="${tileW - 24}" height="2.6" rx="1.3" fill="${accent}" opacity="0.9" />
            <rect x="${x + 12}" y="71" width="32" height="32" rx="8" fill="${accentSoft}" stroke="${accent}" stroke-width="0.9" stroke-opacity="0.45" />
            <g transform="translate(${x + 19}, 78) scale(0.75)">
              <path d="${iconPath}" fill="${accentBright}" />
            </g>
            <text x="${x + 52}" y="84" class="sans" font-size="13.5" font-weight="700" fill="${t.textPrimary}">${escapeXml(s.label)}</text>
            <text x="${x + 52}" y="100" class="mono" font-size="9" font-weight="600" fill="${accentBright}">${escapeXml(s.handle ?? 'connected')}</text>
          </g>`;
      })
      .join('');
  } else {
    // Verified tiles prominently on the left, clean unset channel icons on the right
    const leftAreaW = Math.max(250, verified.length * 228);
    const verifiedSvg = verified
      .map((s, idx) => {
        const x = 24 + idx * 234;
        const iconPath = getIconPath(s.slug);
        const cleanUrl = (s.url ?? '').replace(/^https?:\/\//, '').replace(/\/$/, '');
        return `
          <g class="reveal" style="animation-delay:${(0.06 + idx * 0.08).toFixed(2)}s">
            <rect x="${x}" y="54" width="222" height="66" rx="10" fill="${t.bgTile}" stroke="${t.cyan}" stroke-width="1.3" stroke-opacity="0.72" />
            <rect x="${x + 14}" y="70" width="34" height="34" rx="8" fill="${t.cyanSoft}" stroke="${t.cyan}" stroke-width="0.9" stroke-opacity="0.5" />
            <g transform="translate(${x + 21}, 77) scale(0.83)">
              <path d="${iconPath}" fill="${t.cyanBright}" />
            </g>
            <text x="${x + 58}" y="83" class="sans" font-size="14" font-weight="700" fill="${t.textPrimary}">${escapeXml(s.label)}</text>
            <text x="${x + 58}" y="101" class="mono" font-size="9.5" font-weight="600" fill="${t.cyanBright}">${escapeXml(s.handle ?? cleanUrl)}</text>
          </g>`;
      })
      .join('');

    const rightX = 24 + leftAreaW + 10;
    const rightW = w - 24 - rightX;
    const slotW = Math.floor((rightW - 28 - (pending.length - 1) * 8) / Math.max(1, pending.length));
    const pendingSvg = pending
      .map((s, idx) => {
        const sx = rightX + 14 + idx * (slotW + 8);
        const iconPath = getIconPath(s.slug);
        return `
          <g opacity="0.68">
            <rect x="${sx}" y="74" width="${slotW}" height="34" rx="7" fill="${t.bgCardAlt}" stroke="${t.border}" stroke-dasharray="3 3" stroke-width="1" />
            <g transform="translate(${sx + slotW / 2 - 7}, 84) scale(0.58)">
              <path d="${iconPath}" fill="${t.textMuted}" />
            </g>
          </g>`;
      })
      .join('');

    content = `
      ${verifiedSvg}
      <g class="reveal" style="animation-delay:0.2s">
        <rect x="${rightX}" y="54" width="${rightW}" height="66" rx="10" fill="${t.bgTile}" stroke="${t.border}" stroke-width="1" />
        <text x="${rightX + 14}" y="69" class="mono" font-size="8.8" font-weight="600" fill="${t.textMuted}" letter-spacing="0.8">MORE CHANNELS · UNSET</text>
        ${pendingSvg}
      </g>`;
  }

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 26, opacity: 0.3 })}
    <circle cx="30" cy="30" r="4" fill="${t.cyan}" class="pulse-dot" />
    <text x="42" y="34" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}" letter-spacing="1.2">SOCIAL LINKS</text>
    <text x="${w - 24}" y="34" text-anchor="end" class="mono" font-size="10.2" font-weight="600" fill="${t.emerald}">${verified.length} VERIFIED</text>
    ${content}
    <text x="24" y="${h - 14}" class="mono" font-size="9.5" fill="${t.textMuted}">${escapeXml(noteText)}</text>`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `Social links for ${config.profile.name}`,
    desc: `Verified links: ${verified.map((s) => `${s.label} (${s.url})`).join(', ')}.`,
    theme: t,
    fontFacesCss,
    body,
  });
}

// ---------------------------------------------------------------------------
// 11. TERMINAL FOOTER (840 x 134)
// ---------------------------------------------------------------------------
export async function renderFooterCard({ config, data, theme }) {
  const idPrefix = `footer-${theme.name}`;
  const w = 840;
  const h = 134;
  const t = theme;
  const isSample = Boolean(data.isSample);
  const updated = (data.fetchedAt ?? '').slice(0, 10) || '—';
  const statusTag = `${isSample ? 'SAMPLE' : 'LIVE'} · ${updated}`;
  const promptTitle = `${config.profile.headerName.toLowerCase()}@maharashtra:~`;
  const cmdLine = '$ echo "Innovate today. Launch the studio next."';
  const outLine = '→ Thanks for visiting — star a repo or say hi on GitHub.';

  const fontFacesCss = await buildFontFacesCss([
    { key: 'jetbrainsMono400', text: `${promptTitle} ${cmdLine} ${outLine} ${statusTag}` },
    { key: 'jetbrainsMono600', text: `${promptTitle} ${cmdLine} ${statusTag} zsh` },
  ]);

  // 48-bar animated contribution-grid skyline across the bottom
  const bars = [];
  const barCount = 48;
  const barAreaW = w - 48;
  const step = barAreaW / barCount;
  for (let i = 0; i < barCount; i += 1) {
    const wave = Math.abs(Math.sin(i * 0.42) * 0.65 + Math.cos(i * 0.19) * 0.35);
    const bh = 6 + Math.round(wave * 15);
    const bx = (24 + i * step).toFixed(1);
    const bw = (step - 4).toFixed(1);
    const by = (h - 14 - bh).toFixed(1);
    const fill = i % 3 === 0 ? t.cyan : i % 2 === 0 ? t.purple : t.indigo;
    const delay = ((i * 0.11) % 2.8).toFixed(2);
    bars.push(
      `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="2" fill="${fill}" opacity="0.65" class="sky-bar" style="animation-delay:${delay}s" />`,
    );
  }

  const extraCss = `
    @keyframes ${idPrefix}-blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0.1; }
    }
    @keyframes ${idPrefix}-sky {
      0%, 100% { transform: scaleY(0.72); opacity: 0.5; }
      50% { transform: scaleY(1); opacity: 0.92; }
    }
    .cursor { animation: ${idPrefix}-blink 1.1s steps(1, end) infinite; }
    .sky-bar { transform-box: fill-box; transform-origin: bottom center; animation: ${idPrefix}-sky 3.2s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) {
      .cursor, .sky-bar { opacity: 0.85 !important; transform: none !important; }
    }`;

  const body = `
    ${renderGridBackground(w, h, t, idPrefix, { step: 24, opacity: 0.3 })}
    <rect x="18" y="14" width="${w - 36}" height="24" rx="6" fill="${t.bgTile}" stroke="${t.border}" stroke-width="1" />
    <circle cx="32" cy="26" r="3.4" fill="${t.purple}" />
    <circle cx="44" cy="26" r="3.4" fill="${t.indigo}" />
    <circle cx="56" cy="26" r="3.4" fill="${t.cyan}" />
    <text x="72" y="29.5" class="mono" font-size="10.2" font-weight="600" fill="${t.textSecondary}">${escapeXml(promptTitle)}  (zsh)</text>
    <text x="${w - 30}" y="29.5" text-anchor="end" class="mono" font-size="9.5" font-weight="600" fill="${isSample ? t.amber : t.emerald}">${escapeXml(statusTag)}</text>

    <text x="26" y="61" class="mono" font-size="12" font-weight="600" fill="${t.cyanBright}">${escapeXml(cmdLine)}</text>
    <text x="26" y="83" class="mono" font-size="11.5" font-weight="400" fill="${t.textSecondary}">${escapeXml(outLine)}</text>
    <rect x="406" y="72" width="7.5" height="13" rx="1.5" fill="${t.cyanBright}" class="cursor" />

    ${bars.join('')}`;

  return wrapSvgDocument({
    idPrefix,
    width: w,
    height: h,
    title: `Terminal footer for ${config.profile.name}`,
    desc: `Terminal status footer: ${outLine} (${statusTag}).`,
    theme: t,
    fontFacesCss,
    extraCss,
    body,
  });
}
