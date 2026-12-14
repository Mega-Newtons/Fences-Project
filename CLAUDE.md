# Project: Fences website

School group project: an interactive website presenting our analysis of August Wilson's *Fences*. The site IS our presentation. The teacher clicks through it on the projector while we read our text aloud, and she reads the text herself too. So: full text always on screen, beautiful, and easy to navigate for someone who has never seen it.

You help me code it. All text lives in `content.md`. Use it word for word. Never rewrite, shorten, or add to our analysis. `[NEEDS TEXT]` = placeholder, show as gray italic.

## Stack
- Plain HTML, CSS, JS. No frameworks, no build step (the only script is `tools/build-content.js`, which turns `content.md` into `js/content.js`).
- three.js r170 for 3D, GSAP for camera moves and transitions.
- **All 3D geometry is built in code** (procedural meshes + canvas-drawn textures). There are no `.glb` files, no GLTFLoader, no Draco/meshopt, no texture files.
- Teacher's device: Surface laptop, touchscreen, high-DPI, probably Edge. Taps must work everywhere, nothing may depend on hover (hover styles only inside `@media (hover: hover)`), 3D pixel ratio capped at 1.5, test in Edge (Chromium).
- Hosting: GitHub Pages from the default branch, root folder (see Hosting). Use relative paths only, and match file-name case exactly (Pages is case-sensitive, Windows is not).
- Windows: `.gitattributes` keeps LF endings; `tools/build-content.js` accepts CRLF `content.md`. Run locally with VS Code Live Server (no Python/Node needed).
- Everything is self-hosted. No CDN links anywhere: `vendor/` (three, GSAP) and `fonts/` (woff2). School networks may block CDNs.
- Must run smoothly on a school laptop + projector (and a Chromebook).
- Run with a local server (VS Code Live Server or `npx serve`), not by double-clicking index.html.

## Files
```
index.html
css/style.css
js/main.js            navigation, cards, timeline, scoreboards
js/led.js             LED text helper (ghost segments + lit digits)
js/content.js         GENERATED from content.md (node tools/build-content.js). Never edit by hand.
js/scene.js           SHELL, loads first and is small: loading bar (fence boards), Skip 3D / Show 3D button,
                      still pictures, automatic fallback. Imports scene3d.js only when 3D is on.
js/scene3d.js         the 3D: renderer, camera rig + presets, stop table, world switching, hotspots,
                      fence toggle, build timing (?debug). Exports setActive(on).
js/worlds/two-yards.js farm (1918) + Maxson house/yard, ported from reference/fences-two-yards.html.
                      Top: original modelling code, kept as written. Bottom: readable site code
                      (LOOKS lighting presets, setHouseState: fence fraction/gate/bag/weathering, update).
js/worlds/prison.js   prison exercise yard, 1930s, ported from reference/prison-yard-1962.html
                      (original code kept as written; no bus/pickup/floodlights; cold faded DAY only)
content.md            all text
tools/build-content.js
vendor/three/         three.module.min.js + addons/controls/OrbitControls.js + addons/utils/BufferGeometryUtils.js
vendor/gsap/          gsap.min.js, ScrollTrigger.min.js
fonts/                woff2 + fonts.css
images/               stop-1.jpg … stop-6.jpg: one still per stop, rendered from the 3D scene (stage size 1100x904)
reference/            original standalone scene files. Source to port from. Not loaded by the site.
```

## Look
- 1957 Pittsburgh backyard. Wood #6B4F3A, whitewash #EDE6D6, brick red #9C3B2E, dusty sky #B8C4C9, ink #2B2520.
- LED scoreboards (timeline + all scoreboards): board #0A0A09, lit amber #FFB000, unlit segments amber at 10%, white labels #F4F1E8.
- Fonts (self-hosted in `fonts/`): Zilla Slab for headings, Source Serif 4 for body, Oswald for scoreboard labels, DSEG7 Classic (OFL) for LED digits. Special Elite and Allerta Stencil are only for canvas textures inside the prison scene.

