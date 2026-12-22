# Short-form video autoposter

Builds vertical survival Shorts from a topic bank of story plans: narration via edge-tts, a blocky 3D render
(three.js in Remotion with software GL, no GPU), word-by-word captions and a countdown clock, then a scheduled upload.
Runs entirely on GitHub Actions. How to write plans: `STORY_GUIDE.md`.

## How it runs
One generation run per day builds every slot at once and hands each video to the
platform's own scheduler (5 a day), so a missed cron costs nothing: later runs measure the
gap from what actually posted and fill only what is missing. Nothing ever posts outside 10:30 AM - 9:30 PM ET.

A plan is claimed on `main` before its video uploads (`ledger.py`), so no plan can post twice: if the claim can't be
saved, nothing uploads. `python -m unittest test_no_repeats` checks this. Expect one `claim:` commit per post.

## Configuration
Credentials are supplied as repository secrets and are never committed. Copy the
OAuth client into place and run `youtube_authorize.py` once to mint a token.

## Local use
    cd scene && npm ci && cd ..
    python make_video.py --no-upload     # build only, keeps its output in out/
    python make_video.py --fill-day      # build and schedule the day

Logs are redacted in CI (`REDACT_LOGS=1`) because Actions logs are public.
