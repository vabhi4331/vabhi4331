import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { CARDS_DIR, CARD_SPECS } from './render.mjs';

const __filename = fileURLToPath(import.meta.url);

// Strict lightweight XML well-formedness parser for SVG output
export function checkXmlWellFormed(xml) {
  const errors = [];
  if (!xml.startsWith('<?xml ')) {
    errors.push('Missing XML declaration');
  }
  const stripped = xml
    .replace(/<\?xml[^>]*\?>/, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const tagRegex = /<\/?([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  const stack = [];
  let match;
  let lastIndex = 0;

  while ((match = tagRegex.exec(stripped)) !== null) {
    const textBetween = stripped.slice(lastIndex, match.index);
    // Catch unescaped ampersands or stray '<' in text nodes
    if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/.test(textBetween)) {
      errors.push(`Unescaped ampersand near: "${textBetween.trim().slice(0, 40)}"`);
    }
    if (textBetween.includes('<')) {
      errors.push(`Stray '<' in text node near: "${textBetween.trim().slice(0, 40)}"`);
    }

    const rawTag = match[0];
    const tagName = match[1];
    const attrStr = match[2];
    const isClosing = rawTag.startsWith('</');
    const isSelfClosing = match[3] === '/';

    if (!isClosing) {
      // Check duplicate attributes and unescaped ampersands in attribute values
      const attrRegex = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
      const seenAttrs = new Set();
      let attrMatch;
      while ((attrMatch = attrRegex.exec(attrStr)) !== null) {
        const name = attrMatch[1];
        const val = attrMatch[3] ?? attrMatch[4] ?? '';
        if (seenAttrs.has(name)) {
          errors.push(`Duplicate attribute "${name}" on <${tagName}>`);
        }
        seenAttrs.add(name);
        if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/.test(val)) {
          errors.push(`Unescaped ampersand in attribute "${name}" on <${tagName}>`);
        }
      }
      if (!isSelfClosing) {
        stack.push(tagName);
      }
    } else {
      const top = stack.pop();
      if (top !== tagName) {
        errors.push(`Mismatched closing tag </${tagName}> (expected </${top ?? 'EOF'}>)`);
      }
    }

    lastIndex = tagRegex.lastIndex;
  }

  if (stack.length > 0) {
    errors.push(`Unclosed tags remaining: ${stack.join(', ')}`);
  }
  return errors;
}

export function validateSvgString(svg, fileName = 'card.svg') {
  const errors = [];
  if (!svg || svg.trim().length < 200) {
    errors.push('SVG content is unexpectedly small or empty');
  }

  // XML well-formedness
  for (const err of checkXmlWellFormed(svg)) {
    errors.push(`XML: ${err}`);
  }

  // Security rules: self-contained, zero JS, zero external fetches
  if (/<script\b/i.test(svg)) errors.push('Forbidden <script> element detected');
  if (/\son[a-z]+\s*=/i.test(svg)) errors.push('Forbidden inline event handler detected');
  if (/javascript:/i.test(svg)) errors.push('Forbidden javascript: URI detected');
  if (/<foreignObject\b/i.test(svg)) errors.push('Forbidden <foreignObject> element detected');
  if (/@import\b/i.test(svg)) errors.push('Forbidden CSS @import detected');
  if (/url\(\s*['"]?https?:\/\//i.test(svg)) errors.push('Forbidden external url(http...) reference');
  if (/<image\b[^>]*href\s*=\s*['"]https?:/i.test(svg)) errors.push('Forbidden external <image> href');
  if (/xlink:href\s*=\s*['"]https?:/i.test(svg)) errors.push('Forbidden external xlink:href');

  // Accessibility rules
  if (!/role="img"/.test(svg)) errors.push('Missing role="img" on <svg>');
  if (!/aria-labelledby="[^"]+"/.test(svg)) errors.push('Missing aria-labelledby on <svg>');
  if (!/<title\b[^>]*>[^<]+<\/title>/.test(svg)) errors.push('Missing non-empty <title>');
  if (!/<desc\b[^>]*>[^<]+<\/desc>/.test(svg)) errors.push('Missing non-empty <desc>');

  // Animation & reduced-motion rules
  if (!/<style\b/.test(svg)) errors.push('Missing <style> block');
  if (!/@keyframes\s+/.test(svg)) errors.push('Missing CSS @keyframes animation');
  if (!/prefers-reduced-motion\s*:\s*reduce/.test(svg)) {
    errors.push('Missing @media (prefers-reduced-motion: reduce) support');
  }

  const keyframeCount = (svg.match(/@keyframes\s+/g) ?? []).length;
  return {
    fileName,
    valid: errors.length === 0,
    errors,
    bytes: Buffer.byteLength(svg, 'utf8'),
    keyframeCount,
  };
}

export async function validateAllCards(cardsDir = CARDS_DIR) {
  const results = [];
  for (const spec of CARD_SPECS) {
    for (const themeName of ['dark', 'light']) {
      const fileName = `${spec.name}-${themeName}.svg`;
      const filePath = path.join(cardsDir, fileName);
      let svg;
      try {
        svg = await fs.readFile(filePath, 'utf8');
      } catch {
        results.push({
          fileName,
          valid: false,
          errors: ['File missing'],
          bytes: 0,
          keyframeCount: 0,
          width: 0,
          height: 0,
        });
        continue;
      }

      const check = validateSvgString(svg, fileName);
      let width = 0;
      let height = 0;
      try {
        const rendered = await sharp(Buffer.from(svg, 'utf8')).png().toBuffer({ resolveWithObject: true });
        width = rendered.info.width;
        height = rendered.info.height;
        if (width !== spec.width || height !== spec.height) {
          check.errors.push(`Expected ${spec.width}x${spec.height}, rendered ${width}x${height}`);
          check.valid = false;
        }
      } catch (err) {
        check.errors.push(`sharp rasterize failed: ${err instanceof Error ? err.message : String(err)}`);
        check.valid = false;
      }

      results.push({ ...check, width, height });
    }
  }
  return results;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  validateAllCards()
    .then((results) => {
      let failed = 0;
      let totalBytes = 0;
      for (const r of results) {
        totalBytes += r.bytes;
        const status = r.valid ? 'PASS' : 'FAIL';
        const kb = (r.bytes / 1024).toFixed(1).padStart(5);
        console.log(
          `[validate] ${status}  ${r.fileName.padEnd(24)} ${String(r.width).padStart(3)}x${String(r.height).padEnd(3)}  ${kb} KB  ${r.keyframeCount} keyframes`,
        );
        if (!r.valid) {
          failed += 1;
          for (const e of r.errors) {
            console.error(`           -> ${e}`);
          }
        }
      }
      console.log(
        `[validate] Summary: ${results.length - failed}/${results.length} passed (${(totalBytes / 1024).toFixed(1)} KB total).`,
      );
      if (failed > 0) process.exit(1);
    })
    .catch((err) => {
      console.error(`[validate] ERROR: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    });
}
