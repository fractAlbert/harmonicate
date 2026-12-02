# Harmonicate

A small static website for learning songs on a 10-hole diatonic harmonica.

- Click the buttons above each hole to play notes (blow ↑ / draw ↓), or use the keyboard:
  `1`–`0` = blow, `Q`–`P` = draw. Hold **Shift** (or use the Bend button) for half-step bends.
- Pick a song to see it as sheet music with harmonica tab (hole number + arrow), then practice in
  **Learn** mode or hide notes in **Memorize** mode.
- Choose the harmonica key; only keys that can play the selected song are offered.

No build step: open `index.html` in a browser, or host the folder on any static host.

## Songs

`songs.js` contains public-domain songs only. Songs still under copyright can be kept in a
git-ignored `songs.private.js` (loaded automatically if it exists) using the same format:

```js
SONGS.push({
  id: "my-song", title: "My Song", level: "Easy",
  harp: "C",            // harmonica key the tab is written for
  beatsPerBar: 4, tempo: 90,
  notes: "6/1 -6/1 7/2",  // tab: "6" blow, "-6" draw, "10'" bend, "R" rest, "/n" beats, "~" tie
});
```
