// Songs for a C-major (Richter) 10-hole harmonica.
// Optional `harp: "G"` forces a harmonica key. If omitted, a song written as pitches gets the
// best-fitting key automatically (tab-only songs default to C).
// Notes can also be harmonica tab: "4/1" = blow 4, "-4/1" = draw 4 (works in any key).
// Notes are "PITCH/BEATS" (e.g. "E5/1" = E in octave 5, one beat). Quarter note = 1 beat.
// Supported lengths: 4, 3, 2, 1.5, 1, 0.5.
const SONGS = [
  {
    id: "hot-cross-buns",
    title: "Hot Cross Buns",
    level: "Easiest",
    beatsPerBar: 4,
    tempo: 90,
    notes: "E5/1 D5/1 C5/2  E5/1 D5/1 C5/2  C5/.5 C5/.5 C5/.5 C5/.5 D5/.5 D5/.5 D5/.5 D5/.5  E5/1 D5/1 C5/2",
  },
  {
    id: "mary",
    title: "Mary Had a Little Lamb",
    level: "Easy",
    beatsPerBar: 4,
    tempo: 100,
    notes:
      "E5/1 D5/1 C5/1 D5/1  E5/1 E5/1 E5/2  D5/1 D5/1 D5/2  E5/1 G5/1 G5/2  " +
      "E5/1 D5/1 C5/1 D5/1  E5/1 E5/1 E5/1 E5/1  D5/1 D5/1 E5/1 D5/1  C5/4",
  },
  {
    id: "twinkle",
    title: "Twinkle, Twinkle, Little Star",
    level: "Easy",
    beatsPerBar: 4,
    tempo: 100,
    notes:
      "C5/1 C5/1 G5/1 G5/1  A5/1 A5/1 G5/2  F5/1 F5/1 E5/1 E5/1  D5/1 D5/1 C5/2  " +
      "G5/1 G5/1 F5/1 F5/1  E5/1 E5/1 D5/2  G5/1 G5/1 F5/1 F5/1  E5/1 E5/1 D5/2  " +
      "C5/1 C5/1 G5/1 G5/1  A5/1 A5/1 G5/2  F5/1 F5/1 E5/1 E5/1  D5/1 D5/1 C5/2",
  },
  {
    id: "au-clair",
    title: "Au Clair de la Lune",
    level: "Easy",
    beatsPerBar: 4,
    tempo: 90,
    notes:
      "C5/1 C5/1 C5/1 D5/1  E5/2 D5/2  C5/1 E5/1 D5/1 D5/1  C5/4  " +
      "C5/1 C5/1 C5/1 D5/1  E5/2 D5/2  C5/1 E5/1 D5/1 D5/1  C5/4",
  },
  {
    id: "ode-to-joy",
    title: "Ode to Joy",
    level: "Medium",
    beatsPerBar: 4,
    tempo: 100,
    notes:
      "E5/1 E5/1 F5/1 G5/1  G5/1 F5/1 E5/1 D5/1  C5/1 C5/1 D5/1 E5/1  E5/1.5 D5/.5 D5/2  " +
      "E5/1 E5/1 F5/1 G5/1  G5/1 F5/1 E5/1 D5/1  C5/1 C5/1 D5/1 E5/1  D5/1.5 C5/.5 C5/2",
  },
  {
    id: "jingle-bells",
    title: "Jingle Bells (chorus)",
    level: "Medium",
    beatsPerBar: 4,
    tempo: 110,
    notes:
      "E5/1 E5/1 E5/2  E5/1 E5/1 E5/2  E5/1 G5/1 C5/1.5 D5/.5  E5/4  " +
      "F5/1 F5/1 F5/1.5 F5/.5  F5/1 E5/1 E5/1 E5/1  E5/1 D5/1 D5/1 E5/1  D5/2 G5/2",
  },
  {
    id: "clementine",
    title: "Oh My Darling, Clementine",
    level: "Notebook",
    harp: "E",
    beatsPerBar: 3,
    pickup: 1,
    tempo: 90,
    // Notebook version, with the six notes "for-ty nin-er and his" corrected against a published
    // letter-note version (the notebook had circled 3 blow / 5 blow there): G# F# G# E E G#.
    notes:
      "4/.75 4/.25  4/1 3/1 5/.75 5/.25  5/1 4/1 4/.75 5/.25  6/1 6/1 -5/.75 5/.25  " +
      "-4/2 -4/.75 5/.25  -5/1 -5/1 5/.75 -4/.25  5/1 4/1 4/.75 5/.25  " +
      "-4/1 3/1 -3/.75 -4/.25  4/3",
  },

  // ---- Public-domain party songs. Silent Night is checked against the public-domain Mutopia score.
  // The Home on the Range tabs come from community tab sites that disagree: compare by ear.
  {
    id: "silent-night",
    title: "Silent Night",
    level: "Verified",
    harp: "C",
    beatsPerBar: 3,
    tempo: 70,
    // Checked note-by-note (pitches and rhythm) against the public-domain Mutopia score (6/8, Gruber).
    // One 6/8 bar = two 3/4 bars here; the last note is a dotted half in 6/8 = tied 3 + 3.
    notes:
      "6/1.5 -6/.5 6/1  5/3  6/1.5 -6/.5 6/1  5/3  -8/2 -8/1  -7/3  7/2 7/1  6/3  " +
      "-6/2 -6/1  7/1.5 -7/.5 -6/1  6/1.5 -6/.5 6/1  5/3  " +
      "-6/2 -6/1  7/1.5 -7/.5 -6/1  6/1.5 -6/.5 6/1  5/3  " +
      "-8/2 -8/1  -9/1.5 -8/.5 -7/1  7/3 8/3  7/1.5 6/.5 5/1  6/1.5 -5/.5 -4/1  4/3~ 4/3",
  },
  {
    id: "home-on-the-range",
    title: "Home on the Range",
    level: "Draft",
    draft: true,
    harp: "C",
    beatsPerBar: 3,
    tempo: 90,
    // Every note one beat (no rhythm in the source tab).
    notes:
      "6 6 7 -8 8  7 -7 -6 -9 -9 -9  8 -9 9 7 7 7 -7 7 -8  " +
      "6 6 7 -8 8  7 -7 -6 -9 -9 -9  -9 -9 8 -8 7 -7 7 -8 7  " +
      "9 -9 8 -8 8  6 6 7 7 7 7 -7 7 -8  " +
      "6 6 7 -8 8  7 -7 -6 -9 -9 -9  -9 -9 8 -8 7 -7 7 -8 7",
  },
  {
    id: "home-on-the-range-b",
    title: "Home on the Range (alternate tab)",
    level: "Draft",
    draft: true,
    harp: "C",
    beatsPerBar: 3,
    tempo: 90,
    // A different published tab (harmonicatabs.net) that disagrees with the one above: compare by ear,
    // then tell me which is right. Every note one beat (no rhythm in the source tab).
    notes:
      "4 4 5 -5 6 5 -4 5 -6 -6 -6  6 -6 7 4 4 4 -3 4 -4  " +
      "4 4 5 -5 6 5 -4 5 -6 -6 -6  6 -6 7 4 4 4 -3 -4 4  " +
      "6 -5 5 -4 5  4 4 4 5 5 5 -4 5 -5  " +
      "4 4 5 -5 6 5 -4 5 -6 -6 -6  6 -6 7 4 4 4 -3 -4 4",
  },
];
