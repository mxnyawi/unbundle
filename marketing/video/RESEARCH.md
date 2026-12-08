# What a launch video on X needs: the review checklist

Gathered on 8 December 2026 from X's own guidance, launch post-mortems, and
the motion skills the reference tweet lists. Both reviews run against this
list. [V] marks a lead from a vendor or an anecdote rather than a rule.

## From X

- Specs: H.264 High, yuv420p, 30 fps recommended (60 max), AAC audio, at
  least 5 Mbps (docs.x.com/x-api/media/quickstart/best-practices).
- 16:9. Cluely (13.35M views), Shortcut (3.73M), Cofounder 2 (4.72M) and EPTA
  (182K, an 18 s text-and-motion video) were all 16:9, measured through
  ScrapeCreators.
- Up to 30 s organic; keep a 15 s or shorter cut for paid promotion
  (business.x.com video views and vertical ads pages).
- The hook and the product's name on screen within 3 s; readable in the
  first 2 s, which is when X counts a view; frame 0 is the thumbnail [V].
- Videos under 60 s loop, so the last frame should cut cleanly to frame 0.
- Every line works with the sound off: burned-in text.
- No yes/no questions; put a real input in the question [V].
- First scene shows the problem, the last gives one call to action
  (anthropics/skills video-explainer-maker).
- Every claim provable (Cluely's false figure backfired).

## From the GitHub skills

- remotion-dev/skills:
  - frame-driven motion only, no CSS transitions;
  - times written as seconds × fps;
  - clamp interpolations;
  - fonts loaded at the top level;
  - headline at least 84 px and support at least 44 px on a 1080 px frame;
  - safe margins of 80 px at the sides and 100 px top and bottom.
- heygen-com/hyperframes:
  - Beats: a hook, a reveal at 20–30% of the way in, the payoff at 60–80%, and an end card held 2–3 s.
  - Frame 0 is never black and never a logo.
  - Lines: at most 6 words, one line at a time, no full stops. A line holds for 0.5 s plus 0.3 s per word.
  - Banned words: "Introducing", "seamless", and "in seconds" unless measured.
  - Exits are 40–50% shorter than entrances. Words stagger 60–120 ms apart.
  - Springs: a damping ratio of 0.7–0.85. No bounce on UI, and opacity never bounces.
  - Transitions: 3–5 kinds, each caused by something on screen.
  - Nothing is static for more than 3 s.
  - Text is at least 2.6% of the short side (28 px at 1080).
  - Banned looks: glow, purple-to-blue gradients, glass cards, every element fading and sliding up, and a logo docked in a corner.
- lemomo-ai/lemo-opuscar:
  - Hook in 3 s, and the ending echoes the opening.
  - One acceleration and one breath.
  - To go fast, use fewer words, not shorter holds.
  - No blank frames in transitions.
- pbakaus/impeccable:
  - One authored focal moment, not identical fades everywhere.
  - No hero-metric template (big number, small label, accent).
  - Exits faster than entrances.
- heydamir/unslop:
  - Things morph rather than swap, and changes run as a wave a few dozen ms apart.
  - No bouncy springs. No hype words or exclamation marks.
- This repo (CLAUDE.md): no logos or brand colours (names as plain text),
  money as pounds with pence, and every figure checked by `verify.ts`.

## Conflicts and how they're settled

- hyperframes says "no logo docked in a corner", while X says "branding in
  3 s". Settled by naming unbundle in the copy by 3 s and keeping the
  wordmark small.
- hyperframes says "no full stops", while the app writes in sentences.
  Video lines drop the full stop.
