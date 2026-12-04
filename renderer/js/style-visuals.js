/** Turn a generated style into CSS variables, optional character forms, and a
 * compact portrait preview. Colors are adjusted for readable UI contrast. */

const INK = '#3E2C25';
const WHITE = '#FFFAF0';

function normalizeHex(value, fallback) {
  const text = String(value || '').trim();
  if (!/^#?[0-9a-fA-F]{6}$/.test(text)) return fallback;
  return text.startsWith('#') ? text.toUpperCase() : `#${text.toUpperCase()}`;
}

function hexToRgb(hex) {
  const value = normalizeHex(hex, '#000000').slice(1);
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }) {
  const clamp = (value) => Math.max(0, Math.min(255, Math.round(value)));
  return `#${[r, g, b]
    .map((value) => clamp(value).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

export function mixColor(a, b, ratio = 0.5) {
  const one = hexToRgb(a);
  const two = hexToRgb(b);
  const t = Math.max(0, Math.min(1, ratio));
  return rgbToHex({
    r: one.r * (1 - t) + two.r * t,
    g: one.g * (1 - t) + two.g * t,
    b: one.b * (1 - t) + two.b * t,
  });
}

function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const channel = (value) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (light + 0.05) / (dark + 0.05);
}

export function ensureReadable(color, background = WHITE, min = 4.4) {
  let current = normalizeHex(color, '#7A6A5B');
  for (let i = 0; i < 16 && contrastRatio(current, background) < min; i += 1) {
    current = mixColor(current, '#2A211C', 0.12);
  }
  return current;
}

function soft(color, background, ratio) {
  return mixColor(color, background, ratio);
}

export function styleVars(style) {
  const palette = style?.palette || {};
  const outfit = normalizeHex(palette.outfit, '#7C8967');
  const hair = normalizeHex(palette.hair, '#4A352C');
  const accent = normalizeHex(palette.accent, '#BF674B');
  const glow = normalizeHex(palette.glow, '#E8C47E');
  const paper = normalizeHex(palette.paper, '#F7EBD7');
  const books = normalizeHex(palette.books, '#B56D4F');
  const leaf = normalizeHex(palette.leaf, '#89986D');

  const accentReadable = ensureReadable(accent, '#FFFAF0', 4.4);
  const outfitReadable = ensureReadable(outfit, '#FFFAF0', 4.2);
  const goldReadable = ensureReadable(glow, '#FFFAF0', 2.6);
  return {
    '--char-hair': hair,
    '--char-outfit': outfit,
    '--char-outfit-dark': mixColor(outfit, '#2C241E', 0.35),
    '--char-accent': accent,
    '--char-accent-soft': mixColor(accent, '#FFF4E7', 0.58),
    '--char-accent-dark': mixColor(accent, '#2C211C', 0.28),
    '--char-glow': glow,
    '--char-paper': paper,
    '--char-book1': mixColor(books, '#2C211C', 0.16),
    '--char-book2': mixColor(books, accent, 0.32),
    '--char-book3': mixColor(glow, '#FFF8EB', 0.34),
    '--char-leaf': leaf,
    '--style-accent': accent,
    '--style-accent-soft': mixColor(accent, '#FFF6E9', 0.78),
    '--style-glow': glow,
    '--style-glow-soft': soft(glow, '#FFF8EC', 0.55),
    '--style-paper': soft(paper, '#FFFAF0', 0.55),
    '--style-outfit': outfit,
    '--style-outfit-soft': mixColor(outfit, '#FFF8EC', 0.72),
    '--style-hair': hair,
    '--rust': accentReadable,
    '--rust-deep': mixColor(accentReadable, '#211A17', 0.16),
    '--moss': outfitReadable,
    '--moss-deep': mixColor(outfitReadable, '#211A17', 0.17),
    '--gold': goldReadable,
  };
}

export function applyStyleToUI(appElement, style) {
  if (!appElement || !style) return;
  const vars = styleVars(style);
  for (const [key, value] of Object.entries(vars)) {
    appElement.style.setProperty(key, value);
  }
  appElement.dataset.styled = 'true';
  appElement.dataset.form = style.species || 'human';
  appElement.dataset.accessory = style.accessory || 'leaf';
  appElement.dataset.habitat = style.habitat || 'books';
  appElement.dataset.voice = style.voice || 'gentle';
}

function formMarkup(style) {
  const hair = normalizeHex(style?.palette?.hair, '#4A352C');
  const accent = normalizeHex(style?.palette?.accent, '#BF674B');
  const glow = normalizeHex(style?.palette?.glow, '#E8C47E');
  const form = style?.species || 'human';
  if (form === 'cat') {
    return `<path d="M35 36 29 5 55 21Z" fill="${hair}" stroke="${INK}" stroke-width="2"/><path d="M93 36 99 5 73 21Z" fill="${hair}" stroke="${INK}" stroke-width="2"/><path d="M38 30 35 14 48 23Z" fill="${accent}" opacity=".65"/><path d="M90 30 93 14 80 23Z" fill="${accent}" opacity=".65"/>`;
  }
  if (form === 'deer') {
    return `<path d="M45 25C33 20 31 8 35 2c4 2 5 6 5 10 2-5 6-8 10-8 0 5-3 9-7 12M83 25c12-5 14-17 10-23-4 2-5 6-5 10-2-5-6-8-10-8 0 5 3 9 7 12" fill="none" stroke="#6A5138" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="35" cy="38" rx="10" ry="5" transform="rotate(-32 35 38)" fill="${hair}" stroke="${INK}" stroke-width="1.5"/><ellipse cx="93" cy="38" rx="10" ry="5" transform="rotate(32 93 38)" fill="${hair}" stroke="${INK}" stroke-width="1.5"/>`;
  }
  if (form === 'spirit') {
    return `<ellipse cx="64" cy="11" rx="31" ry="6" fill="none" stroke="${glow}" stroke-width="1.5" opacity=".8"/><path d="M64 2l1.4 4 4 1.4-4 1.4-1.4 4-1.4-4-4-1.4 4-1.4Z" fill="${glow}"/>`;
  }
  return '';
}

function accessoryMarkup(style) {
  const accent = normalizeHex(style?.palette?.accent, '#BF674B');
  const glow = normalizeHex(style?.palette?.glow, '#E8C47E');
  const accessory = style?.accessory || 'leaf';
  if (accessory === 'star') {
    return `<path d="M39 47l2 5.6 6 .5-4.5 3.9 1.4 5.8-4.9-3.2-4.9 3.2 1.4-5.8-4.6-3.9 6-.5Z" fill="${glow}" stroke="${INK}" stroke-width="1"/>`;
  }
  if (accessory === 'flower') {
    return `<circle cx="90" cy="50" r="4" fill="${accent}" stroke="${INK}" stroke-width=".9"/><circle cx="95" cy="46" r="2.6" fill="${glow}" stroke="${INK}" stroke-width=".8"/><circle cx="95" cy="53" r="2.6" fill="#F2D3A8" stroke="${INK}" stroke-width=".8"/>`;
  }
  if (accessory === 'glasses') {
    return `<circle cx="50" cy="76" r="12" fill="none" stroke="${INK}" stroke-width="1.7"/><circle cx="78" cy="76" r="12" fill="none" stroke="${INK}" stroke-width="1.7"/><path d="M62 75c4-2 7-2 11 0M38 75c-3 1-4 3-4 5M90 75c3 1 4 3 4 5" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`;
  }
  if (accessory === 'bell') {
    return `<path d="M53 99c8 5 22 5 30 0" fill="none" stroke="${INK}" stroke-width="1.2" opacity=".7"/><circle cx="68" cy="106" r="4" fill="${glow}" stroke="${INK}" stroke-width="1"/>`;
  }
  if (accessory === 'leaf') {
    return `<path d="M39 48c4-3 8-3 11 0-4 4-8 4-11 0Z" fill="${glow}" stroke="${INK}" stroke-width="1"/>`;
  }
  return '';
}

export function portraitSvg(style) {
  const palette = style?.palette || {};
  const hair = normalizeHex(palette.hair, '#4A352C');
  const outfit = normalizeHex(palette.outfit, '#7C8967');
  const accent = normalizeHex(palette.accent, '#BF674B');
  const glow = normalizeHex(palette.glow, '#E8C47E');
  const paper = normalizeHex(palette.paper, '#F7EBD7');
  const skin = '#F3D1AE';
  const isSleepy = false;
  return `
    <svg class="style-portrait" viewBox="0 0 128 128" role="img" aria-label="风格预览">
      <defs>
        <radialGradient id="portraitGlow" cx="50%" cy="40%" r="60%">
          <stop offset="0" stop-color="${glow}" stop-opacity=".55"/>
          <stop offset="1" stop-color="${paper}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="64" cy="64" r="62" fill="${paper}"/>
      <circle cx="64" cy="60" r="56" fill="url(#portraitGlow)"/>
      <path d="M20 128c2-22 16-33 44-33s42 11 44 33Z" fill="${outfit}" stroke="${INK}" stroke-width="2"/>
      <path d="M46 98c8 4 28 4 36 0l3 8c-12 6-30 6-42 0Z" fill="${accent}" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="64" cy="64" r="35" fill="${hair}" stroke="${INK}" stroke-width="2.2"/>
      <path d="M45 61c0-23 9-33 19-33s19 10 19 33c0 15-8 26-19 26s-19-11-19-26Z" fill="${skin}" stroke="${INK}" stroke-width="1.8"/>
      <path d="M35 56c2-25 13-37 29-37s28 12 29 37c-6-8-12-10-19-6-5-10-14-12-21-6-6-6-14-4-18 12Z" fill="${hair}" stroke="${INK}" stroke-width="1.8"/>
      <ellipse cx="54" cy="70" rx="5.5" ry="7" fill="#FFF9EE" stroke="${INK}" stroke-width="1.5"/>
      <ellipse cx="74" cy="70" rx="5.5" ry="7" fill="#FFF9EE" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="54.5" cy="71" r="3.4" fill="#5D4235"/>
      <circle cx="73.5" cy="71" r="3.4" fill="#5D4235"/>
      <circle cx="53.2" cy="69" r="1.1" fill="#FFF9EE"/>
      <circle cx="72.2" cy="69" r="1.1" fill="#FFF9EE"/>
      <path d="M47 61c3-2 7-2 10 0M71 61c3-2 7-2 10 0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
      <ellipse cx="44" cy="81" rx="6" ry="3.2" fill="#E99780" opacity=".4"/>
      <ellipse cx="84" cy="81" rx="6" ry="3.2" fill="#E99780" opacity=".4"/>
      <path d="M60 83c3 3 6 3 9 0" fill="none" stroke="#6C4038" stroke-width="1.5" stroke-linecap="round"/>
      ${formMarkup(style)}
      ${accessoryMarkup(style)}
    </svg>
  `;
}

export { normalizeHex };
