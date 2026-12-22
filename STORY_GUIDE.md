# Final Seconds story guide (for whoever refills topics.json)

Every video is one entry in `topics.json` (a JSON array): the narration lines plus a shot plan. The renderer
(`scene/`, three.js in Remotion, no GPU) turns it into a 1080x1920 Short with the recurring hero, word-by-word
captions, a red countdown clock, an original tension bed and sound effects. `make_video.py` only picks entries that
have `lines` and `shots`. Keep 70+ unused plans in the bank (5 post per day, so two weeks; user's call, Dec 21).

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
water, snow or sand; persistent). expr and pose lists are the same as RB, including `power` (braced charging
stance) and `fist` (punch forward). `aura` (red purple blue gold green white pink; `""` clears it, persists) puts
glowing flames around a body: use it sparingly, for an adrenaline beat or a "you made it" ending.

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
lightning dark heat cold, plus RB's sparkle (twinkles). Soft dust motes float in shots with no other particles.

### Look (Dec 20 2026, same cinematic engine as RB)
Rounded blocks, soft physically lit materials with a rim light, depth of field on the shot's subject, a little
bloom, ACES grade, anime-style faces and layered outfits (the hero wears an open rust jacket over a tee). The
channel keeps its own identity on top: Anton uppercase captions, the red countdown clock, the dark vignette and
per-set moody skies. Close-ups frame the face mid-screen, under the clock.

## Check a plan locally without TTS
`python make_video.py --no-upload --plan topics.json --id <id> --words w.json` (w.json = word timings:
`[{"w": "You", "line": 0, "s": 0.0, "e": 0.2}, ...]`). Pushing to a `claude/**` branch runs the `test-render`
workflow, which builds one video with real TTS and keeps it as an Actions artifact for 3 days.

## Writing what wins (from Dec 17 2026 research on survival Shorts)
- Titles that win: "How To Survive X", "Would You Survive X?", "X, Y, Or Z? Pick One", and myth titles
  "If X, Don't Y". Title case, one emoji at the end.
- Myth openers: line 1 is "If [danger], don't [the move everyone knows]." Then the wrong move played out by
  `buddy`, the real fix in 3-4 short lines, one hard number on the studio screen (`board`), and a question.
- Choice plans: offer three options in line 1, then rank them worst to best, with the surprise last
  ("#3 OVERPASS", "#2 CAR", "#1 DITCH" on the studio board). End with "So, which one did you pick?"
- Scenario plans: the danger + the clock in line 1 ("You have 60 seconds"), buddy makes the wrong instinctive move,
  then the right moves as a ladder (one beat per line, set or cam change each beat), then the outcome.
- `buddy` always makes the common mistake so the viewer can feel smarter. `you` makes the right call.
- Every plan has at least one studio shot with a number on the board (a stat, a time or a rule).
- Series: 3 parts, all `scenario`. Every part except the last MUST end on a cliffhanger: the last line drops a new
  danger and stops before the outcome, so the viewer can't tell if you live (e.g. "And you're not breathing.",
  "And two eyes come up."). Never resolve it, recap it or ask the loop question in a non-final part. The last shot
  gets a "PART N+1" sticker on the final word. The next part opens by resolving that cliffhanger in its first line.
  Only the final part ends on the loop question. Start a new series whenever no series has unused parts left.
- Saturated (skip): lost in the forest, zombie apocalypse, monster/legend match-ups, cold-weather gear, falling elevators.
- Expressions: never expr "scared" (it is a pose). Never put a set prop on the same spot as a character unless
  the character is inside it (a car) or it surrounds them (bees).
