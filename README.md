# Bloody Santa

**Play it: [bloody-santa.vercel.app](https://bloody-santa.vercel.app)**, on a computer or a phone.

[![Bloody Santa](web/card.jpg)](https://bloody-santa.vercel.app)

A 3D game written in [Blood](https://github.com/anomalyco/blood). Santa races three elves over the roofs to the last of eight chimneys, and the reindeer have had enough of him.

Reindeer charge, from ahead and from the sides: a red mark shows which side. Land on one, or on an elf, and it bursts; meet a reindeer head on and it knocks you back, bleeding. Elves can be shoved off the roof. Walls of presents have one gap. Pick up presents on the way: a hit never takes one. Only falling off sends you back, to the last roof you rode. Four levels: Maple Street, Pine Hill, Toytown, Midnight. The blood stays on the snow.

Santa rides by himself. Left and right arrows steer, up or space jumps, and again in the air for a second jump. On a phone, a stick on the left and a button on the right. R starts again, M is sound, N is music, which is off to begin with.

## Cozy Santa, at `/v2`

[![Cozy Santa](v2/web/card.jpg)](https://bloody-santa.vercel.app/v2)

The same Santa, without any blood. Ski down a piste at sunset, among other skiers, to a small village by a river in the mountains. Every house can be walked into. In one of them the fire is lit, the coffee is boiling and there is wrestling on TV. Behind the village is a brick farm with straw roofs, as they were built around Lille in the 17th century. There are eight small joys to find, and no hurry.

Arrows or WASD steer, push and brake, space jumps, E does what the prompt says, F takes the skis off, and dragging looks around. Tab shows the list. On a phone, a stick and two buttons. R, M and N are as above.

## What Blood does

The course, the sled's physics, the ragdolls, the blood, every 3D model, the camera, the sound effects and the music are Blood, compiled to WebAssembly. The game uses no image or model files, and the only sound files are Santa's voice, made with ElevenLabs. `web/host.js` does what only a browser can: WebGL calls, playing sound, reading keys. `web/glsl` holds the shaders. The second game has its own in `v2/web`, and borrows the rest.

| | |
|---|---|
| `core/course.blood` | the four levels |
| `core/ride.blood` | sled, the three elves, hits, blood, deliveries, and a rider that plays by itself |
| `core/rag.blood` | bodies |
| `core/shape.blood` | the models, built from six shapes |
| `core/sound.blood` | sound effects, and Jingle Bells (James Pierpont, 1857) |
| `core/ride_tests.blood` | tests, one of which plays the whole course to the end |
| `v2/core/land.blood` | the mountains, the piste and the river |
| `v2/core/place.blood` | the houses, the farm, the lift and the woods |
| `v2/core/game.blood` | skis, walking, other people, things to do, camera, what is heard |
| `v2/core/bout.blood` | the match on TV |
| `v2/core/sound.blood` | river, wind, fire, crowd, coffee |

## Build

Blood 0.0.19, and a recent `clang` and `lld`:

```bash
blood test --release
./build.sh   # dist/index.html and dist/v2/index.html, one file each
```

The finished pages in `dist` are committed, because Vercel cannot compile Blood: build before you commit, and Vercel serves what is there.

The other one: [Santa vs Everybody](https://github.com/nathanqueme/santa-vs-everybody).

MIT licence.