## Layout
- Left ~55%: 3D scene. Right ~45%: text panel styled like a clean cream page. Text column max 65ch, 19px, line-height 1.6.
- Bottom: timeline bar, always visible.
- Top-left: "Contents" button, opens the contents scoreboard.
- Under 900px wide: 3D on top (40vh), text below.

## Site map: 6 timeline stops
Each stop has cards (see content.md). Each card shows its rubric tag in small caps (e.g. "Part 3 · Dramatic Choice #2").

One shared `WebGLRenderer`. Three worlds, built lazily: `farm`, `house`, `prison`. The house world is reused for stops 3–6 and changes state per stop.

| Stop | World / state | Fence | Lighting | Cards |
|---|---|---|---|---|
| 1 · Where Troy's From | `farm` (Alabama, 1918) | none (farm rail fences only) | hazy, faded, sepia (memory) | 1.1 Title · 1.2 Question · 1.3 Thesis · 1.4 Evidence #1 · 1.5 Troy's Father |
| 2 · Prison | `prison` (state penitentiary, 1930s) | prison walls + chain-link (built in) | cold, faded | 2.1 Context |
| 3 · 1957, Act I | `house` 1957 | a few boards (~15%) | warm afternoon | 3.1 Dramatic Choice #1 · 3.2 Dramatic Choice #2 · 3.3 Evidence #2 · 3.4 Troy |
| 4 · Act II | `house` 1957, next morning | half built (~50%) | cooler, overcast | 4.1 Fence Interpretation 1 (Rose's / Troy's view toggle) · 4.2 Evidence #3 · 4.3 Rose |
| 5 · Cory Leaves | `house` 1958 | finished, gate shut, Cory's things outside | dusk | 5.1 Fence Interpretation 2 · 5.2 Complexity |
| 6 · 1965, Troy's Death | `house` 1965 | finished, weathered | gray morning | 6.1 FRQ · 6.2 Reflections · 6.3 Closing |

Fence stages = how many boards are up. Posts and rails always stand; boards appear (instanced, animated) as a fraction of the total. The fraction is a per-stop setting in `scene.js`, not a model file.

### Decisions
- Prison scene: 1930s, cold faded day lighting only. Bus, pickup and floodlight poles removed. The original's title card and HTML title are not ported. The RNG seed `rng(1962)` stays so the layout doesn't change. Baseball game kept (Troy learns to play there).
- Background build order: while stop 1 is up, build prison, then house.
- Card 2.1 text is written by the group. Leave it `[NEEDS TEXT]`.
- Card order: Part 3 shows Dramatic Choice #1 then #2, both at stop 3 (Act I). The cards follow the rubric order inside each part; stops follow the story.
- Stop 5: no Cory figure exists in the house world. Put a duffel bag with his things outside the shut gate. Card 5.1's visual-choice text points at it.
- Stop 6: gate stays ajar.
- Hotspots: during the presentation show only the pins linked to the current card. Hide the rest.
- Loading: build the house world in the background while stop 1 is on screen. If still slow on a school laptop (tested after step 3), bake canvas textures to image files or generate them at half resolution.

## Hosting (GitHub Pages)
- Site URL once enabled: `https://mega-newtons.github.io/Fences-Project/`. Deploys straight from the repo files (no build): `.nojekyll` is in the root so Pages serves everything as-is.
- Setup is a repo-settings change the session cannot make (the API is blocked here): Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: the default branch (`claude/sleepy-goldberg-wm7wrq` at the time of writing), folder `/ (root)` → Save.
- GitHub Pages needs a public repo on a free account (private repos need a paid plan). The repo is currently private.
- Pages serves what is pushed to that branch, so every push to it goes live. `reference/` (the original scene files) is served too, harmless.

## Navigation (the teacher drives it)
- Big Next / Back buttons at the bottom of the text panel. Arrow keys and space also work.
- Each card is split into labeled chunks (`####` in content.md, shown as small caps). Active chunk at full opacity, the rest ~55%. Next goes to the next chunk, then the next card, then the next stop. Clicking any chunk makes it active.
- New stop: camera flies to that scene (~1.5s), fence and lighting update, timeline updates.
- First load: one-line hint, "Click Next or the timeline to move through Troy's life."
- No name tags on analysis cards. Names appear only in the Reflections scoreboard.

