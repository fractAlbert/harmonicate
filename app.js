(() => {
  "use strict";

  /* ---------- Harmonica layout (Richter tuning, any key) ---------- */
  // Layout below is for a C harp; other keys are a semitone offset from it.
  const BASE_BLOW = ["C4", "E4", "G4", "C5", "E5", "G5", "C6", "E6", "G6", "C7"];
  const BASE_DRAW = ["D4", "G4", "B4", "D5", "F5", "A5", "B5", "D6", "F6", "A6"];
  const ARROW = { blow: "↑", draw: "↓" };
  // Standard harps: G, Ab, A, Bb, B are the "low" keys (octave below).
  const KEY_OFFSET = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, "F#": 6, G: -5, Ab: -4, A: -3, Bb: -2, B: -1 };
  const FLAT_KEYS = new Set(["F", "Bb", "Eb", "Ab", "Db"]);
  let harpKey = "C";

  const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const LETTER_IDX = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
  const parsePitch = (p) => {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(p);
    if (!m) throw new Error("Bad pitch: " + p);
    return { letter: m[1], acc: m[2], oct: +m[3] };
  };
  const midiOf = (p) => {
    const { letter, acc, oct } = parsePitch(p);
    return LETTER[letter] + (acc === "#" ? 1 : acc === "b" ? -1 : 0) + 12 * (oct + 1);
  };
  const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const nameOf = (midi, flats) => (flats ? FLAT_NAMES : SHARP_NAMES)[midi % 12] + (Math.floor(midi / 12) - 1);
  const freqOfMidi = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const midiAt = (hole, dir, key = harpKey) =>
    midiOf((dir === "blow" ? BASE_BLOW : BASE_DRAW)[hole - 1]) + KEY_OFFSET[key];
  const pitchAt = (hole, dir, key = harpKey) => nameOf(midiAt(hole, dir, key), FLAT_KEYS.has(key));
  // Which hole/direction plays this MIDI note on a harp in `key`? (blow preferred on duplicates)
  function findMidi(midi, key) {
    for (const dir of ["blow", "draw"])
      for (let h = 1; h <= 10; h++) if (midiAt(h, dir, key) === midi) return { hole: h, dir };
    return null;
  }

  // Half-step bends: draw bends on holes 1-6, blow bends on holes 7-10.
  const BEND_MAX = { blow: { 7: 1, 8: 1, 9: 1, 10: 1 }, draw: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 } };
  const canBend = (hole, dir) => !!BEND_MAX[dir][hole];
  // Like findMidi, but falls back to a half-step bend if no plain note matches.
  function findNote(midi, key) {
    const plain = findMidi(midi, key);
    if (plain) return { ...plain, bend: 0 };
    for (const dir of ["blow", "draw"])
      for (let h = 1; h <= 10; h++)
        if (canBend(h, dir) && midiAt(h, dir, key) - 1 === midi) return { hole: h, dir, bend: 1 };
    return null;
  }

  /* ---------- Audio ---------- */
  let ctx = null, master = null;
  function audio() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function startTone(freq) {
    const c = audio(), t = c.currentTime;
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.4, t + 0.04);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = Math.min(freq * 5, 5000);
    lp.Q.value = 0.8;
    // Two slightly detuned reeds give the characteristic beating buzz.
    const a = c.createOscillator(), b = c.createOscillator();
    a.type = "sawtooth"; b.type = "square";
    a.frequency.value = freq; b.frequency.value = freq * 1.004;
    const bg = c.createGain(); bg.gain.value = 0.35;
    a.connect(lp); b.connect(bg); bg.connect(lp);
    lp.connect(out); out.connect(master);
    a.start(t); b.start(t);
    return {
      stop() {
        const n = c.currentTime;
        out.gain.cancelScheduledValues(n);
        out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), n);
        out.gain.exponentialRampToValueAtTime(0.0001, n + 0.1);
        a.stop(n + 0.12); b.stop(n + 0.12);
      },
    };
  }

  /* ---------- Harmonica UI ---------- */
  const $ = (id) => document.getElementById(id);
  const padEls = {}; // "3blow" -> button
  const slotEls = {}; // hole number -> svg rect
  const voices = {}; // "3blow" -> voice

  function buildPads() {
    const wrap = $("buttons");
    wrap.innerHTML = "";
    Object.keys(padEls).forEach((k) => delete padEls[k]);
    for (let h = 1; h <= 10; h++) {
      const col = document.createElement("div");
      col.className = "hole-col";
      col.dataset.hole = h;
      for (const dir of ["blow", "draw"]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `pad ${dir}`;
        btn.dataset.hole = h;
        btn.setAttribute("aria-label", `Hole ${h} ${dir}`);
        btn.innerHTML = `<span class="arrow">${ARROW[dir]}</span><span class="nm">${pitchAt(h, dir)}</span>`;
        btn.addEventListener("pointerdown", (e) => { e.preventDefault(); press(h, dir); });
        for (const ev of ["pointerup", "pointerleave", "pointercancel"]) {
          btn.addEventListener(ev, () => release(h, dir));
        }
        btn.addEventListener("keydown", (e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); press(h, dir); }
        });
        btn.addEventListener("keyup", (e) => {
          if (e.key === " " || e.key === "Enter") release(h, dir);
        });
        padEls[h + dir] = btn;
        col.appendChild(btn);
      }
      wrap.appendChild(col);
    }
    refreshPads();
  }

  function buildHarmonica() {
    let s = `<svg viewBox="0 0 1000 250" role="img" aria-label="10-hole harmonica">
      <defs>
        <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f4f6f8"/><stop offset=".45" stop-color="#c3c9cf"/>
          <stop offset=".55" stop-color="#aab1b8"/><stop offset="1" stop-color="#dfe3e7"/>
        </linearGradient>
      </defs>
      <rect x="14" y="14" width="972" height="222" rx="26" fill="#8f979e"/>
      <rect x="20" y="10" width="960" height="84" rx="22" fill="url(#metal)" stroke="#7b838a"/>
      <rect x="20" y="156" width="960" height="84" rx="22" fill="url(#metal)" stroke="#7b838a"/>
      <rect x="20" y="86" width="960" height="76" fill="#3a2a1f"/>
      <text x="500" y="40" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="22" fill="#4b535a">Harmonicate &middot; Key of ${harpKey}</text>`;
    for (let h = 1; h <= 10; h++) {
      const cx = 60 + 88 * (h - 1) + 44;
      s += `<text x="${cx}" y="76" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="700" font-size="24" fill="#2e353b">${h}</text>`;
      s += `<rect class="slot" data-h="${h}" x="${cx - 34}" y="104" width="68" height="40" rx="6" fill="#0d0a08"/>`;
      s += `<rect x="${cx - 30}" y="118" width="60" height="4" rx="2" fill="#b79a5a" opacity=".55"/>`;
      s += `<text x="${cx}" y="196" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="700" font-size="17" fill="#1f6feb">&uarr; ${pitchAt(h, "blow").replace(/-?\d/, "")}</text>`;
      s += `<text x="${cx}" y="223" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="700" font-size="17" fill="#c2410c">&darr; ${pitchAt(h, "draw").replace(/-?\d/, "")}</text>`;
    }
    s += `</svg>`;
    $("harmonica").innerHTML = s;
    document.querySelectorAll(".slot").forEach((el) => (slotEls[el.dataset.h] = el));
  }

  /* ---------- Playing notes ---------- */
  function startVoice(h, dir, bend = 0) {
    const key = h + dir;
    if (voices[key]) return;
    const other = h + (dir === "blow" ? "draw" : "blow");
    if (voices[other]) stopVoice(h, dir === "blow" ? "draw" : "blow");
    voices[key] = startTone(freqOfMidi(midiAt(h, dir) - bend));
    padEls[key].classList.add("on");
    slotEls[h].classList.add("on");
  }
  function stopVoice(h, dir) {
    const key = h + dir;
    if (!voices[key]) return;
    voices[key].stop();
    delete voices[key];
    padEls[key].classList.remove("on");
    if (!voices[h + "blow"] && !voices[h + "draw"]) slotEls[h].classList.remove("on");
  }
  // Bend mode: the Bend button (latched) or holding Shift lowers bendable pads by a half step.
  let bendToggle = false, shiftDown = false, bendHeld = false;
  const bendActive = () => bendToggle || shiftDown || bendHeld;
  function refreshPads() {
    for (let h = 1; h <= 10; h++)
      for (const dir of ["blow", "draw"]) {
        const p = padEls[h + dir];
        if (!p) continue;
        const bent = bendActive() && canBend(h, dir);
        p.classList.toggle("bent", bent);
        p.querySelector(".nm").textContent = nameOf(midiAt(h, dir) - (bent ? 1 : 0), FLAT_KEYS.has(harpKey));
      }
    $("bend").classList.toggle("on", bendActive());
  }
  function setBend(t, s, h) {
    if (t !== undefined) bendToggle = t;
    if (s !== undefined) shiftDown = s;
    if (h !== undefined) bendHeld = h;
    refreshPads();
  }

  function press(h, dir) {
    if (voices[h + dir]) return;
    const bend = bendActive() && canBend(h, dir) ? 1 : 0;
    startVoice(h, dir, bend);
    if (!listening) check(h, dir, bend);
  }
  function release(h, dir) { stopVoice(h, dir); }

  // Keyboard (by physical key, so Shift doesn't change which hole a key means)
  const KEYS = {};
  "1234567890".split("").forEach((k, i) => (KEYS[k === "0" ? "Digit0" : "Digit" + k] = [i + 1, "blow"]));
  "QWERTYUIOP".split("").forEach((k, i) => (KEYS["Key" + k] = [i + 1, "draw"]));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Shift") { setBend(undefined, true); return; }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(SELECT|INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
    const m = KEYS[e.code];
    if (m) { e.preventDefault(); press(m[0], m[1]); }
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "Shift") { setBend(undefined, false); return; }
    const m = KEYS[e.code];
    if (m) release(m[0], m[1]);
  });
  window.addEventListener("blur", () => Object.keys(voices).forEach((k) => stopVoice(+k.match(/\d+/)[0], k.replace(/\d+/, ""))));

  /* ---------- Songs ---------- */
  // Pick the best harp for a melody: every note must be playable without bends, then prefer
  // 1st position (song's tonic = harp key) or 2nd/"cross" position, and notes in the middle holes.
  function pickKey(midis) {
    const tonicPc = midis[midis.length - 1] % 12; // songs usually end on the tonic
    let best = null, bestScore = -Infinity;
    for (const key of Object.keys(KEY_OFFSET)) {
      const found = midis.map((m) => findMidi(m, key));
      if (found.some((f) => !f)) continue;
      const harpPc = (KEY_OFFSET[key] + 120) % 12;
      let score = 0;
      if (tonicPc === harpPc) score += 4;               // 1st position
      else if (tonicPc === (harpPc + 7) % 12) score += 3; // 2nd position
      score -= found.reduce((s, f) => s + Math.abs(f.hole - 5.5), 0) / found.length * 0.5;
      if (key === "C") score += 0.1;                    // tie-break toward the most common harp
      if (score > bestScore) { bestScore = score; best = key; }
    }
    return best;
  }

  // Tokens: "E5/1" (pitch, for the song's own harp) or "4/1" (blow 4) / "-4/1" (draw 4).
  // Internally everything becomes hole + direction, so the tab is the same in any key.
  function parseSong(def) {
    const notes = [];
    let t = 0;
    const toks = def.notes.trim().split(/\s+/);
    const pitched = toks.map((t) => t.split("/")[0]).filter((w) => !/^-?\d+'?$/.test(w) && w !== "R");
    const auto = !def.harp && pitched.length > 0;
    const songKey = def.harp || (auto ? pickKey(pitched.map(midiOf)) : "C");
    if (!songKey) throw new Error(`${def.title}: no standard diatonic harmonica key can play every note (needs bends or a chromatic).`);
    let tiedFromPrev = false;
    toks.forEach((rawTok) => {
      // A trailing "~" ties this note to the next one (same pitch, held without re-attacking).
      const tieNext = rawTok.endsWith("~");
      const tok = tieNext ? rawTok.slice(0, -1) : rawTok;
      const [what, b] = tok.split("/");
      const beats = b === undefined ? 1 : parseFloat(b); // tab without a length = one beat
      if (what === "R") { // rest
        notes.push({ beats, start: t, rest: true, ok: true });
        tiedFromPrev = false;
        t += beats;
        return;
      }
      let hole, dir, bend = 0;
      if (/^-?\d+'?$/.test(what)) { // tab: "6", "-6" (draw), "10'" (bent a half step down)
        bend = what.endsWith("'") ? 1 : 0;
        const num = what.replace("'", "");
        hole = Math.abs(+num); dir = num.startsWith("-") ? "draw" : "blow";
        if (hole < 1 || hole > 10) throw new Error(`${def.title}: bad hole ${what}`);
        if (bend && !canBend(hole, dir)) throw new Error(`${def.title}: ${what} can't be bent`);
      } else {
        const m = findNote(midiOf(what), songKey);
        if (!m) throw new Error(`${def.title}: ${what} is not playable on a ${songKey} harmonica`);
        ({ hole, dir, bend } = m);
      }
      // The song is stored as fixed pitches; hole/dir/bend are recomputed for whichever harp is selected.
      notes.push({ beats, start: t, hole, dir, bend, midi: midiAt(hole, dir, songKey) - bend, cont: tiedFromPrev });
      tiedFromPrev = tieNext;
      t += beats;
    });
    return { ...def, harp: songKey, autoKey: auto, parsed: notes, totalBeats: t };
  }

  // Work out which hole/direction plays each note on a harp in `key`.
  function assign(s, key) {
    s.missing = 0;
    s.parsed.forEach((n) => {
      if (n.rest) return;
      const f = findNote(n.midi, key);
      n.ok = !!f;
      if (f) { n.hole = f.hole; n.dir = f.dir; n.bend = f.bend; } else s.missing++;
    });
  }
  const songs = SONGS.map(parseSong);

  /* ---------- Sheet music rendering ---------- */
  const SP = 10;            // staff space
  const STAFF_TOP = 60;     // y of top staff line (room for high ledger lines)
  const ROW_H = 212;
  const CLEF_W = 78, MARGIN = 10;
  // On phones the sheet is drawn narrower (fewer bars per row) so the text stays readable.
  const phone = window.matchMedia ? window.matchMedia("(max-width: 640px)") : { matches: false };
  const sheetW = () => (phone.matches ? 460 : 900);
  const beatW = () => (phone.matches ? 44 : 50);

  const stepOf = (pitch) => {
    // diatonic steps above E4 (bottom staff line)
    const { letter, oct } = parsePitch(pitch);
    return oct * 7 + LETTER_IDX[letter] - (4 * 7 + 2);
  };

  // A pickup (anacrusis) is a short opening bar: shift every note so bars line up.
  const pickupOffset = (s) => (s.pickup ? s.beatsPerBar - s.pickup : 0);

  function layoutRows(song) {
    const bpb = song.beatsPerBar;
    const minMw = bpb * beatW();
    const nBars = Math.ceil((song.totalBeats + pickupOffset(song)) / bpb - 1e-9);
    const perRow = Math.max(1, Math.floor((sheetW() - CLEF_W - MARGIN) / minMw));
    const mw = (sheetW() - CLEF_W - MARGIN) / perRow; // stretch bars to fill the row
    const rows = [];
    for (let m = 0; m < nBars; m += perRow) rows.push([m, Math.min(nBars, m + perRow)]);
    return { rows, mw, perRow };
  }

  function restSvg(n, i, x, bottomY) {
    const midY = STAFF_TOP + 2 * SP;
    let g = `<g class="n" data-i="${i}">`;
    g += `<rect class="hl" x="${x - 18}" y="${STAFF_TOP - 22}" width="36" height="${bottomY - STAFF_TOP + 130}" rx="6"/>`;
    g += `<g class="glyph">`;
    if (n.beats >= 4) g += `<rect class="head" x="${x - 8}" y="${STAFF_TOP + SP}" width="16" height="5"/>`;       // whole rest hangs
    else if (n.beats >= 2) g += `<rect class="head" x="${x - 8}" y="${midY - 5}" width="16" height="5"/>`;        // half rest sits
    else g += `<text class="clef" x="${x}" y="${midY + 8}" font-size="30" text-anchor="middle" font-family="'Noto Music','Segoe UI Symbol',serif">\u{1D13D}</text>`;
    g += `</g></g>`;
    return { svg: g, y: midY };
  }

  function noteSvg(n, i, x, bottomY, tabDy = 0) {
    if (n.rest) return restSvg(n, i, x, bottomY);
    // Harmonica music is conventionally written an octave below where it sounds (treble clef "8").
    const pitch = nameOf(n.midi - 12, FLAT_KEYS.has(song.harp));
    const acc = parsePitch(pitch).acc;
    const step = stepOf(pitch);
    const y = bottomY - step * (SP / 2);
    let g = `<g class="n" data-i="${i}">`;
    g += `<rect class="hl" x="${x - 18}" y="${STAFF_TOP - 22}" width="36" height="${bottomY - STAFF_TOP + 130}" rx="6"/>`;
    g += `<g class="glyph">`;
    // ledger lines
    for (let s = -2; s >= step; s -= 2) { const ly = bottomY - s * (SP / 2); g += `<line class="ledger" x1="${x - 11}" x2="${x + 11}" y1="${ly}" y2="${ly}"/>`; }
    for (let s = 10; s <= step; s += 2) { const ly = bottomY - s * (SP / 2); g += `<line class="ledger" x1="${x - 11}" x2="${x + 11}" y1="${ly}" y2="${ly}"/>`; }
    if (acc) g += `<text class="acc" x="${x - 20}" y="${y + 6}" font-size="20" text-anchor="middle" font-family="'Segoe UI Symbol','Noto Music',serif">${acc === "#" ? "♯" : "♭"}</text>`;
    const open = n.beats >= 2;
    g += `<ellipse class="head${open ? " open" : ""}" cx="${x}" cy="${y}" rx="6.4" ry="4.8" transform="rotate(-20 ${x} ${y})"/>`;
    if (n.beats < 4) {
      const up = step < 4;
      const sx = up ? x + 5.8 : x - 5.8;
      const ey = up ? y - 33 : y + 33;
      g += `<line class="stem" x1="${sx}" x2="${sx}" y1="${y}" y2="${ey}"/>`;
      // one flag for eighths, two for sixteenths
      for (let f = 0; f < (n.beats <= 0.25 ? 2 : n.beats <= 0.75 && n.beats !== 1 ? 1 : 0); f++) {
        const o = f * 7;
        g += up
          ? `<path class="flag" d="M${sx} ${ey + o} c2 9 12 12 9 24"/>`
          : `<path class="flag" d="M${sx} ${ey - o} c2 -9 12 -12 9 -24"/>`;
      }
    }
    if (n.beats === 1.5 || n.beats === 3 || n.beats === 0.75) {
      const dy = step % 2 === 0 ? y - SP / 2 : y; // keep dot in a space, not on a line
      g += `<circle class="dot" cx="${x + 12}" cy="${dy}" r="2.2"/>`;
    }
    g += `</g>`;
    g += n.cont
      ? `<text class="tab nope" x="${x}" y="${bottomY + 80 + tabDy}">⁀</text>` // tied: hold, don't re-attack
      : n.ok
        ? `<text class="tab ${n.dir}" x="${x}" y="${bottomY + 80 + tabDy}">${n.hole}${ARROW[n.dir]}</text>` +
          (n.bend ? `<ellipse class="bendring ${n.dir}" cx="${x}" cy="${bottomY + 74 + tabDy}" rx="19" ry="14"/>` : "") // circled = bent
        : `<text class="tab nope" x="${x}" y="${bottomY + 80 + tabDy}">✗</text>`;
    g += `</g>`;
    return { svg: g, y };
  }

  function renderSheet(song) {
    const bpb = song.beatsPerBar;
    const { rows, mw } = layoutRows(song);
    const off = pickupOffset(song);
    const bottomY = STAFF_TOP + 4 * SP;
    let svg = `<svg viewBox="0 0 ${sheetW()} ${rows.length * ROW_H}" role="img" aria-label="Sheet music for ${song.title}">`;
    rows.forEach(([m0, m1], r) => {
      const oy = r * ROW_H;
      svg += `<g transform="translate(0 ${oy})">`;
      const x0 = MARGIN, x1 = CLEF_W + (m1 - m0) * mw;
      svg += `<g class="staff">`;
      for (let l = 0; l < 5; l++) svg += `<line x1="${x0}" x2="${x1}" y1="${STAFF_TOP + l * SP}" y2="${STAFF_TOP + l * SP}"/>`;
      svg += `</g>`;
      svg += `<line class="bar" x1="${x0}" x2="${x0}" y1="${STAFF_TOP}" y2="${bottomY}"/>`;
      svg += `<text class="clef" x="${x0 + 4}" y="${bottomY + 6}" font-size="${SP * 6.4}" font-family="'Noto Music','Segoe UI Symbol','Apple Symbols','Bravura Text',serif">\u{1D11E}</text>`;
      if (r === 0) {
        svg += `<text class="ts" x="${x0 + 52}" y="${STAFF_TOP + 2 * SP - 1}" font-size="24" font-weight="700" font-family="Georgia, serif" text-anchor="middle">${bpb}</text>`;
        svg += `<text class="ts" x="${x0 + 52}" y="${STAFF_TOP + 4 * SP - 1}" font-size="24" font-weight="700" font-family="Georgia, serif" text-anchor="middle">4</text>`;
      }
      for (let m = m0; m < m1; m++) {
        const mx = CLEF_W + (m - m0) * mw;
        const end = mx + mw;
        const last = m === Math.ceil((song.totalBeats + off) / bpb - 1e-9) - 1;
        svg += `<line class="bar" x1="${end}" x2="${end}" y1="${STAFF_TOP}" y2="${bottomY}"/>`;
        if (last) svg += `<line class="bar" stroke-width="4" x1="${end - 3}" x2="${end - 3}" y1="${STAFF_TOP}" y2="${bottomY}"/>`;
      }
      svg += `<text class="ts" x="${x0 + 21}" y="${bottomY + 32}" font-size="13" font-weight="700" font-family="Georgia, serif" text-anchor="middle">8</text>`;
      const pos = {};
      let lastTabX = -999, lastDy = 0; // stagger tab numbers that would overlap
      song.parsed.forEach((n, i) => {
        const st = n.start + off;
        const m = Math.floor(st / bpb + 1e-9);
        if (m < m0 || m >= m1) return;
        const mx = CLEF_W + (m - m0) * mw;
        const x = mx + 28 + ((st - m * bpb) / bpb) * (mw - 40);
        const close = !n.rest && x - lastTabX < 24;
        const dy = close ? (lastDy ? 0 : 20) : 0;
        if (!n.rest) { lastTabX = x; lastDy = dy; }
        const r = noteSvg(n, i, x, bottomY, dy);
        pos[i] = { x, y: r.y };
        svg += r.svg;
        // tie arc back to the previous note when both are on this row
        if (n.cont && pos[i - 1]) {
          const a = pos[i - 1], dy = 9;
          svg += `<path class="flag" d="M${a.x} ${a.y + dy} Q${(a.x + x) / 2} ${a.y + dy + 12} ${x} ${r.y + dy}"/>`;
        }
      });
      svg += `</g>`;
    });
    svg += `</svg>`;
    $("sheet").innerHTML = svg;
  }

  /* ---------- Practice state ---------- */
  let song = null, idx = 0, mistakes = 0, misses = 0, listening = false, listenTimers = [];
  const mode = () => document.querySelector('input[name="mode"]:checked').value;
  const noteEl = (i) => $("sheet").querySelector(`.n[data-i="${i}"]`);

  function applyHide() {
    const sheet = $("sheet");
    sheet.classList.remove("hide-tab", "hide-sheet", "hide-both");
    if (song && mode() === "memorize") sheet.classList.add("hide-" + $("hide").value);
  }

  function markTarget() {
    Object.values(padEls).forEach((p) => p.classList.remove("target"));
    $("sheet").querySelectorAll(".n.cur").forEach((e) => e.classList.remove("cur"));
    // notes this harp can't play (without bends) are skipped
    $("bend").classList.remove("target");
    while (song && idx < song.parsed.length && (!song.parsed[idx].ok || song.parsed[idx].cont || song.parsed[idx].rest)) {
      const el = noteEl(idx);
      const p = song.parsed[idx];
      el?.classList.add(p.cont || p.rest ? "done" : "skip"); // rests and tied notes are not played again
      idx++;
    }
    updateProgress();
    if (!song || idx >= song.parsed.length) return;
    noteEl(idx)?.classList.add("cur");
    if (mode() === "learn") {
      const n = song.parsed[idx];
      padEls[n.hole + n.dir].classList.add("target");
      if (n.bend) $("bend").classList.add("target"); // remind: this note needs the bend
    }
  }

  function updateProgress() {
    $("bar").style.width = song ? (idx / song.parsed.length) * 100 + "%" : "0";
    $("mistakes").textContent = song && mistakes ? `${mistakes} mistake${mistakes > 1 ? "s" : ""}` : "";
  }

  function setStatus(t) {
    const warn = song && song.missing
      ? `⚠ ${song.missing} note${song.missing > 1 ? "s" : ""} can't be played on a ${harpKey} harp (skipped, marked ✗). `
      : "";
    $("status").textContent = warn + t;
  }

  // Rebuild the key list. With a song selected, list only harps that can play every note
  // (half-step bends allowed); keys that need bends are labelled. Free play lists all keys.
  function refreshKeyOptions() {
    const sel = $("key");
    const opts = [];
    for (const k of Object.keys(KEY_OFFSET)) {
      let bends = 0;
      if (song) {
        const found = song.parsed.filter((n) => !n.rest).map((n) => findNote(n.midi, k));
        if (found.some((f) => !f)) continue; // can't play this song: don't show it
        bends = found.filter((f) => f.bend).length;
      }
      opts.push(`<option value="${k}">${k}${bends ? ` (${bends} bend${bends > 1 ? "s" : ""})` : ""}</option>`);
    }
    sel.innerHTML = opts.join("");
    sel.value = harpKey;
  }

  function restart() {
    stopListening();
    idx = 0; mistakes = 0; misses = 0;
    if (!song) return;
    renderSheet(song);
    applyHide();
    markTarget();
    updateProgress();
    setStatus(mode() === "learn" ? "Play the highlighted note." : "Play the song from memory. Notes appear as you get them right.");
  }

  function check(h, dir, bend = 0) {
    if (!song || idx >= song.parsed.length) return;
    const n = song.parsed[idx];
    const el = noteEl(idx);
    if (n.hole === h && n.dir === dir && (n.bend || 0) === bend) {
      el.classList.remove("hint");
      el.classList.add("done");
      idx++; misses = 0;
      updateProgress();
      markTarget();
      if (idx >= song.parsed.length) {
        const perfect = mistakes === 0;
        setStatus(perfect ? "Perfect run! \u{1F389}" + (mode() === "learn" ? " Try Memorize mode next." : " Try hiding more, or play it faster.") : `Finished with ${mistakes} mistake${mistakes > 1 ? "s" : ""}. Restart and try again.`);
      } else setStatus(mode() === "learn" ? "Play the highlighted note." : `${idx} / ${song.parsed.length}`);
    } else {
      mistakes++; misses++;
      updateProgress();
      padEls[h + dir].classList.remove("wrong");
      void padEls[h + dir].offsetWidth;
      padEls[h + dir].classList.add("wrong");
      el.classList.add("bad");
      setTimeout(() => el.classList.remove("bad"), 300);
      if (mode() === "memorize" && misses >= 2) {
        el.classList.add("hint");
        setStatus("Hint shown — play the marked note.");
      }
    }
  }

  /* ---------- Listen (auto-play) ---------- */
  function stopListening() {
    listenTimers.forEach(clearTimeout);
    listenTimers = [];
    Object.keys(voices).forEach((k) => stopVoice(+k.match(/\d+/)[0], k.replace(/\d+/, "")));
    $("sheet").querySelectorAll(".n.play").forEach((e) => e.classList.remove("play"));
    listening = false;
    $("listen").classList.remove("on");
    $("listen").innerHTML = "&#9654; Listen";
  }
  function listen() {
    if (!song) return;
    if (listening) { stopListening(); return; }
    audio();
    listening = true;
    $("listen").classList.add("on");
    $("listen").innerHTML = "&#9632; Stop";
    const beatMs = 60000 / +$("tempo").value;
    song.parsed.forEach((n, i) => {
      if (n.rest || !n.ok || n.cont) return;
      let beats = n.beats; // add any tied continuation notes
      for (let j = i + 1; song.parsed[j] && song.parsed[j].cont; j++) beats += song.parsed[j].beats;
      listenTimers.push(setTimeout(() => {
        const el = noteEl(i);
        el?.classList.add("play");
        startVoice(n.hole, n.dir, n.bend || 0);
        listenTimers.push(setTimeout(() => {
          stopVoice(n.hole, n.dir);
          el?.classList.remove("play");
        }, beats * beatMs * 0.88));
      }, n.start * beatMs));
    });
    listenTimers.push(setTimeout(stopListening, song.totalBeats * beatMs + 100));
  }

  /* ---------- Wiring ---------- */
  function setKey(k) {
    stopListening();
    Object.keys(voices).forEach((v) => stopVoice(+v.match(/\d+/)[0], v.replace(/\d+/, "")));
    harpKey = k;
    refreshKeyOptions();
    if (song) assign(song, k);
    buildPads();
    buildHarmonica();
    if (song) restart();
  }

  function selectSong(id) {
    stopListening();
    song = songs.find((s) => s.id === id) || null;
    const practicing = !!song;
    $("practice").hidden = !practicing;
    $("modeWrap").hidden = $("hideWrap").hidden = $("tempoWrap").hidden = $("listen").hidden = $("restart").hidden = !practicing;
    $("hideWrap").hidden = !practicing || mode() !== "memorize";
    Object.values(padEls).forEach((p) => p.classList.remove("target"));
    if (song) {
      if (song.harp !== harpKey) setKey(song.harp);
      assign(song, harpKey);
      refreshKeyOptions();
      $("songTitle").textContent = `${song.title} · ${song.harp} harmonica${song.autoKey ? " (best fit)" : ""}${song.draft ? " — DRAFT: unverified rhythm" : ""}`;
      $("tempo").value = song.tempo;
      $("tempoOut").textContent = song.tempo;
      restart();
    } else refreshKeyOptions(); // free play: every key is available
  }

  function init() {
    buildPads();
    buildHarmonica();
    $("key").addEventListener("change", () => setKey($("key").value));
    const sel = $("song");
    sel.innerHTML = `<option value="">Free play</option>` +
      songs.map((s) => `<option value="${s.id}">${s.title} (${s.level})</option>`).join("");
    sel.addEventListener("change", () => selectSong(sel.value));
    document.querySelectorAll('input[name="mode"]').forEach((r) =>
      r.addEventListener("change", () => { $("hideWrap").hidden = mode() !== "memorize"; restart(); }));
    $("hide").addEventListener("change", applyHide);
    $("tempo").addEventListener("input", () => ($("tempoOut").textContent = $("tempo").value));
    $("listen").addEventListener("click", listen);
    $("restart").addEventListener("click", restart);
    // Bend button: HOLD it (another finger plays notes) for a momentary bend; a quick TAP latches it.
    const bendBtn = $("bend");
    let bendDownAt = 0;
    bendBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      try { bendBtn.setPointerCapture(e.pointerId); } catch (_) { /* not supported: fine */ }
      bendDownAt = performance.now();
      setBend(undefined, undefined, true);
    });
    const bendUp = (e) => {
      const tap = e.type === "pointerup" && performance.now() - bendDownAt < 250;
      setBend(tap ? !bendToggle : undefined, undefined, false);
    };
    bendBtn.addEventListener("pointerup", bendUp);
    bendBtn.addEventListener("pointercancel", bendUp);
    bendBtn.addEventListener("contextmenu", (e) => e.preventDefault()); // no long-press menu on phones
    bendBtn.addEventListener("click", (e) => { if (e.detail === 0) setBend(!bendToggle); }); // keyboard (Enter/Space)
    selectSong("");
    // Re-draw the sheet when the screen crosses the phone breakpoint (e.g. rotating the phone).
    if (phone.addEventListener) phone.addEventListener("change", () => { if (song) restart(); });
    // Open a song straight from the address bar, e.g. .../#silent-night
    const hashId = typeof location !== "undefined" ? decodeURIComponent((location.hash || "").slice(1)) : "";
    if (hashId && songs.some((s) => s.id === hashId)) { sel.value = hashId; selectSong(hashId); }
  }
  init();
})();
