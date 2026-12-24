# Bloody Santa

**Play it: [bloody-santa.vercel.app](https://bloody-santa.vercel.app)**, on a computer or a phone.

[![Bloody Santa](web/card.jpg)](https://bloody-santa.vercel.app)

A 3D game written in [Blood](https://github.com/anomalyco/blood). Santa races three elves over the roofs to the last of eight chimneys, and the reindeer have had enough of him.

Reindeer charge, from ahead and from the sides: a red mark shows which side. Land on one, or on an elf, and it bursts; meet a reindeer head on and it knocks you back, bleeding. Elves can be shoved off the roof. Walls of presents have one gap. Pick up presents on the way: a hit never takes one. Only falling off sends you back, to the last roof you rode. Four levels: Maple Street, Pine Hill, Toytown, Midnight. The blood stays on the snow.

Santa rides by himself. Left and right arrows steer, up or space jumps, and again in the air for a second jump. On a phone, a stick on the left and a button on the right. R starts again, M is sound, N is music, which is off to begin with.

## What Blood does

The course, the sled's physics, the ragdolls, the blood, every 3D model, the camera, the sound effects and the music are Blood, compiled to WebAssembly. The game uses no image or model files, and the only sound files are Santa's voice, made with ElevenLabs. `web/host.js` does what only a browser can: WebGL calls, playing sound, reading keys. `web/glsl` holds the shaders.

| | |
|---|---|
| `core/course.blood` | the four levels |
| `core/ride.blood` | sled, the three elves, hits, blood, deliveries, and a rider that plays by itself |
| `core/rag.blood` | bodies |
| `core/shape.blood` | the models, built from six shapes |
| `core/sound.blood` | sound effects, and Jingle Bells (James Pierpont, 1857) |
| `core/ride_tests.blood` | tests, one of which plays the whole course to the end |

## Build

Blood 0.0.19, and a recent `clang` and `lld`:

```bash
blood test --release
./build.sh   # dist/index.html, one file
```

The other one: [Santa vs Everybody](https://github.com/nathanqueme/santa-vs-everybody).

MIT licence.
