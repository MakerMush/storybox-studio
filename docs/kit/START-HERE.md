# Storybox Studio build kit

## What's in here
- `SPEC.md`: the full build spec. Claude Code reads this.
- `mockup/Flats.dc.html`, `mockup/Main.dc.html`: the approved mockups. Port the logic and look; don't port the "dc" runtime.

## Before you start (5 minutes)
1. Make a GitHub repo `storybox-studio` (private is fine for now) and clone it to your Mac.
2. Unzip this kit into the repo as `docs/kit/`.
3. In Terminal: `npx @google/clasp login` and sign in with your **Cannon** Google account. (Use `npx @google/clasp` anywhere you'd type `clasp`; no global install needed, which avoids Mac permission errors.) The script has to live in Cannon's Google, even though Claude Code runs on your personal Claude account.
4. Turn on the Apps Script API: script.google.com > Settings > Google Apps Script API: On.
5. Keep student names out of this chat. You'll paste the roster into the Sheet yourself.

## Saving usage
- Start Claude Code in the repo folder, then `/model sonnet`. Switch to Opus only if Sonnet gets stuck on the flats geometry.
- Run `/clear` between build steps (section 7 of the spec). Each step starts fresh from SPEC.md, so long histories don't pile up.
- You do the clicking and testing, then tell it what broke. Skip screenshot loops.

## Paste this as your first message

```
Read docs/kit/SPEC.md and skim docs/kit/mockup/. We're building Storybox Studio v1 as a Google Apps Script web app managed with clasp in this repo.

Start in plan mode: give me a short file plan and any questions that block step 1. Then build step 1 and step 2 only (roster gate, setup(), story plan saving to each student's Doc). Use `npx @google/clasp create --type sheets --title "Storybox Studio Control"` so it's bound to a new Sheet.

When step 2 works, stop. Tell me exactly how to deploy and test it with my account plus one test roster row. Keep explanations short. No em dashes in any UI copy.
```

Next sessions (after `/clear`):
- "Read docs/kit/SPEC.md. Steps 1-2 are done and deployed. Build step 3, the Flats designer port, using docs/kit/mockup/Flats.dc.html. Get one correct SVG export working first, then the rest of the UI."
- "Read docs/kit/SPEC.md. Steps 1-3 are done. Build steps 4 and 5, then step 6 (README)."

## After the coupon test
Open the Sheet > Settings and enter the real `ply_thickness_in` and `kerf_in`. Every student's export uses them right away.
