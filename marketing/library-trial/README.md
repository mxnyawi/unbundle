# Library trial: Two plans or one bundle

An experiment, kept on its own branch: one film made with [ai-video-library](https://github.com/Aaryan6/ai-video-library)
(MIT, commit 8b1e4bb, notice in `LIBRARY-LICENSE`), to compare with how the shorts are made now. It changes nothing in that workflow
and is not scheduled.

- Uses the whiteboard theme from the library, music `warm-light-guitar-beat`; effects marker, paper-slide. The library says its music was made with an AI model.
- Compare it with `marketing/shorts/till.py (on the main video branch)`.
- Prices are `data/catalogue.json`'s, from apple.com/uk, checked 26 December 2026: Music £11.99, TV £9.99, One £18.95. No logos.

Draw and mix it (`WORK` is a folder with a `lab/` in it):

    node play.cjs look film/index.html stills.png 0 2 5
    node play.cjs film/index.html $WORK/lab/apple-raw.mp4 21.3 30 4
    python3 sound.py apple
