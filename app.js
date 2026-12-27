(() => {
  'use strict';

  const STORAGE_KEY = 'glyphydoodle:v1';
  const MIN_SIZE = 12;
  const MAX_SIZE = 160;

  const DEFAULT_STATE = {
    text: 'Sphinx of black quartz, judge my vow. 0123456789 — @#$%&?!',
    font: 'Georgia',
    size: 48,
    bold: false,
    italic: false,
    underline: false
  };

  const GENERIC_FONTS = ['system-ui', 'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy'];
  const GENERIC_LABELS = {
    'system-ui': 'System UI (generic)',
    serif: 'Serif (generic)',
    'sans-serif': 'Sans-serif (generic)',
    monospace: 'Monospace (generic)',
    cursive: 'Cursive (generic)',
    fantasy: 'Fantasy (generic)'
  };

  // Common fonts across Windows, macOS, and Linux. The browser can only use
  // the ones that exist on the device.
  const COMMON_FONTS = [
    'American Typewriter', 'Arial', 'Arial Black', 'Avenir', 'Avenir Next', 'Baskerville',
    'Bradley Hand', 'Calibri', 'Cambria', 'Candara', 'Cantarell', 'Chalkboard', 'Chalkduster',
    'Cochin', 'Comic Sans MS', 'Consolas', 'Constantia', 'Copperplate', 'Corbel', 'Courier New',
    'DejaVu Sans', 'DejaVu Sans Mono', 'DejaVu Serif', 'Didot', 'FreeMono', 'FreeSans', 'FreeSerif',
    'Franklin Gothic Medium', 'Futura', 'Gabriola', 'Geneva', 'Georgia', 'Gill Sans', 'Helvetica',
    'Helvetica Neue', 'Herculanum', 'Hoefler Text', 'Impact', 'Liberation Mono', 'Liberation Sans',
    'Liberation Serif', 'Lucida Console', 'Lucida Grande', 'Lucida Sans Unicode', 'Marker Felt',
    'Menlo', 'Monaco', 'Noto Sans', 'Noto Sans Mono', 'Noto Serif', 'Optima', 'Palatino',
    'Palatino Linotype', 'Papyrus', 'Rockwell', 'Segoe Print', 'Segoe Script', 'Segoe UI', 'Skia',
    'Snell Roundhand', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Ubuntu', 'Ubuntu Mono',
    'Verdana', 'Zapfino'
  ];

  // Unicode names for Hangul syllables are built from these jamo tables.
  const HANGUL_L = ['G', 'GG', 'N', 'D', 'DD', 'R', 'M', 'B', 'BB', 'S', 'SS', '', 'J', 'JJ', 'C', 'K', 'T', 'P', 'H'];
  const HANGUL_V = ['A', 'AE', 'YA', 'YAE', 'EO', 'E', 'YEO', 'YE', 'O', 'WA', 'WAE', 'OE', 'YO', 'U', 'WEO', 'WE', 'WI', 'YU', 'EU', 'YI', 'I'];
  const HANGUL_T = ['', 'G', 'GG', 'GS', 'N', 'NJ', 'NH', 'D', 'L', 'LG', 'LM', 'LB', 'LS', 'LT', 'LP', 'LH', 'M', 'B', 'BS', 'S', 'SS', 'NG', 'J', 'C', 'K', 'T', 'P', 'H'];

  // Han characters are named by range, so they are not stored in the JSON file.
  const CJK_RANGES = [
    [0x3400, 0x4DBF],
    [0x4E00, 0x9FFF],
    [0x20000, 0x2A6DF],
    [0x2A700, 0x2EBEF],
    [0x30000, 0x323AF]
  ];
  const CJK_COMPAT_RANGES = [
    [0xF900, 0xFAFF],
    [0x2F800, 0x2FA1F]
  ];

  // Characters that do not show on their own get a visible marker on the card.
  const MARKERS = new Map([
    [0x0020, { glyph: '␣', label: 'space' }],
    [0x00A0, { glyph: '⍽', label: 'no-break space' }],
    [0x0009, { glyph: '⇥', label: 'tab' }],
    [0x000A, { glyph: '↵', label: 'line break' }],
    [0x000D, { glyph: '␍', label: 'return' }],
    [0x00AD, { glyph: '␤', label: 'soft hyphen' }],
    [0x200B, { glyph: '␤', label: 'zero-width space' }],
    [0x200C, { glyph: '◌', label: 'zero-width non-joiner' }],
    [0x200D, { glyph: '◌', label: 'zero-width joiner' }],
    [0x2060, { glyph: '◌', label: 'word joiner' }],
    [0xFEFF, { glyph: '◌', label: 'byte order mark' }]
  ]);

  const fontSelect = document.getElementById('fontSelect');
  const scanFonts = document.getElementById('scanFonts');
  const sizeRange = document.getElementById('sizeRange');
  const sizeOut = document.getElementById('sizeOut');
  const boldBtn = document.getElementById('boldBtn');
  const italicBtn = document.getElementById('italicBtn');
  const underlineBtn = document.getElementById('underlineBtn');
  const openGlyphs = document.getElementById('openGlyphs');
  const glyphCount = document.getElementById('glyphCount');
  const fontNote = document.getElementById('fontNote');
  const sheetMeta = document.getElementById('sheetMeta');
  const sheetStats = document.getElementById('sheetStats');
  const editor = document.getElementById('editor');
  const glyphDialog = document.getElementById('glyphDialog');
  const glyphSubtitle = document.getElementById('glyphSubtitle');
  const glyphGrid = document.getElementById('glyphGrid');
  const dialogFoot = document.getElementById('dialogFoot');
  const closeGlyphs = document.getElementById('closeGlyphs');

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  // ---------- Unicode names ----------

  let unicodeNames = null;
  const namesReady = fetch('unicode-names.json')
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      if (data && typeof data === 'object') unicodeNames = data;
    })
    .catch(() => {
      unicodeNames = null;
    });

  function getUnicodeName(cp) {
    const hex = cp.toString(16).toUpperCase();

    if (cp >= 0xAC00 && cp <= 0xD7A3) {
      const offset = cp - 0xAC00;
      const lead = HANGUL_L[Math.floor(offset / 588)];
      const vowel = HANGUL_V[Math.floor((offset % 588) / 28)];
      const tail = HANGUL_T[offset % 28];
      return `HANGUL SYLLABLE ${lead}${vowel}${tail}`;
    }

    for (const [start, end] of CJK_RANGES) {
      if (cp >= start && cp <= end) return `CJK UNIFIED IDEOGRAPH-${hex}`;
    }
    for (const [start, end] of CJK_COMPAT_RANGES) {
      if (cp >= start && cp <= end) return `CJK COMPATIBILITY IDEOGRAPH-${hex}`;
    }

    if (unicodeNames && Object.prototype.hasOwnProperty.call(unicodeNames, hex)) {
      return unicodeNames[hex];
    }

    if ((cp >= 0xE000 && cp <= 0xF8FF) || (cp >= 0xF0000 && cp <= 0xFFFFD) || (cp >= 0x100000 && cp <= 0x10FFFD)) {
      return 'PRIVATE USE CHARACTER';
    }
    if (cp >= 0xD800 && cp <= 0xDFFF) return 'SURROGATE';
    if (!unicodeNames) return 'NAME TABLE NOT LOADED';
    return 'UNASSIGNED OR UNNAMED';
  }

  // ---------- State and storage ----------

  function loadState() {
    const loaded = { ...DEFAULT_STATE };
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch {
      saved = null;
    }
    if (saved && typeof saved === 'object') {
      if (typeof saved.text === 'string') loaded.text = saved.text.slice(0, 100000);
      if (typeof saved.font === 'string' && saved.font.trim()) loaded.font = saved.font;
      if (Number.isFinite(saved.size)) loaded.size = clamp(Math.round(saved.size), MIN_SIZE, MAX_SIZE);
      if (typeof saved.bold === 'boolean') loaded.bold = saved.bold;
      if (typeof saved.italic === 'boolean') loaded.italic = saved.italic;
      if (typeof saved.underline === 'boolean') loaded.underline = saved.underline;
    }
    return loaded;
  }

  const state = loadState();
  let installedFamilies = [];
  let saveTimer = 0;

  function readEditorText() {
    return editor.value.replace(/\r\n?/g, '\n');
  }

  function queueSave() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveNow, 200);
  }

  function saveNow() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        text: readEditorText(),
        font: state.font,
        size: state.size,
        bold: state.bold,
        italic: state.italic,
        underline: state.underline
      }));
    } catch {
      // Storage can be blocked or full. The tester still works without it.
    }
  }

  // ---------- Font stack helpers ----------

  function escapeForCss(value) {
    return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }

  function resolveStack(family) {
    if (GENERIC_FONTS.includes(family)) return family;

    let generic = 'sans-serif';
    if (/mono|courier|consolas|menlo|monaco|console|code|fixed|terminal/i.test(family)) {
      generic = 'monospace';
    } else if (/cursive|script|hand|brush|marker|chalk|comic|papyrus|zapfino|snell|gabriola|fraktur|blackletter/i.test(family)) {
      generic = 'cursive';
    } else if (/(serif|georgia|times|cambria|palatino|garamond|baskerville|didot|bodoni|cochin|constantia|book|roman|antiqua|rockwell|typewriter|slab|minion|iowan|hoefler|charter)/i.test(family) && !/sans/i.test(family)) {
      generic = 'serif';
    }

    return `'${escapeForCss(family)}', ${generic}`;
  }

  function prettyFontName(family) {
    if (family === 'system-ui') return 'System UI';
    if (GENERIC_FONTS.includes(family)) return family.charAt(0).toUpperCase() + family.slice(1);
    return family;
  }

  function styleSuffix() {
    const parts = [];
    if (state.bold) parts.push('Bold');
    if (state.italic) parts.push('Italic');
    if (state.underline) parts.push('Underline');
    return parts.length ? ` · ${parts.join(' · ')}` : '';
  }

  // ---------- Font list ----------

  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  const DETECT_SAMPLE = 'mmmmmmmmmmlliWW@#';
  const DETECT_BASES = ['monospace', 'serif', 'sans-serif'];

  function isFontAvailable(family) {
    if (!measureCtx) return false;
    const quoted = `'${escapeForCss(family)}'`;
    for (const base of DETECT_BASES) {
      measureCtx.font = `72px ${base}`;
      const baseWidth = measureCtx.measureText(DETECT_SAMPLE).width;
      measureCtx.font = `72px ${quoted}, ${base}`;
      const testWidth = measureCtx.measureText(DETECT_SAMPLE).width;
      if (Math.abs(baseWidth - testWidth) > 0.1) return true;
    }
    return false;
  }

  function addFontGroup(label, entries) {
    if (!entries.length) return;
    const group = document.createElement('optgroup');
    group.label = label;
    for (const [text, value] of entries) {
      const option = document.createElement('option');
      option.textContent = text;
      option.value = value;
      group.append(option);
    }
    fontSelect.append(group);
  }

  function populateFontSelect() {
    const current = state.font;
    const groups = [];

    if (installedFamilies.length) {
      groups.push(['Installed on this device', installedFamilies.map((family) => [family, family])]);
    } else {
      const detected = COMMON_FONTS.filter(isFontAvailable);
      const detectedSet = new Set(detected);
      if (detected.length) groups.push(['Found on this device', detected.map((family) => [family, family])]);
      const others = COMMON_FONTS.filter((family) => !detectedSet.has(family));
      if (others.length) groups.push([detected.length ? 'Other common fonts' : 'Common fonts', others.map((family) => [family, family])]);
    }

    const known = new Set(groups.flatMap(([, entries]) => entries.map(([, value]) => value)));
    if (current && !known.has(current) && !GENERIC_FONTS.includes(current)) {
      groups.push(['Current font', [[current, current]]]);
    }
    groups.push(['Generic families', GENERIC_FONTS.map((generic) => [GENERIC_LABELS[generic], generic])]);

    fontSelect.replaceChildren();
    for (const [label, entries] of groups) addFontGroup(label, entries);
    fontSelect.value = current;
  }

  async function scanInstalledFonts() {
    if (typeof window.queryLocalFonts !== 'function') return;
    scanFonts.disabled = true;
    fontNote.textContent = 'Looking for fonts on this device…';
    try {
      const fonts = await window.queryLocalFonts();
      const families = [...new Set(fonts.map((font) => font.family).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      installedFamilies = families;
      populateFontSelect();
      fontNote.textContent = families.length
        ? `Found ${families.length} font families on this device.`
        : 'This browser reported no installed fonts.';
    } catch (error) {
      if (error && (error.name === 'NotAllowedError' || error.name === 'SecurityError')) {
        fontNote.textContent = 'Font access was denied. Allow it in the address bar, then try again.';
      } else {
        fontNote.textContent = 'Could not read the installed fonts in this browser.';
      }
    } finally {
      scanFonts.disabled = false;
    }
  }

  // ---------- Specimen ----------

  function applySpecimenStyles() {
    editor.style.fontFamily = resolveStack(state.font);
    editor.style.fontSize = `${state.size}px`;
    editor.style.fontWeight = state.bold ? '700' : '400';
    editor.style.fontStyle = state.italic ? 'italic' : 'normal';
    editor.style.textDecoration = state.underline ? 'underline' : 'none';
    sheetMeta.textContent = `${prettyFontName(state.font)} · ${state.size} px${styleSuffix()}`;
    boldBtn.setAttribute('aria-pressed', String(state.bold));
    italicBtn.setAttribute('aria-pressed', String(state.italic));
    underlineBtn.setAttribute('aria-pressed', String(state.underline));
    sizeRange.value = String(state.size);
    sizeOut.textContent = `${state.size} px`;
  }

  function uniqueCodePoints(text) {
    const seen = new Map();
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      if (!seen.has(cp)) seen.set(cp, ch);
    }
    return seen;
  }

  function updateCounts(text) {
    const unique = uniqueCodePoints(text).size;
    const total = [...text].length;
    glyphCount.textContent = String(unique);
    sheetStats.textContent = `${total} character${total === 1 ? '' : 's'} · ${unique} unique glyph${unique === 1 ? '' : 's'}`;
  }

  function updateFromEditor() {
    updateCounts(readEditorText());
    queueSave();
  }

  // ---------- Glyph cards ----------

  function glyphDisplay(cp, ch) {
    if (MARKERS.has(cp)) return { ...MARKERS.get(cp), special: true };
    if (cp < 0x20 || (cp >= 0x7F && cp <= 0x9F)) return { glyph: '⌧', label: 'control', special: true };
    if (/\s/u.test(ch) || /\p{Cf}/u.test(ch)) return { glyph: '◌', label: 'invisible', special: true };
    return { glyph: ch, label: '', special: false };
  }

  function collectGlyphs(text) {
    const entries = [];
    for (const [cp, ch] of uniqueCodePoints(text)) {
      const display = glyphDisplay(cp, ch);
      entries.push({
        cp,
        glyph: display.glyph,
        special: display.special,
        label: display.label,
        name: getUnicodeName(cp)
      });
    }
    return entries;
  }

  function buildGlyphCard(entry) {
    const card = document.createElement('article');
    card.className = 'glyph-card';

    const face = document.createElement('div');
    face.className = 'glyph-face';

    if (entry.special) {
      const marker = document.createElement('span');
      marker.className = 'glyph-marker';
      marker.textContent = entry.glyph;
      marker.setAttribute('aria-hidden', 'true');
      face.append(marker);
      if (entry.label) {
        const tag = document.createElement('span');
        tag.className = 'glyph-tag';
        tag.textContent = entry.label;
        face.append(tag);
      }
      face.setAttribute('role', 'img');
      face.setAttribute('aria-label', `${entry.label || 'invisible'} character`);
    } else {
      const glyph = document.createElement('span');
      glyph.className = 'glyph-char';
      glyph.textContent = entry.glyph;
      face.append(glyph);
    }

    const meta = document.createElement('div');
    meta.className = 'glyph-meta';

    const code = document.createElement('span');
    code.className = 'glyph-code';
    code.textContent = `U+${entry.cp.toString(16).toUpperCase().padStart(4, '0')}`;

    const name = document.createElement('span');
    name.className = 'glyph-name';
    name.textContent = entry.name;

    meta.append(code, name);
    card.append(face, meta);
    return card;
  }

  function applyDialogSpecimen() {
    glyphDialog.style.setProperty('--specimen-font', resolveStack(state.font));
    glyphDialog.style.setProperty('--specimen-size', `${clamp(state.size, 36, 64)}px`);
    glyphDialog.style.setProperty('--specimen-weight', state.bold ? '700' : '400');
    glyphDialog.style.setProperty('--specimen-style', state.italic ? 'italic' : 'normal');
    glyphDialog.style.setProperty('--specimen-underline', state.underline ? 'underline' : 'none');
  }

  function renderGlyphPanel() {
    const entries = collectGlyphs(readEditorText());
    applyDialogSpecimen();
    glyphGrid.replaceChildren();

    if (entries.length === 0) {
      glyphSubtitle.textContent = 'No glyphs yet.';

      const empty = document.createElement('div');
      empty.className = 'glyph-empty';

      const art = document.createElement('span');
      art.className = 'glyph-empty-art';
      art.textContent = 'Aa';
      art.setAttribute('aria-hidden', 'true');

      const hint = document.createElement('p');
      hint.textContent = 'Your glyphs will appear here. Close this panel, type some text in the specimen box, then press Glyphydoodle again.';

      empty.append(art, hint);
      glyphGrid.append(empty);
    } else {
      glyphSubtitle.textContent = `${entries.length} unique glyph${entries.length === 1 ? '' : 's'} in your text, in order of first use.`;
      const fragment = document.createDocumentFragment();
      for (const entry of entries) fragment.append(buildGlyphCard(entry));
      glyphGrid.append(fragment);
    }

    const namesNote = unicodeNames
      ? 'Unicode names: Unicode 15.0.'
      : 'Unicode name table not loaded: names are limited. Open the site from a web server.';
    dialogFoot.textContent = `Glyphs in ${prettyFontName(state.font)}${styleSuffix()}. ${namesNote}`;
  }

  // ---------- Events ----------

  fontSelect.addEventListener('change', () => {
    state.font = fontSelect.value;
    applySpecimenStyles();
    queueSave();
  });

  sizeRange.addEventListener('input', () => {
    state.size = clamp(Number(sizeRange.value) || DEFAULT_STATE.size, MIN_SIZE, MAX_SIZE);
    applySpecimenStyles();
    queueSave();
  });

  function bindToggle(button, key) {
    button.addEventListener('click', () => {
      state[key] = !state[key];
      applySpecimenStyles();
      queueSave();
    });
  }
  bindToggle(boldBtn, 'bold');
  bindToggle(italicBtn, 'italic');
  bindToggle(underlineBtn, 'underline');

  scanFonts.addEventListener('click', () => {
    scanInstalledFonts();
  });

  editor.addEventListener('input', updateFromEditor);

  openGlyphs.addEventListener('click', async () => {
    await namesReady;
    renderGlyphPanel();
    if (typeof glyphDialog.showModal === 'function') {
      if (!glyphDialog.open) glyphDialog.showModal();
    } else {
      glyphDialog.setAttribute('open', '');
    }
  });

  function closeGlyphPanel() {
    if (typeof glyphDialog.close === 'function') glyphDialog.close();
    else glyphDialog.removeAttribute('open');
  }

  closeGlyphs.addEventListener('click', closeGlyphPanel);
  glyphDialog.addEventListener('click', (event) => {
    if (event.target === glyphDialog) closeGlyphPanel();
  });

  window.addEventListener('pagehide', saveNow);

  // ---------- Start ----------

  const canScanFonts = typeof window.queryLocalFonts === 'function';
  if (canScanFonts) {
    scanFonts.hidden = false;
    fontNote.textContent = 'This browser can list its fonts. Press “Scan installed fonts” to add every font on this device.';
  } else {
    fontNote.textContent = 'This browser hides installed fonts, so the list shows common fonts. Use Chrome or Edge on a computer to scan every installed font.';
  }

  editor.value = state.text;
  populateFontSelect();
  applySpecimenStyles();
  updateFromEditor();
})();
