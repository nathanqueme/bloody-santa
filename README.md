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

## Santa at the Opera, at `/v3`

[![Santa at the Opera](v3/web/card.jpg)](https://bloody-santa.vercel.app/v3)

An evening out in a modern hall of golden wood. You are Santa, in the second row behind an elf and a child, in a full house of elves, reindeer, children and other Santas. A reindeer plays the finale of Beethoven's *Appassionata*, without its long repeat. Every note is struck by the finger that would play it, on the key it belongs to. Do not clap before the end.

There is an orchestra too. With a soloist it plays the slow movement and the Rondo of Beethoven's violin concerto, and his second Romance. The menu chooses the piece.

The Menu button (or Esc) has every view, who plays, and starting again. The pianist may be the reindeer, an elf, a child, the yeti, or Santa himself, while a reindeer keeps his seat. The keys 1 to 5 do it at once, even in the middle of a bar.

Drag or use the arrows to look around. C (or the wheel) goes from behind Santa to a film of the concert, to the opera glasses, to right over the keys. Holding space claps and Enter skips to the music. The beginning and the end are filmed too, until you take hold of the picture. On a phone, buttons do the same. R and M are as above.

The notes come from the edition Stelios Samelis typeset for the [Mutopia Project](https://www.mutopiaproject.org) (Mutopia-2007/03/12-937, CC0). `v3/score/make.py` turns it into `v3/core/score.blood`, with the fingering. No recording is used: the piano is synthesised.

There is also a song: "La neige danse", a chanson in the manner of the forties with words and a tune of its own, for a singer in a red gown at an old microphone, with the words on the screen. Nobody was recorded for it either: `v3/core/voice.blood` makes the voice from a buzz, resonances and noise, one French sound after another.

## Santa Express, at `/v4`

[![Santa Express](v4/web/card.jpg)](https://bloody-santa.vercel.app/v4)

A window seat on a small steam train, with coffee on the table. The line is a loop of nearly seven kilometres: a harbour village, cliffs, farms and larches in autumn, a stone viaduct, a tunnel, a snowy pass, a ski hamlet, winter woods and a red bridge over a fjord. The hours go by with it, from golden light to night to dawn. Elves, reindeer, children, a yeti and other Santas ride along.

C goes from view to view: the window seat, the carriage, the driver's cab, the dining car, the back platform, the roof, outside, and a film of the ride. The keys 1 to 8 go straight there. Drag or use the arrows to look around, hold space for the whistle. The Menu button (or Esc) has all of it, with the time of day, the weather and the speed. N is music, M is sound, R starts again.

A small band plays two pieces written for the ride, and *Stille Nacht* (Franz Xaver Gruber, 1818).

## What Blood does

The course, the sled's physics, the ragdolls, the blood, every 3D model, the camera, the sound effects and the music are Blood, compiled to WebAssembly. The game uses no image or model files, and the only sound files are Santa's voice, made with ElevenLabs. `web/host.js` does what only a browser can: WebGL calls, playing sound, reading keys. `web/glsl` holds the shaders. The second game has its own in `v2/web`, the third in `v3/web`, the fourth in `v4/web`, and they borrow the rest.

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
| `v3/core/score.blood` | the finale, note by note, with dynamics, pedal and fingering |
| `v3/core/chanson.blood` | the song: words, tune, the orchestra's part, and the singer |
| `v3/core/voice.blood` | the singing voice |
| `v3/core/cast.blood` | who is in it: the characters of the first two games, sitting, clapping or playing |
| `v3/core/hands.blood` | the pianist's body and ten fingers |
| `v3/core/piano.blood` | the concert grand and its 88 keys |
| `v3/core/hall.blood` | the concert hall, its organ and its windows |
| `v3/core/crowd.blood` | the audience |
| `v3/core/sound.blood` | piano strings, the hall's echo, applause, coughs |
| `v3/core/film.blood` | the shots of the film |
| `v3/core/game.blood` | the evening, and where you look from |
| `v4/core/rail.blood`, `land.blood`, `sky.blood` | the line, the country round it, the hours and the weather |
| `v4/core/wild.blood`, `town.blood` | woods and meadows; villages, farms, boats |
| `v4/core/engine.blood`, `cabin.blood`, `folk.blood` | the train, its carriages, and who is in them |
| `v4/core/sound.blood` | wheels, steam, birds, and the band with its scores |
| `v4/core/game.blood`, `film.blood` | the ride, and where you look from |

## Build

Blood 0.0.19, and a recent `clang` and `lld`:

```bash
blood test --release
./build.sh   # dist/index.html, and the same in dist/v2, dist/v3 and dist/v4, one file each
```

The finished pages in `dist` are committed, because Vercel cannot compile Blood: build before you commit, and Vercel serves what is there.

The other one: [Santa vs Everybody](https://github.com/nathanqueme/santa-vs-everybody).

MIT licence.
