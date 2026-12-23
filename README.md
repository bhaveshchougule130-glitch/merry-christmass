# Particle Christmas tree

A 3D Christmas tree that builds itself from about 49,000 glowing letters over 18 seconds, then keeps living: slow rotation, twinkling lights, snowfall. The code panel shows the real Python file that generated every particle, in step with the film.

## Run it

Open `index.html` in a browser. Nothing to install; Three.js and the font are in `vendor/`.
If your browser blocks local files, run `python -m http.server` in this folder and open http://localhost:8000

- Drag the tree to look around
- Double-tap the tree, or press `R`, to watch the opening again

If the device is set to reduce motion, the page opens on the finished tree. Double-tap still plays the opening.

## How it fits together

| File | Job |
| --- | --- |
| `python/christmas_tree.py` | Creates every particle: position, colour, letter and birth time, plus camera and greeting settings. This is the code on screen. |
| `python/build.py` | Packs those particles and the highlighted source into `tree-data.js` |
| `tree-data.js` | Generated. Do not edit by hand |
| `shaders.js` | GPU motion, glow and greeting effects |
| `tree-scene.js` | Three.js scene, bloom and camera |
| `code-panel.js` | Line-by-line reveal, scrolling and current-line highlight |
| `script.js` | The shared clock, dragging and replay |

## Change it

Edit `python/christmas_tree.py`, then:

    pip install numpy
    cd python
    python christmas_tree.py

Reload the page. The tree and the code panel both update. Easy things to try: the `GIFTS` list, the colours at the top, `tiers=9`, or the text in `greeting()`.

The `@stage(start, end)` line above each function sets when it happens, in seconds.

The page replays particles that Python made beforehand; it does not run Python in the browser.

Three.js is MIT licensed and JetBrains Mono is under the SIL Open Font License; both licences are in `vendor/`.
