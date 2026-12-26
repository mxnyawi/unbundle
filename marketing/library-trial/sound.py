"""python3 sound.py <name>: lays the library's music and effects under a drawn film and exports it."""
import glob, json, os, subprocess, sys
import numpy as np
S, LIB, SR = os.environ["WORK"], os.path.expanduser("~/ai-video-library"), 48000
def read(f, ss=0, t=60):
    return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-ss", str(ss), "-t", str(t), "-i", f, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], check=True, capture_output=True).stdout, np.float32).reshape(-1, 2)
music = lambda n: glob.glob(f"{LIB}/music/**/{n}*.mp3", recursive=True)[0]
fx = lambda n: f"{LIB}/sfx/synth/{n}.mp3"
PENS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pens.json")          # when the whiteboard hand writes
pens = [(a, "marker", .5, min(b - a, 1.2), k * .37 % .4) for k, (a, b, *_) in enumerate(json.load(open(PENS))[1])] if os.path.exists(PENS) else []
FILMS = {
    "seal": (17.4, "afro-pop-plucks", 9.6, .5, [(.3 + k * .3, "paper-flick", .5) for k in range(4)] + [(4.35, "nope", .35), (6.0, "whoosh-fast", .4), (6.35, "pop-up", .4), (9.3, "pop-up", .45), (10.6, "record-scratch", .4), (13.3, "whoosh", .4), (13.75, "success", .35)]),
    "apple": (21.3, "warm-light-guitar-beat", 1.9, .42, pens + [(17.21, "paper-slide", .5)]),
    "vote": (18.2, "kitchen-groove", 10.0, .75, [(1.3, "pop", .4), (3.3, "whoosh-fast", .35), (6.8, "swoosh-in", .4), (7.5, "hit", .6), (7.6, "success", .3), (10.2, "whoosh-fast", .35), (10.35, "pop", .4), (11.8, "pop", .4), (12.8, "nope", .25), (14.8, "whoosh", .35), (15.0, "chime-up", .3)]),
    "rook": (15.6, "dark-pop-trailer", 3.3, .75, [(1.55, "whoosh", .4), (3.15, "whoosh-big", .6), (6.12, "rewind", .8), (8.75, "hit", .8), (12.6, "whoosh-out", .4), (12.9, "ding", .2)]),
}
name = sys.argv[1]
long, track, start, vol, ev = FILMS[name]
n = int(long * SR); mix, dip = np.zeros((n, 2)), np.ones(n)
def lay(x, at, g, duck=0.0):
    i = int(at * SR); x = x[:n - i] * g; mix[i:i + len(x)] += x
    if duck: dip[i:i + len(x)] = np.minimum(dip[i:i + len(x)], 1 - duck * np.exp(-np.arange(len(x)) / SR * 6))
if name == "rook":                                            # the fight's own sound, where the film plays it at its own speed, and the blow again in the replay
    fight = f"{S}/rook/full/b-pick.wav"
    lay(read(fight, 57 / 30, 2.6), 3.5, .9, .5); lay(read(fight, 66 / 30, 2.4), 8.7, .8, .5)
for at, kind, g, *cut in ev:
    x = read(fx(kind)).copy()
    if cut: x = x[int(cut[1] * SR):][:int(cut[0] * SR)].copy(); f = min(len(x), 2400); x[len(x) - f:] *= np.linspace(1, 0, f)[:, None]
    lay(x, at, g, 0 if kind == "marker" else .25)
bed = read(music(track), start, long)[:n]; mix[:len(bed)] += bed * vol * dip[:len(bed), None]
k = int(.7 * SR); mix[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
import scipy.io.wavfile as wf
wf.write(f"{S}/lab/{name}.wav", SR, (mix / np.abs(mix).max() * .95).astype(np.float32))
j = subprocess.run(["ffmpeg", "-hide_banner", "-i", f"{S}/lab/{name}.wav", "-af", "loudnorm=I=-14:TP=-2:LRA=9:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
m = json.loads(j[j.rindex("{"):])
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{S}/lab/{name}-raw.mp4", "-i", f"{S}/lab/{name}.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af",
    f"loudnorm=I=-14:TP=-2:LRA=9:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']},alimiter=limit=.8:level=0", "-ar", "48000", "-c:a", "aac", "-b:a", "256k", "-t", str(long), "-movflags", "+faststart", f"{S}/lab/{name}.mp4"], check=True)
print("made", name)
