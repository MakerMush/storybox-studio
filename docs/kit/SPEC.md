# Storybox Studio v1: Build Spec

Owner: Mush Hughes (The MiLL, Cannon School, Concord NC)
Course: "Storybox: An Imagineering Design Lab," Winterm, Mon Jan 4 to Fri Jan 8, 2027. 12 students in grades 9-12, solo-taught, not assessed. Students are in the MiLL every day, Mon to Fri, 8:25-10:45 and 12:00-2:30 (lunch 10:45-12:00).
Hard deadline: sign-in and the story plan working by **Mon Jan 4, 12:40 pm**. The Flats designer saving SVGs by **Tue Jan 5, 8:35 am**.

## 1. What this is

Each student builds an 18 in plywood cube: an interactive diorama that recreates the *feeling* of a moment from media. A guest walks up, presses a button, and light, sound and motion play out. Inside the box are up to three laser-cut "flats" (layered silhouettes) at close, medium and far depths.

Storybox Studio is the student web app. In v1 it does two things:

1. **Story plan.** Students type their plan in the app, and it saves to *their own Google Doc* in a teacher-owned Drive folder.
2. **Flats designer.** Students design their three flats, and the app writes laser-ready SVGs (for LightBurn on a Thunder Laser Nova 51) into their Drive folder.

It is also a showcase of AI-assisted teaching for other teachers, so it should be self-contained, Google-organized, and easy for another teacher to set up from the GitHub repo.

## 2. Architecture

- **Google Apps Script web app** (HtmlService), bound to a Google Sheet ("Storybox Studio Control").
  - Deploy: Execute as **me** (Mush). Access: **anyone in the Cannon School domain**.
  - Identity: `Session.getActiveUser().getEmail()`, checked against the Roster tab. This works because the users are in the same Workspace domain. Unknown email: a friendly "you're not on the Storybox roster, find Mush" screen.
  - Teacher: any email listed in Settings `teacher_emails` gets the Teacher view.
- **Source on GitHub** (suggested repo: `makermush/storybox-studio`), managed with `clasp`. The README walks another teacher through: copy the sheet, paste or `clasp push` the script, run `setup()`, deploy.
- Optional stretch: a GitHub Pages demo of the Flats designer alone, with download instead of Drive save. Same front-end code, with the `google.script.run` calls swapped for a local adapter. Only do this if there's time left.
- No student data ever goes in the repo. The roster lives only in the Sheet.

### Sheet tabs

| Tab | Columns / contents |
|---|---|
| **Roster** | `email`, `first_name`, `last_initial`, then auto-filled by `setup()`: `folder_id`, `plan_doc_id`, `flats_folder_id`, `last_seen`, `plan_pct`, `flats_saved`, `svgs_ready` |
| **Settings** | key/value rows (see section 5) |
| **Log** | timestamp, email, action (sign-in, save plan, save flat, export svg), detail |

### Drive layout (all owned by Mush)

```
Storybox (existing folder, ID set in Settings root_folder_id)
  Students/
    <First L>/
      <First L> - Story Plan   (Google Doc)
      Flats/
        <First L> - Close.svg
        <First L> - Medium.svg
        <First L> - Far.svg
        flats.json             (designer state, for reloading)
```

