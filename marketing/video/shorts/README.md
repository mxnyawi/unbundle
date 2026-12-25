# The shorts

Three vertical films (1080×1920, 60 fps) for TikTok, YouTube Shorts and
Instagram Reels, made with the method in
[cinetic](https://github.com/Leonxlnx/cinetic): one physical idea per film,
one shared timeline for picture and sound, and checks on the finished file.

| Film | Idea | Length |
|---|---|---|
| `shake` | Shake a TV plan and a bank account, see what falls out, then find the doubles | 18.8 s |
| `comes-with` | Two reels keep landing on "this plan comes with that" | 18.0 s |
| `sausage-roll` | Five extras pulled out of one bank card on a string | 18.6 s |

The finished films, as posted, are in `films/`.

## Make them

```sh
cd marketing/video && npm ci
npm run shorts:verify -- --live   # every plan, price and sum, against the site
npm run shorts:music              # the three CC0 recordings, checked by hash
npm run shorts                    # out/shorts/unbundle-*.mp4, a few minutes each
npm run shorts -- shake --sound   # only rebuild one soundtrack
```

`node shorts/stills.mjs shake 0,2.5,7.3 out/s.png` draws single moments.

## Where things are

- `src/shorts/beats.ts`: every time, in beats. Picture and sound both read it.
- `src/shorts/generated/pile.json`: the falling pile, from `npx tsx shorts/sim.mjs`
  (real rigid bodies). Its knocks are also what you hear.
- `public/shorts/`: the live site, from `node shorts/capture.cjs`. It blocks
  the visit counter. Take it again if the site or the prices change.
- `shorts/tracks.ts`: the recordings, their sources and where each one starts.
- `shorts/CAPTIONS.md`: the words posted with each film.
- `shorts/films/`: the finished files. Copy new ones here from `out/shorts/` after a re-render.

If a price changes, `shorts:verify -- --live` fails: update the film before posting it.