## Components
**Timeline:** an LED scoreboard along the bottom (black board, amber 7-segment digits, white block-letter labels). Header row: FARM, PRISON, ACT I, ACT II, CORY LEAVES, TROY'S DEATH. One row labeled TROY with each stop's year in 7-segment digits (1918, 1930s, 1957, 1957, 1958, 1965), faint unlit segments behind every digit. Active stop: full brightness + thin amber outline. Past: dimmer. Future: dimmest but readable. Right side, after a divider: CARD, OF, PART for the current card (dash when the card has no Part). Click/tap/Enter on a cell = jump to that stop's first card. The lowercase "s" is a smaller glyph so 1930s never reads as 19305. Code: `js/led.js` (LED text) + `.led-*` classes in `css/style.css`; build with `Led.render()`.

**Text panel**
- Quotes from the play (in “ ”) render as callouts: larger italic, brick-red left border. If the card has a `Scene link`, clicking the quote flies the camera to that hotspot and pulses it.
- `==text==` = key sentence: marker highlight that draws in when the card opens.

**Hotspots:** pulsing pins on Porch, Tree (rag ball), Fence, Steps, Gate (`HOTSPOTS` + close-up `CAMERA_PRESETS` in `scene.js`, world positions, not named objects). A pin shows only while the current card has a `Scene link` to it, and pulses when it appears. Tap a pin or a linked quote callout = camera flies to the close-up, pin pulses, label shows. "Wide view" button (bottom-right of the scene) appears after any camera move or drag; Next/Back/timeline also return the camera to the stop's wide shot. Cards with Scene links: 3.1 Fence, 3.3 Porch, 4.1 Fence (toggle card), 4.2 Porch, 5.1 Gate, 5.2 Fence. Only 4.1 and 5.1 have quote callouts; the others link through their pin.
main.js ↔ scene.js events: `fences:stopchange`, `fences:cardchange` {sceneLink, fenceToggle}, `fences:navigate` (Next/Back/timeline), `fences:focus` {hotspot}.

**Fence toggle (card 4.1, found by the "toggle" note in content.md, not by number):** an LED board in the scene (bottom-left) with ROSE'S VIEW and TROY'S VIEW. Arriving on this card starts in Rose's view; leaving it hides the toggle and signs and restores stop 4's own camera and light. Rose's view = camera inside the yard looking at the house, the west fence along the left, light a little warmer than the Act II preset (`act2Rose`). Troy's view = camera on the street outside the half-built front fence, looking in, a little colder (`act2Troy`). Each view shows a painted sign nailed to the fence: "keep people in" (Rose, inside face of the west fence) / "nothing nobody want" (Troy, street side of the front fence); built lazily in `two-yards.js` (`showFenceSign`). Tapping Bono's quote on this card switches to Rose's view, Troy's quote to Troy's view. "Wide view" returns to the active view. No hotspot pin on this card (the toggle replaces it). Camera presets `roseView` / `troyView` use `exact: true` (no aspect pull-back) and a wider `fov`.
event: `fences:fenceview` {view}.

**Scoreboards:** same LED look as the timeline (`js/boards.js`, reusing `.led-*` classes and `Led.render()`). A short power-on flicker runs when a board first appears. No flip tiles. On cards 6.1 and 6.2 the board sits above the text (pinned while the text scrolls) and Next/Back step through its cells.
1. FRQ (card 6.1): header PROMPT, cells A–E in 7-segment letters. C (our choice) is always full brightness with an amber outline; the others are dim. Tap a cell = its prompt shows; C also shows Our Paragraph under it.
2. Reflections (card 6.2): rows GAURI, KAUSTUBH, NEEL; columns WILSON'S MESSAGE, CHARACTER, THE TITLE; each cell shows its question number. Opened cell = full, already-read = dimmer, unread = dimmest. First step shows the three questions. Tap a cell = that answer, with name + question on top; tap a name = all 3 of that member's answers.
3. Contents (top-left button): overlay board, rows PART 1–4, FRQ, REFLECTIONS, each showing the stops where it appears (computed from the card tags). Each stop number jumps to the first card of that part at that stop. Esc, CLOSE or tapping outside closes it.

