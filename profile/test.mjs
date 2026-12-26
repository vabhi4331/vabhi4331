import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {
  ROOT_DIR,
  aggregateLanguages,
  buildSampleData,
  computeStreaks,
  loadConfig,
  resolveAvatarPath,
} from './fetch.mjs';
import { validateAllCards, validateSvgString } from './validate.mjs';

test('computeStreaks handles empty calendar', () => {
  const s = computeStreaks([]);
  assert.equal(s.currentStreak, 0);
  assert.equal(s.longestStreak, 0);
  assert.equal(s.activeDays, 0);
});

test('computeStreaks preserves streak when today has 0 commits but yesterday was active', () => {
  const weeks = [
    {
      contributionDays: [
        { date: '2026-12-22', contributionCount: 2, weekday: 2 },
        { date: '2026-12-23', contributionCount: 0, weekday: 3 },
        { date: '2026-12-24', contributionCount: 3, weekday: 4 },
        { date: '2026-12-25', contributionCount: 4, weekday: 5 },
        { date: '2026-12-26', contributionCount: 0, weekday: 6 },
      ],
    },
  ];
  const s = computeStreaks(weeks, '2026-12-26');
  assert.equal(s.currentStreak, 2);
  assert.equal(s.currentStreakStart, '2026-12-24');
  assert.equal(s.currentStreakEnd, '2026-12-25');
  assert.equal(s.longestStreak, 2);
  assert.equal(s.bestDayCount, 4);
  assert.equal(s.bestDayDate, '2026-12-25');
  assert.equal(s.activeDays, 3);
});

test('aggregateLanguages sorts, excludes private repos, and rolls up Other', () => {
  const repos = [
    {
      isPrivate: false,
      languages: {
        edges: [
          { size: 600, node: { name: 'Python', color: '#3572A5' } },
          { size: 300, node: { name: 'Lua', color: '#000080' } },
        ],
      },
    },
    {
      isPrivate: true,
      languages: {
        edges: [{ size: 99999, node: { name: 'SecretLang', color: '#000000' } }],
      },
    },
    {
      isPrivate: false,
      languages: {
        edges: [{ size: 100, node: { name: 'CSS', color: '#663399' } }],
      },
    },
  ];
  const langs = aggregateLanguages(repos, 2);
  assert.equal(langs.length, 3);
  assert.equal(langs[0].name, 'Python');
  assert.equal(langs[0].percent, 60);
  assert.equal(langs[1].name, 'Lua');
  assert.equal(langs[1].percent, 30);
  assert.equal(langs[2].name, 'Other');
  assert.equal(langs[2].percent, 10);
  assert.ok(!langs.some((l) => l.name === 'SecretLang'));
});

test('buildSampleData marks sample flag explicitly and has 53 weeks', () => {
  const sample = buildSampleData('vabhi4331', 'unit test');
  assert.equal(sample.isSample, true);
  assert.equal(sample.calendar.weeks.length, 53);
  assert.equal(sample.user.login, 'vabhi4331');
  const summed = sample.calendar.weeks
    .flatMap((w) => w.contributionDays)
    .reduce((acc, d) => acc + d.contributionCount, 0);
  assert.equal(sample.stats.totalContributions, summed);
  assert.ok(sample.streaks.longestStreak >= sample.streaks.currentStreak);
});

test('config preserves required profile facts and verified links only', async () => {
  const config = await loadConfig();
  assert.equal(config.profile.name, 'Abhishek Verma');
  assert.equal(config.profile.headerName, 'ABHI');
  assert.equal(config.profile.location, 'Maharashtra, India');
  assert.equal(config.techStack.length, 16);
  assert.equal(config.projects.length, 7);

  const rentora = config.projects.find((p) => p.name === 'Rentora');
  assert.equal(rentora?.url, 'https://rentora-eta.vercel.app/');
  assert.equal(rentora?.verified, true);

  for (const proj of config.projects) {
    if (proj.name !== 'Rentora') {
      assert.equal(proj.url, null, `Project ${proj.name} should not have an unverified URL`);
      assert.equal(proj.verified, false);
    }
  }

  for (const social of config.socials) {
    if (!social.verified) {
      assert.equal(social.url, null, `Unverified social ${social.id} should not have a fake URL`);
    }
  }
});

test('resolveAvatarPath locates the user avatar image', async () => {
  const config = await loadConfig();
  const resolved = await resolveAvatarPath(config);
  assert.ok(resolved, 'Avatar image should be found inside profile/');
  assert.ok(resolved.relPath.startsWith('profile/'));
});

test('validateSvgString rejects scripts, handlers, and missing reduced-motion', () => {
  const bad = `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`;
  const res = validateSvgString(bad, 'bad.svg');
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('<script>')));
  assert.ok(res.errors.some((e) => e.includes('prefers-reduced-motion')));
});

test('all generated SVG cards pass security, XML, accessibility, and rasterization validation', async () => {
  const results = await validateAllCards();
  assert.equal(results.length, 22);
  for (const r of results) {
    assert.equal(r.valid, true, `${r.fileName} failed validation: ${r.errors.join('; ')}`);
  }
});

test('README contains meaningful alt text and no placeholder URLs', async () => {
  const readme = await fs.readFile(path.join(ROOT_DIR, 'README.md'), 'utf8');
  assert.ok(readme.includes('https://rentora-eta.vercel.app/'));
  assert.ok(readme.includes('https://github.com/vabhi4331'));
  assert.ok(!/TODO|example\.com|your-username/i.test(readme));
  const imgAlts = [...readme.matchAll(/<img\b[^>]*alt="([^"]*)"/gi)].map((m) => m[1]);
  assert.ok(imgAlts.length >= 11, 'Expected at least 11 card <img> tags with alt text');
  for (const alt of imgAlts) {
    assert.ok(alt.trim().length >= 15, `Alt text too short: "${alt}"`);
  }
});
