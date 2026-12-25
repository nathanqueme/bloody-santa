# The score

Ludwig van Beethoven, Piano Sonata No. 23 in F minor, op. 57, "Appassionata" (1804–1805): third movement,
*Allegro ma non troppo – Presto*.

The `.ly` files are the LilyPond source from the Mutopia Project, piece Mutopia-2007/03/12-937, typeset by
Stelios Samelis after Breitkopf & Härtel (1862–1865), and given to everybody under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). They are unchanged:
`ftp/BeethovenLv/O57/LVB_Sonate_57_3/LVB_Sonate_57_3-lys/` in the project's repository.

- `LVB_Sonate_57_3.ly` puts it together; `_1` is the right hand, `_2` the left.
- `appassionata.midi` is what LilyPond 2.24 makes of them (`convert-ly -e *.ly`, then `lilypond LVB_Sonate_57_3.ly`),
  with every repeat played out.
- `make.py` turns that into a performance, with fingering, and writes it into `v3/core/score.blood`:
  `pip install mido && python3 v3/score/make.py`. The long repeat of the middle part is left out; nothing else is.

## The violin

`concerto_2` and `concerto_3` are the second and third movements of Beethoven's violin concerto, opus 61; `romance_2` is the romance in F, opus 50. They come from the Mutopia Project (Mutopia-2007/08/11-1021, -2007/11/25-1165 and -2007/01/23-911), typeset by Stelios Samelis after Breitkopf & Härtel, and are in the public domain (CC0 1.0). `violin.py` reads them with LilyPond and writes `v3/core/concert.blood`: every note, and for the soloist the string, the finger and the bow.
