# SFX Trim

A small, touch-friendly sound effect editor. Open a file, drag the waveform handles, audition the selection and save a 16-bit PCM WAV. You can type the start, end or duration in seconds and nudge each value by one millisecond.

[Open SFX Trim in your browser](https://guilnunes.github.io/sfx-trim/). No installation or sign-in is required. Audio stays on your device.

## Run locally

[Download the ZIP](https://github.com/guilnunes/sfx-trim/archive/refs/heads/main.zip), extract it, and open `dist/index.html` in a modern browser. Keep the files in `dist` together.

To use a local server instead, run this command from the extracted project folder and visit [localhost:8000](http://localhost:8000).

```sh
python3 -m http.server 8000 --directory dist
```

There are no dependencies or build steps. Audio is decoded and edited in memory on your device. Reloading discards unsaved edits. The included laser burst demo is synthesized locally.

## Editing

- Choose **Open audio** or drop a mono or stereo clip on the page. Input support depends on the browser. Files over 100 MB are rejected.
- Drag a handle to trim an edge or drag the selected region to slide the cut. Click inside the selection to seek.
- Type a duration to set the end relative to the current start. Shift-click a nudge button for 10 ms steps.
- Press Space to play or pause, L to loop, Home to rewind and E to export. Open **Shortcuts** for more controls.
- Set fades in milliseconds. The preview and export use the same fades. Preview volume and mute only affect playback.

Export keeps the decoded channel count. The decoder uses the source rate for standard WAV files from 8 to 96 kHz and defaults to 48 kHz for other inputs. Converting a compressed source to WAV cannot recover detail lost earlier.

## GitHub Pages

GitHub Pages publishes the repository root from `main`. The root `index.html` opens `dist/index.html`, the same editor included in the ZIP. Push changes to `main` to update the live app. You can check deployment progress in [Actions](https://github.com/guilnunes/sfx-trim/actions).

## Testing

Run the audio tests with Node.js 18 or later.

```sh
node --test tests/audio.test.cjs
```

The tests check frame counts, WAV headers, channel order, fade endpoints and source preservation. For a browser smoke test, set the demo duration to 0.500 s, enable Fade out, export and reopen the file. It should be stereo, 48 kHz and exactly half a second long.
