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
| Build each hit from a transient, a movement layer and texture, and only add layers a sound needs | S1 | Cards land as a paper flick over a low thud, with no pitch: an earlier pitched chirp read as twinkly and was dropped. Whooshes are air plus a low body. Keys are a tick, a body and the key-up. |
| Sync to the motion, at sub-frame precision; landing slightly early is fine | S1, S3 | Every cue is computed from `src/timeline.ts`, the same numbers the picture uses. Hits land 5 to 30 ms early. |
| Pan with the movement, and shape the sound to the easing | S1 | The sweep pans left to right with the band's edge on the same ease-in-out. Glides pan towards the copies. The pull-back whoosh peaks early, matching its ease-out. |
| Fast moves get short whooshes; cut 200–400 Hz; keep reverb at about 15% | S1, S3 | Whooshes run 0.45–0.75 s with a −9 dB cut at 300 Hz. The reverb send is 15%, or 20–35% on the musical notes. |
| Use a reversed wind for a build | S3 | `windRise` swells from full pull-back to the freeze, then cuts dead. |
| Use silence and contrast on purpose | S5, S10 | The question types on silence. At the freeze the build cuts dead, and only the last "twice" note rings until the reveal. |
| Glue repeated sounds with a shared low layer | S5 | Every card landing carries the same low sine thump. |
| Put an ambience or tone bed under everything | S2 | Tried as a lo-fi bed with vinyl, then removed: the owner felt it didn't fit the video. Silence glues it now, and music appears only as short stings at the turns. |
| Don't let music and effects compete | S1, S11 | With no bed, nothing competes. Each sting sits in a gap between effects and fades before the next beat. |
| Not every move needs a sound | S4 | The tagline words, caption rolls, quote fade, caret and "Free, no sign-up" are silent. |
| Nothing should start or stop abruptly; prefer a resolved ending | S4, S6 | The closing sting resolves and fades out before the loop, so the question types on silence again. The reverb runs over the loop twice, so the seam is continuous. |
| Mix for phone speakers | S6 | The reveal's low hit is saturated, so its harmonics carry where a phone can't play the fundamental. |
| Make it work muted | S9, S10 | The video already reads without sound. Every line that matters is on screen. |
| Master peaks at or below −1 dBTP | S6 | `render.mjs` sets −14 LUFS integrated with a −2 dBTP ceiling, leaving headroom for AAC. The −14 is our choice: no source gives a target for X. |

## Where the sources disagree

- **Bold or invisible.** S13 likes "really bold sounds"; S10 says the best sound design is invisible. We went bold in one place only (the reveal) and quiet everywhere else.
- **Loudness.** S12: "Loudness is a tool, not a strategy". No source argues for louder ads.

## What no source covered

Typing sounds, number roll-ups, swing amounts, looping a soundtrack and anything specific to X. For these we used plain craft:

- each key is pitched and timed by the same rhythm that types the text on screen;
- the counter ticks fall where the eased count crosses each step, so they start fast and slow down.

## Music: stings, not a bed

The first version ran a 95 BPM lo-fi bed under everything. The owner liked the effects but not the bed, so it was removed. Music now plays only at three turns, in the same marimba-like "twice" voice the doubles use, over a soft pad. Each sting has faded before the next beat:

- **The reveal (7.9 s):** a quick upward roll of F major 9 over the low hit. A pad holds under the tagline and is gone before the product rises.
- **The number (16.0 s):** a short pad tail under the F major 7 "twice" chord.
- **The end (17.45 s):** a soft B♭ major 9 under the address, fading out before the loop.

## The cue sheet (seconds)

| Time | Picture | Sound |
| --- | --- | --- |
| 0–2.2 | The question types from blank | Soft mechanical keys, on silence |
| 2.7 | Snap pull-back into the mess | Short falling whoosh |
| 2.7–3.05 | About twenty cards pop on | A flurry of quiet card landings, each panned to its card |
| 3.3–7.2 | The camera creeps; late cards arrive faster | Reversed-wind build; late cards land louder and heavier |
| 4.4, 5.45, 6.35 | Glide to each double; threads reach each copy | Soft air move panned with the camera; a "twice" note at each copy, climbing |
| 7.2 | Freeze | The build cuts; the last "twice" note fades into silence |
| 7.65–8.25 | The ink band sweeps | Whoosh travelling left to right with the edge |
| 7.9 | unbundle lands | Low saturated hit and the reveal sting |
| 9.85 | The sheet rises | Rising whoosh on the drawer curve |
| 10.2–10.7 | Rows land in three columns | Light ticks, each column higher |
| 11.3–12.1 | Sky's row becomes its card; Netflix and Disney+ marked twice | Morph whoosh, perks landing, two "twice" notes |
| 13.4–14.7 | Chips arrive, search types "Netflix", misses fall away, "13 plans" | Chip ticks, keys, a swish, a card landing |
| 15.5–16.1 | £19.97 counts up | Ticks that slow with the count, landing on an Fmaj7 of "twice" notes with a short pad |
| 17.45 | unbundle.uk types | Keys over the closing sting, which fades before the loop |
