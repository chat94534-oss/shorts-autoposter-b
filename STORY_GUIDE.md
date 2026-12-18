# Final Seconds story guide (for whoever refills topics.json)

Every video is one entry in `topics.json` (a JSON array): the narration lines plus a shot plan. The renderer
(`scene/`, three.js in Remotion, no GPU) turns it into a 1080x1920 Short with the recurring hero, word-by-word
captions, a red countdown clock, an original tension bed and sound effects. `make_video.py` only picks entries that
have `lines` and `shots`. Keep 20+ unused plans in the bank (3 post per day).

## Top level
- id (kebab), format, title, description, tags, keys (caption words shown in yellow), lines, shots
- optional series + part (same rules as RB: id "<series>-<part>", title ends "(Part N)")
- verdict: "survive" | "die" | "depends" (logs only)
- timer: seconds the red on-screen countdown starts from. Omit it and the clock counts down over the whole
  video, hitting 0:00 on the last word. 0 hides it.

## Formats (rotation in make_video.py: scenario, choice, scenario, myth)
- scenario: "Would you survive X?" / "You have N seconds before X." The danger, the wrong instinct, the right moves, the outcome.
- choice: A or B, which one saves you, then the answer.
- myth: the advice everyone knows that gets you killed, and what works.

## Script rules
- Voice: en-US-AndrewMultilingualNeural (the channel's voice), faster, about 190 wpm.
- 28-34 s: about 90-110 words over 12-18 lines. Second person ("you"). The first words state the danger.
- No end card: the video loops, so the last line leads back into the opener (a "would you survive?" or a choice question).
- Each line gets its own shot; long lines get two (a cut every 1.5-2 s).
- `make_video.py` logs a note when a render lands outside 28-36 s.
- No "#shorts" in titles, never "Roblox". Facts must be true.

## Shot fields (as in RB)
line, w, set, cam, on, with, acts, crowd, stickers, fx, board, props. `set` carries over until it changes.

### Sets and spots (`at` can also be [x, z]; characters are about 5.4 units tall)
- ocean: c l r boat far fin deep (open sea, a small boat; people in the water use act "sink")
- forest: c l r ridge gully clearing creek far_l far_r (pine slope)
- mountain: c l r peak crevasse rock tree cabin far_l far_r (snow)
- desert: c l r dune rock shade far_l far_r
- city: c l r door car alley table far_l far_r (tall buildings)
- room: c l r table door window bed couch (apartment interior)
- cave: c l r pool exit ledge far (dark)
- lake: c l r hole shore far_l far_r (frozen lake)
- jungle: c l r river bank tree far_l far_r
- studio: c l r back far_l far_r (dark studio with a big screen; `board` sets the screen text, for numbers and facts)

### Cast
you (the hero, always "you"), buddy (a friend who makes the wrong move), ranger, diver, pilot, medic, local.
`crowd` works as in RB (mostly city and room).

### acts
Same as RB (at, expr, pose, talk, face, scale, prop, lift, grow) plus `sink` (0-1: how deep the character is in
water, snow or sand; persistent). expr and pose lists are the same as RB.

### cam
Same as RB: wide drone medium close two ots low crane pull push top pov.

### Props
Don't put a set prop on the same spot as a cast member: the renderer pushes it behind them. A moving prop (`to`)
stops about 4.5 units short of its target so it doesn't swallow whoever stands there.
For two characters facing each other use `cam: "two"` or `"ots"`; `medium`/`close` swing off their line.
- Held (`prop`): RB's list plus rope flare lifejacket map bottle match knife whistle compass flashlight extinguisher.
- In the set (`props: [{name, at, scale, to}]`; `to` is a spot it moves to over the shot, for charging animals or a
  wave rolling in): shark bear croc snake bees hippo moose boulder wave tornado fire crack raft log car tree crate.

### fx
RB's (shake flash zoom night rain snow redalert slowpush freeze) plus fire smoke quake wind waterrise underwater
lightning dark heat cold.

## Check a plan locally without TTS
`python make_video.py --no-upload --plan topics.json --id <id> --words w.json` (w.json = word timings:
`[{"w": "You", "line": 0, "s": 0.0, "e": 0.2}, ...]`). Pushing to a `claude/**` branch runs the `test-render`
workflow, which builds one video with real TTS and keeps it as an Actions artifact for 3 days.
