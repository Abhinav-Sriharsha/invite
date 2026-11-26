# Abhiram & Trilokya: reception invitation

A mobile-first, scroll-driven reception invitation from the Anumanchi family. It's a static site with no
build step: open `index.html` through any static server (for example
`npx serve .`).

## Scroll journey

| # | Scene | Art | Transition out |
|---|-------|-----|----------------|
| 0 | Royal doors: the painted teak doors with brass rosettes, studs and ring handles, filling the screen | `door-l` / `door-r`: the door painting split down its brass centre strip | The doors swing inward in 3D, light floods in, and you step through the doorway (scrubbed, about 1.6 screens). In static mode the doors are skipped. |
| 1 | Invocation: Ganesha mark, "Anumanchi's Reception Invitation" | `r1` temple | An arch window opens from the gopuram doorway and grows onto the reception hall (scrubbed, about 1.2 screens) |
| 2 | Reception: Saturday 28 Nov 2026, from 7 p.m., Hotel Taj Tristar, Secunderabad, on an ivory card with a gold double border | `reception` hall painting | The card appears as the window opens; after a hold, it scrolls up like a normal page with the reception details directly beneath it |
| 3 | Reception details: one arch card with the date, time, venue, address and a Map button, then the family's sign-off | Ivory courtyard system (CSS/SVG) | One-time reveals as each block enters view |

**Auto-scroll.** The doors say "Tap to start". That tap starts the music and
plays the story: it glides to each scene once its text has settled, holds it
for 3 and 6 seconds, then drifts through the reception details at reading
pace (about half a minute in all). Phones set to reduce motion, including
many Android phones in battery saver, get the static page. There the first
scene says "Tap to start", and the auto-scroll moves from scene to scene the
same way. A real drag, the mouse wheel or the scrolling keys pause it; a tap
that wobbles a few pixels does not. The play/pause button in the bottom-left
corner resumes it, or replays from the top once the end is reached. The hold
points are `STORY` in `js/main.js`, and `PACE` sets the overall speed.

## Structure

- `index.html`: all content, in reading order. Scenes are plain sections.
- `css/site.css`: static layout by default. `html.motion` turns the story into
  one tall scroll track with a fixed (`position: sticky`) stage, where all the
  scenes and the transition layers sit.
- `js/main.js`: GSAP and ScrollTrigger timelines. It only runs when the visitor
  allows motion. If GSAP fails to load, it removes `html.motion` and the page
  stays static.
- `vendor/`: GSAP 3.15 (`gsap.min.js`, `ScrollTrigger.min.js`), used under the
  GSAP Standard License. That's about 46 KB compressed.
- `assets/scenes/`: the reference paintings with their baked-in text removed,
  as AVIF and WebP at 640 and 941 px wide. The page uses `s1-*` (the temple
  invocation), `reception-*` (the reception hall with the couple's monogram),
  `door-l` and `door-r` (the two halves of the door painting, 470 × 1672 each,
  split at the middle of the brass centre strip) and `lotus-strip`. The other
  scene images (save the date, Haldi, Sangeet, the couple, the Sumuhurtham,
  the venue and the joined hands) and `assets/muhurtham.ics` are kept for the
  earlier full wedding invitation, but this page no longer loads them.
- `assets/audio/song.mp3`: "Ramachakkani Sita" from Godavari, trimmed of its
  silences, with a gentle fade in and out, 96 kbps. It loops through the
  whole invitation and is on by default: `js/music.js` plays it on load where
  the browser allows, otherwise on the visitor's first tap (phone browsers
  block sound until then, and scrolling alone does not count). It pauses
  while the tab is hidden; the mute button in the bottom-right corner is
  remembered on that device. To change the song, replace `song.mp3` and keep the name.
- `assets/ganesha.svg`: the Ganesha mark and Telugu invocation, traced to vector.
- `assets/fonts/`: self-hosted Cormorant Garamond 500 and 600, plus Pinyon
  Script subset to "the", "and" and "With best wishes from".
- `references/`: the original reference images (`r1`–`r5`, with text) and the
  source layers for the couple, the close-up and the Sangeet.
- `explorations/background-preview/`: the earlier background study (Ivory
  courtyard and the Midnight jaali backup).

## Accessibility and motion

- **Reduced motion and no JavaScript:** without motion, the page is a simple
  stack of scenes and every word is visible. That covers
  `prefers-reduced-motion: reduce`, JavaScript turned off, and GSAP failing to
  load.
- **Readable text:** all wording is real text, not part of an image. Painted
  scenes have alt text, and decorative layers are `aria-hidden`.
- **Cheap animation:** only `transform` and `opacity` animate. Clip paths are
  static, and the arch window grows by scaling, not by redrawing its shape.

## Updating artwork

The scenes are 941 × 1672 px. Text is laid out with container units, so it
lines up with the quiet areas of each painting. Replacement art should keep
the same framing, or the `top` values in the `.sN-copy` rules need adjusting.
Encode the new art with
`ffmpeg -i in.png -vf "scale=941:-2:out_color_matrix=bt709:out_range=full,format=yuv420p" -c:v libaom-av1 -still-picture 1 -crf 33 -color_primaries bt709 -color_trc iec61966-2-1 -colorspace bt709 -color_range pc out.avif`.
Without the colour flags, the AVIF renders about 5% darker.