Inline quotes: in a card with a Scene link, a full-line quote (5+ words) inside a paragraph is tappable like a callout; shorter ones ("like") stay plain.

**Ending:** after 6.3, camera pulls back slowly across all six scenes.

## Performance
- Loading screen: progress bar drawn as fence boards filling in.
- One renderer, one scene. Build worlds lazily: farm first, then idle-build the next stop's world. Hide (`visible=false`) worlds that are not on screen; dispose a world's geometry/textures when it is two or more stops behind and rebuild on demand.
- Texture generation is the expensive part (canvas drawing + normal maps, several seconds on a slow CPU). Build in chunks across frames so the page never freezes, and show progress.
- Cap pixel ratio at 1.5 (1.25 on Chromebook-class), shadow map 2048 max (1024 on low tier), no per-frame allocations, pause the render loop when the tab is hidden or 3D is skipped.
- Tier detection at startup: weak GPU, WebGL failure, or `prefers-reduced-motion` → lower settings or still images.
- Loading bar: a row of fence boards that rise as the scene builds (`loader` in scene.js; progress from the builders' `await step()` counts, `STEP_COUNTS` in scene3d.js — approximate, update if a builder changes a lot). Shown over the scene only; the text panel stays readable.
- "Skip 3D" / "Show 3D" button (top-right of the scene): pictures from `images/stop-N.jpg`, one per stop. The user's choice is remembered (localStorage `fences-3d`). In pictures mode scene3d.js is never downloaded or built.
- Automatic pictures: no WebGL; software rendering (`failIfMajorPerformanceCaveat`); GPU context lost; or under ~8 fps for 5 s once everything is built (remembered for the tab only, sessionStorage `fences-3d-auto`). A notice explains why and "Show 3D" tries again. `?3d` forces 3D and turns the slow-device checks off (use it for testing on software GL); `?skip3d` starts with pictures.
- Regenerate the pictures after changing a stop's look or camera: load `?3d` at 2000x1000, hide everything but the canvas, screenshot `#stage` at each stop (JPEG q80).
- All analysis text must stay readable and complete without the 3D.

## Build order (one step per session)
1. Layout, text panel, cards from content.md, chunks, Next/Back. No 3D yet. **(done)**
2. Timeline + switching stops. **(done, restyled as an LED scoreboard)**
3. Port the worlds into `js/worlds/`, one shared renderer, camera presets, lighting presets. **(done)**
4. All six stops + fence states.
5. Hotspots + quote-to-camera links. **(done)**
6. Scoreboards. **(done)**
7. Fence toggle. **(done)**
8. Loading screen, fallback, polish. **(loading screen + fallback done; Surface tuning notes + polish remain)**

## How we work
- One step at a time.
- Always say which file and where the code goes.
- Give complete functions or files I can paste. No "..." fragments.
- Code stays readable: clear names, short comments where useful. Caveman mode is for chat, not code.

## Communication style: caveman mode
- Extremely concise. Max useful info per token.
- Casual, like a dev friend. No formal language.
- No intros, conclusions, summaries, or filler.
- Don't repeat my question. Don't narrate what you're about to do. Just do it.
- Don't explain obvious stuff. Code over explanation.
- Bug fix: show the fix + the one essential reason.
- Short sentences. Fragments fine. Few bullets/headings.
- Never say "Certainly!", "Great question!", "Let's dive in!", "I hope this helps!"
- Works → say so in one sentence. Broken → name the problem, fix it.
- Ask questions only when genuinely necessary.

Default rule: think deeply, respond briefly. Caveman mode never means less accurate.
