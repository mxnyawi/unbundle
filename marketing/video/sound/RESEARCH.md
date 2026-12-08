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

The soundtrack is now just two things, on the owner's call: light typing and the transitions. There is no music, no notes and nothing on the cards themselves. Several earlier layers were tried and removed (see "What we tried and dropped").

| Principle | Source | In the video |
| --- | --- | --- |
| Build each hit from a transient, a movement layer and texture, and only add layers a sound needs | S1 | Whooshes are air plus a low body. Keys are a short tick and a quieter key-up, with no low body, so they click rather than thump. |
| Sync to the motion, at sub-frame precision; landing slightly early is fine | S1, S3 | Every cue is computed from `src/timeline.ts`, the same numbers the picture uses. Hits land 5 to 30 ms early. |
| Pan with the movement, and shape the sound to the easing | S1 | The sweep pans left to right with the band's edge on the same ease-in-out. Glides pan towards the copies on the glide's own curve. The pull-back whoosh peaks early, matching its ease-out. |
| Fast moves get short whooshes; cut 200–400 Hz; keep reverb at about 15% | S1, S3 | Whooshes run 0.4–0.75 s with a −9 dB cut at 300 Hz. The reverb send is 15–20%, and 6% on the keys. |
| Use silence and contrast on purpose | S5, S10 | The question types on silence. The cards arrive in silence, and the freeze is silent until the sweep. |
| Not every move needs a sound | S4 | Only typing and scene or camera moves make a sound. Cards, rows, chips, counts, captions and words are silent. |
| Nothing should start or stop abruptly | S4, S6 | The address finishes typing well before the loop. The reverb runs over the loop twice, so the seam is continuous. |
| Mix for phone speakers | S6 | The keys sit at 2–6 kHz, where phone speakers are strongest. The reveal's low hit is saturated, so its harmonics carry where a phone can't play the fundamental. |
| Make it work muted | S9, S10 | The video already reads without sound. Every line that matters is on screen. |
| Master peaks at or below −1 dBTP | S6 | `render.mjs` sets −14 LUFS integrated with a −2 dBTP ceiling, leaving headroom for AAC. The −14 is our choice: no source gives a target for X. |

## Where the sources disagree

- **Bold or invisible.** S13 likes "really bold sounds"; S10 says the best sound design is invisible. We went bold in one place only (the reveal) and quiet everywhere else.
- **Loudness.** S12: "Loudness is a tool, not a strategy". No source argues for louder ads.

## What no source covered

Typing sounds, looping a soundtrack and anything specific to X. Each key is timed by the same rhythm that types the text on screen.

## What we tried and dropped

Each of these was built, heard by the owner and removed. The code is in git history if it is ever wanted.

- **A 95 BPM lo-fi bed** (electric piano, swung drums, bass, vinyl) under everything: it didn't fit the video.
- **Piano-like stings** at the reveal, the number and the end card, and **"twice" notes** as each double was linked: the owner wanted no piano sounds at all.
- **A pitched chirp** as each card popped on: it read as twinkly. Its unpitched replacement, a card landing, went with the next cut.
- **A reversed-wind build**, **row and chip ticks**, and **counter ticks** under £19.97: cut so that only typing and transitions remain.
- **Heavier keys** with a 150–220 Hz body: they thumped.

## The cue sheet (seconds)

| Time | Picture | Sound |
| --- | --- | --- |
| 0–2.2 | The question types from blank | Light keys, on silence |
| 2.7 | Snap pull-back into the mess | Short falling whoosh |
| 4.4, 5.45, 6.35 | The camera glides to each double | Soft air move, panned with the camera |
| 7.2 | Freeze | Silence |
| 7.65–8.25 | The ink band sweeps | Whoosh travelling left to right with the edge |
| 7.9 | unbundle lands | Low saturated hit |
| 9.85 | The sheet rises | Rising whoosh on the drawer curve |
| 11.35 | Sky's row opens into its card | Soft morph whoosh |
| 13.75 | The search types "Netflix" | Light keys |
| 14.35 | The misses fall away | Short swish |
| 15.25 | Into the number | Soft short whoosh |
| 17.4 | Into the end card | Soft short whoosh |
| 17.6 | unbundle.uk types | Light keys, then silence into the loop |
