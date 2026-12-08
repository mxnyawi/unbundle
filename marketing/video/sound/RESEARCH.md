# Sound for the launch video: what the research says, and what we did

Gathered on 8 December 2026. Search went through ScrapeCreators (Google search and YouTube transcripts, 8 credits), plus one web search. The pages were read in full. Every sound in the video is synthesised in `sound/kit.ts`, so nothing is sampled and nothing needs a licence.

## Sources

- **S1** "Motion Graphics Sound Design CRASH COURSE", youtube.com/watch?v=GovWYxWNS54
- **S2** "How I SOUND DESIGN a Product Commercial!", youtube.com/watch?v=GONiLY3mVOs
- **S3** "How to Sound Design a Commercial: Full Workflow", youtube.com/watch?v=dsqilG5lErE
- **S4** Motion The Agency, "Sound design examples: before & after in motion", motiontheagency.com/blog/sound-design-examples-before-after-in-motion
- **S5** 344 Audio, "The ultimate guide to audio post and sound design", 344audio.com/post/the-ultimate-guide-to-audio-post-production-sound-design
- **S6** Foxi Music, "Explainer video music background", foximusic.com/blog/explainer-video-music-background
- **S7** LANDR, "Lo-fi mixing: 5 mix tips", blog.landr.com/lo-fi-mixing
- **S8** DL Sounds, "How to mix voice and music in videos", dl-sounds.com/how-to-mix-voice-and-music-in-videos
- **S9** Spotify Advertising, "Creative best practices: video ads", ads.spotify.com/en-US/best-practices-guide/creative-video-ads
- **S10** Pixeldust, "Sound design in animation", pixeldust.tv/sound-design-in-animation
- **S11** Origo Branding, "Sound design", origobranding.com/2024/04/sound-design
- **S12** Pocketgamer.biz, "Why louder ads don't always win on TikTok"
- **S13** Pro Sound Effects, "Sound design for advertising with Joseph Fraioli"
- **S14** TikTok and Kantar, "How brands are making noise and driving impact with sound on TikTok". The study was commissioned by TikTok.

## What we took from it

| Principle | Source | In the video |
| --- | --- | --- |
| Build each hit from a transient, a movement layer and texture, and only add layers a sound needs | S1 | Pops are a chirp plus a click. Whooshes are air plus a low body. Keys are a tick, a body and the key-up. |
| Sync to the motion, at sub-frame precision; landing slightly early is fine | S1, S3 | Every cue is computed from `src/timeline.ts`, the same numbers the picture uses. Hits land 5 to 30 ms early. |
| Pan with the movement, and shape the sound to the easing | S1 | The sweep pans left to right with the band's edge on the same ease-in-out. Glides pan towards the copies. The pull-back whoosh peaks early, matching its ease-out. |
| Fast moves get short whooshes; cut 200–400 Hz; keep reverb at about 15% | S1, S3 | Whooshes run 0.45–0.75 s with a −9 dB cut at 300 Hz. The reverb send is 15%, or 20–35% on the musical notes. |
| Use a reversed wind for a build | S3 | `windRise` swells from full pull-back to the freeze, then cuts dead. |
| Use silence and contrast on purpose | S5, S10 | At the freeze, the music tape-stops and the build cuts. Only vinyl and the last note ring until the reveal. |
| Glue repeated sounds with a shared low layer | S5 | Every card pop carries the same low sine thump. |
| Put an ambience or tone bed under everything | S2 | Vinyl runs the whole length, freeze included. |
| Don't let music and effects compete: duck the music under each hit | S1, S11 | The music ducks up to about 5 dB under effects: 5 ms attack, 300 ms release. It is also scooped 3.5 dB at 2.5 kHz, where the effects speak. |
| Not every move needs a sound | S4 | The tagline words, caption rolls, quote fade, caret and "Free, no sign-up" are silent. |
| Lo-fi: wow on sustained notes, a little crackle, saturation, pump against the kick, roll off highs and tame lows | S7 | Electric piano with tape wow and tremolo, a low-pass at 4.2 kHz, a high-pass at 38 Hz, light saturation, and the keys pumping against the kick. Crackle is sparse. |
| Lo-fi is 75–88 BPM; 120–130 BPM suits short high-energy ads | S6 | 95.2 BPM, at the brisk end of lo-fi. The tempo was picked so the five bars from the reveal to the end fill exactly 12.6 s, putting the loop point on a bar line. |
| Nothing should start or stop abruptly; prefer a resolved ending | S4, S6 | The last bar drops the drums and plays B♭maj9, which leads back into the Dm9 that opens the loop. Filters and reverb run over the loop twice, so the seam is continuous. |
| Mix for phone speakers | S6 | Kick, bass and the reveal's hit are saturated, so their harmonics carry where a phone can't play the fundamental. |
| Make it work muted | S9, S10 | The video already reads without sound. Every line that matters is on screen. |
| Master peaks at or below −1 dBTP | S6 | `render.mjs` sets −14 LUFS integrated with a −1.5 dBTP ceiling, leaving headroom for AAC. The −14 is our choice: no source gives a target for X. |

## Where the sources disagree

- **Bold or invisible.** S13 likes "really bold sounds"; S10 says the best sound design is invisible. We went bold in one place only (the reveal) and quiet everywhere else.
- **Crackle under lo-fi.** S7 says it sets the mood; S6 warns against heavy crackle. We used it sparingly.
- **Tempo.** See the lo-fi row above. We split the difference at 95 BPM.
- **Loudness.** S12: "Loudness is a tool, not a strategy". No source argues for louder ads.

## What no source covered

Typing sounds, number roll-ups, swing amounts, looping a soundtrack and anything specific to X. For these we used plain craft:

- each key is pitched and timed by the same rhythm that types the text on screen;
- the counter ticks fall where the eased count crosses each step, so they start fast and slow down;
- the hats swing by 7% of a beat.

## The cue sheet (seconds)

| Time | Picture | Sound |
| --- | --- | --- |
| 0–2.2 | The question types from blank | Soft mechanical keys over a lone Dm9 on electric piano, with vinyl |
| 2.7 | Snap pull-back into the mess | Short falling whoosh; the beat drops in (B♭maj9, then Am7) |
| 2.7–3.05 | About twenty cards pop on | A flurry of quiet pops, each panned to its card |
| 3.3–7.2 | The camera creeps; late cards arrive faster | Reversed-wind build; late pops louder and climbing in pitch |
| 4.4, 5.45, 6.35 | Glide to each double; threads reach each copy | Soft air move panned with the camera; a "twice" note at each copy, climbing |
| 7.2 | Freeze | Tape stop, and the build cuts: held breath |
| 7.65–8.25 | The ink band sweeps | Whoosh travelling left to right with the edge |
| 7.9 | unbundle lands | Low saturated hit; the music returns on the downbeat (Fmaj9) |
| 9.85 | The sheet rises | Rising whoosh on the drawer curve |
| 10.2–10.7 | Rows land in three columns | Light ticks, each column higher |
| 11.3–12.1 | Sky's row becomes its card; Netflix and Disney+ marked twice | Morph whoosh, perk pops, two "twice" notes |
| 13.4–14.7 | Chips arrive, search types "Netflix", misses fall away, "13 plans" | Chip ticks, keys, a swish, a pop |
| 15.5–16.1 | £19.97 counts up | Ticks that slow with the count, landing on an Fmaj7 of "twice" notes |
| 17.45 | unbundle.uk types | Keys. The drums drop out for the last bar, back to the opening |
