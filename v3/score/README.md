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