Script functions (teacher-run from the sheet's custom menu "Storybox"):
- `setup()`: makes any missing student folders and docs from the Roster. Safe to re-run.
- `shareFoldersWithStudents()`: Friday handoff. Adds each student as an editor on their own folder, so they can keep it or "Make a copy." It never shares one student's folder with another.
- `exportStatus()`: refreshes the status columns.

## 3. Screens

Mobile-friendly, but designed for Chromebooks/laptops and the classroom smartboard. Keep the visual identity of the mockups in `mockup/` (warm, maker, the `#2C6B4B` green accent). Student-facing copy should be clear, encouraging and a little nerdy. **No em dashes or en dashes anywhere in UI copy**; use colons, hyphens or semicolons.

1. **Sign-in gate**: automatic; shows "Hi, <first_name>!" or the not-on-roster screen.
2. **Home ("My Box")**: progress for Story plan, Flats (Close/Medium/Far) and "Cut files ready," a button to open my Drive folder, the day's big beat (from Settings `today_beat`, which Mush edits each morning).
3. **Story plan**: structured fields, autosaving with debounce plus a visible "Saved to your Doc ✓":
   - My moment (what happens), Source (film/game/book/song), Why it hits (the feeling, in one sentence)
   - Beats: 3 to 5 short lines (what the guest sees, in order)
   - Guest lens: What does a guest notice from 10 feet away? What do they do? What do they feel afterward?
   - Light / Sound / Motion: one short box each
   - Cue sheet: table of up to 6 rows: cue #, trigger, light, sound, motion, duration
   - Save path: store the JSON (in a hidden sheet tab `Plans` keyed by email, or as a JSON file in the folder), and **regenerate the student's Doc body** from it with nice headings. The Doc is the readable copy; the JSON is the source of truth for reloading the form.
4. **Flats designer**: port of `mockup/Flats.dc.html` (section 4). Save writes `flats.json` plus three SVGs to the student's Flats folder; there is also a direct "Download SVG" button.
5. **Lights prompt card** (static page): the text in section 6. Copy-to-clipboard buttons.
6. **Teacher view** (teacher emails only): one row per student with last seen, plan %, flats saved, SVGs ready, links to the folder/Doc/SVGs; a "cut queue" sorted by who has SVGs ready; a Settings editor for the section 5 values.

## 4. Flats designer: port the mockup's logic

`mockup/Flats.dc.html` is a working prototype built on a proprietary "dc" design-canvas runtime (`support.js`, `data-dc-script`, `renderVals`). **Do not port the runtime.** Extract the designer's logic and UI into plain HTML/JS that fits HtmlService (one `Index.html` plus `include()`d partials is fine). Preserve what works: the layer panel, thirds toggles, the shape library, snapping, trace-from-image with a threshold slider, the checks, and the squint test. `mockup/Main.dc.html` shows the approved main-board layout and look.

### Geometry rules (from the course framework)

- Box: 18 in cube, side opening, 5 mm ply (real thickness from Settings). Six panels; the left wall, right wall and false floor have slots/notches. The shells are pre-cut by Mush, so **v1 generates flats only**.
- **Pre-cut mode only in v1** (12 students): three fixed stations at depths from Settings (placeholders 4, 9, 14 in from the front). The depth slider is hidden, and the optional 4th "Extra" flat is off.
- Each flat has three thirds (left, middle, right) that the student toggles. An enabled third has a base band with **one bottom finger** centered in that third (the false-floor slots sit at 1/6, 1/2 and 5/6 of the width). Allowed: any combination, including middle alone or left+right as two separate pieces.
- Top side tabs go into the wall notches, only where the silhouette covers the top corner zone.
- Parts can extend into a disabled third as long as they connect to the base band or a wall tab. A part touching neither gets flagged as "hanging in the air."
- The student designs the skyline (top edge) and the openings (solid vs cutout). Parts can be placed freely in XY, rotated, and switched between solid and cutout; Shift keeps proportions; snapping to edges, thirds and other parts is on by default.
- Basic shapes first (circle, square, equilateral triangle), then premades (hill, peak, building, house, castle, tree, spire, bar, oval, window, arch).
- Checks before saving: connected to floor or wall, no part thinner than `min_part_width`, cutouts inside solid parts, fingers and tabs present. Errors block export; warnings (for example "one-finger partial may wobble") don't.
- Squint test: a blurred, high-contrast preview for judging the flat from 10 feet.

### SVG output for LightBurn

- One SVG per flat, true size: `width`/`height` in **inches**, with a matching `viewBox`.
- The outline and all cutouts are **cut** paths: stroke `#FF0000`, stroke-width 0.001in, no fill. Optional face art (if a student adds engrave marks later) goes on a separate black layer. v1 can skip engraving.
- Finger width uses the Settings value; **finger thickness and the matching slot math use Settings `ply_thickness` and `kerf`**, so nothing is hard-coded until Mush's coupon test. The slot width on the box is thickness minus kerf, so fingers are cut at nominal size.
- Combine everything into one closed path per piece where possible (LightBurn handles boolean'd outlines better than overlapping shapes). Use a small polygon-clipping library if needed (for example `polygon-clipping` or Clipper, inlined).
- File names: `<First L> - Close.svg`, etc.

## 5. Settings (teacher-editable, all in the Settings tab)

| key | default | note |
|---|---|---|
| root_folder_id | (Mush fills in) | Storybox Drive folder |
| teacher_emails | mushhughes@cannonschool.org | comma list |
| box_inner_in | 18 | |
| ply_thickness_in | 0.18 | replace with the caliper measurement |
| kerf_in | 0.008 | replace with the coupon result |
| station_depths_in | 4, 9, 14 | placeholders |
| floor_slot_positions | 1/6, 1/2, 5/6 | of width |
| finger_width_in | 1.0 | |
| finger_depth_in | = ply thickness + 0.02 | |
| tab_height_in | 0.75 | |
| min_part_width_in | 0.25 | update after a test cut |
| today_beat | "Mon: What moment?" | shown on Home |

## 6. Lights prompt card (static page text)

> **Get your lights talking.** Your strip is plugged into the micro:bit on **P1**. Your button is on **P12**. Your servo is on **P2**.
>
> Paste this into Gemini or Flint, then fill in the brackets:
>
> "I'm using a BBC micro:bit V2 with MakeCode and the neopixel extension. I have a strip of [30] WS2812B LEDs on pin P1, a servo on P2, and a button on P12. When the button is pressed I want: [cue 1: what the lights do, colors, how long], then [cue 2], then [cue 3]. When it's done, go back to [idle look]. Give me MakeCode JavaScript I can paste into the JavaScript tab, and explain each part in one sentence."
>
> **If it doesn't work:** tell the AI exactly what happened ("the lights stay off," "only the first LED turns on," "the servo jitters"). That's debugging, and it's the real skill.
>
> **Pop the hood:** switch to Blocks and find the part that sets the color. What number would you change to make it warmer?

## 7. Build order and cut line

1. Apps Script skeleton, Sheet tabs, roster gate, `setup()` folders/docs, Log. **(Mon 12:40 must-have)**
2. Story plan with Doc save and reload. **(Mon 12:40 must-have)**
3. Flats designer port, checks, SVG export, save to Drive. **(Tue 8:35 must-have)**
4. Teacher view and Settings editor, cut queue.
5. Lights prompt card page.
6. README for other teachers; clean the repo; GitHub push.
7. Stretch, only if 1 to 6 are solid: GitHub Pages standalone demo, 3D guest view (orbit, exaggeration slider), Lights designer that writes MakeCode.

If time runs short, cut from the bottom. Never ship a half-working Flats export; a plain one that is correct beats a fancy one that is wrong.

## 8. Testing

- Mush tests with his own account plus one test row in the Roster.
- Flats: export one flat of each type and open it in LightBurn. Check that it imports at true size and the fingers measure right. Then cut a coupon flat and drop it into a scrap slot.
- Don't loop on automated screenshots; ask Mush to click through and report.
