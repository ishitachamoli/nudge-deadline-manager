# Nudge · Cinematic deadline dashboard

## 0. Brief
Build a cinematic, high-motion redesign of the Nudge deadline-scheduling & notifications dashboard. The whole app should feel like it's coming to life: liquid-glass surfaces, word-by-word blur headlines, cursor spotlight reveals, scroll stories, a depth carousel of reminders, and mouse-scrubbed animation throughout.
Aesthetic: dramatic, nocturnal, premium, liquid.
Signature idea: a cursor-following spotlight that cuts through a dark liquid-glass interface, with reminders arranged as a 3D depth carousel and headlines that exhale into view word by word.
Fidelity: build exactly as specified; add nothing not listed here.

## 1. Stack & files
React 18 + Vite + plain CSS (no Tailwind, no TS) + motion (framer-motion) + gsap; icons: inline SVG. React Bits components (JS-CSS variant) fetched live from the React Bits registry.
Libs pinned: motion@^12, gsap@^3.12.

## 2. Fonts
| Role | Family | Weights/style | Used on |
|---|---|---|---|
| Display | Clash Display (fallback: Plus Jakarta Sans) | 400/600/800, italic | H1, accent words, big numbers |
| Body/UI | DM Sans | 400/500/700 | nav, body, buttons |
| Labels | JetBrains Mono | 400/500 | eyebrows, indices, metadata |
Load: `https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Plus+Jakarta+Sans:wght@400;600;800&display=swap`. Fallback: system-ui, -apple-system, sans-serif.

## 3. Colour tokens
```css
:root{
  --bg: #050508;        /* equals hero media edge colour */
  --fg: #f5f5f7;
  --muted: #a1a1aa;
  --line: rgba(255,255,255,.12);
  --accent: #7057e8;    /* only on: primary CTA, accent dot, primary glyph */
}
html,body{background:var(--bg);color:var(--fg)}   /* first rule: no white flash */
```
Text hierarchy over media: fg 100 headline / 80 nav / 60 body / 40 labels.

## 4. Global utilities (verbatim)
Liquid-glass class (gradient hairline rim, blur(4px)), grain overlay, keyframes (blurRise, fadeRise, spotlight pulse), prefers-reduced-motion block.

## 5. Assets
| Slot | Type | URL | Element & attributes | Fit & focal point | Behaviour | Fallback |
|---|---|---|---|---|---|---|
| hero-bg | MP4 loop | https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260511_230229_7c9bc431-46cf-489a-948d-e8144d8eb5d4.mp4 | `<video autoplay muted loop playsinline preload="auto" poster>` | object-fit:cover; object-position:50% 40%; 115% scale | native loop + fade in on loadeddata | solid --bg; fade in |
Art direction: abstract slow-moving liquid/dark footage, subject centred, empty zone top-left for copy, dominant deep navy/charcoal. Overlay: bottom fade to --bg + edge vignette.

## 6. Layers & root
Root: position relative, min-height 100dvh, overflow-x clip. z-ladder: media 0 → grain 5 → content 10 → nav 20 → spotlight 40 → menu 50 → grain overlay 100. Skeleton: full-bleed hero stage (nav top-left, copy bottom-left), then scroll sections below.

## 7. Navbar
Floating liquid-glass pill at top-left. Left: wordmark "Nudge" (serif-italic accent). Centre: 3 links (Overview, Reminders, Settings) at 13px, muted 80→100 on hover. Right: primary CTA "New Reminder" (solid accent pill) + ghost profile. Scrolled state: stronger blur, slight shadow after scrollY > 100.

## 8. Hero content (reading order)
| Element | Copy | Tag | Font | Size | Wt | Leading | Tracking | Colour | Motion |
|---|---|---|---|---|---|---|---|---|---|
| Eyebrow | Never miss what matters | span | DM Sans | 11px | 700 | 1 | .2em | muted 70 | blurRise .4s |
| H1 | Deadlines / that / arrive / on time | h1 | Clash Display | clamp(56px,12vw,110px) | 400 | .9 | -.04em | fg 100 | word-by-word blur, stagger .1s |
| Sub | A nocturnal command centre for your dates, times and promises — everything that matters, surfaced before it's late. | p | DM Sans | 16px | 400 | 1.6 | -.01em | muted 60 | fadeRise .9s @ .9s |
| Primary CTA | New Reminder | a | DM Sans | 14px | 700 | 1 | -.02em | fg on accent | roll-in @ 1.2s |
| Secondary | See how it works | a | DM Sans | 13px | 500 | 1 | 0 | muted 80 | side-slide @ 1.3s |

## 9. Sections
### Hero (full viewport)
Background video + edge vignette + bottom scrim. Copy pinned bottom-left. Spotlight mask follows cursor. 
### "The flow" scroll story
Sticky cinematic stage: three pinned frames (Capture → Schedule → Arrive), each a liquid-glass panel with a headline that unblurs on scroll (GradualBlur), counter-drifting parallax columns.
### Depth carousel
DepthCarousel (React Bits): 4–6 reminder cards recede on a 3D rail with drag + auto-advance; each card a liquid-glass panel with a category chip and due-date count-up.
### Stats
4 count-up stats (CountUp / animated numbers): reminders set, on-time arrivals, overdue caught, notifications sent. Glass stat cards.
### Live dashboard (functional core)
The existing reminder list, upgraded: liquid-glass cards, spotlight table rows on hover, GlareHover buttons, word-by-word blur empty states, spotlight card on the active reminder.

## 10. Motion table
Default easing cubic-bezier(.22,1,.36,1).
| Element | Trigger | Delay | Duration | From → To |
|---|---|---|---|---|
| Nav | mount | 0 | .6s | y -20px, opacity 0 → rest |
| H1 words | mount | .2s | .9s | blur 12px, y 24px → sharp, y 0 (stagger .1s/word) |
| Sub | mount | .9s | .9s | y 20px, opacity 0 → rest |
| Primary CTA | mount | 1.2s | .7s | y 18px scale .94 → rest |
| Spotlight | mousemove | 0 | lerp .1 | follows pointer |
| Scroll reveal | in-view (15% thr) | 0 | .8s | y 24px, opacity 0 → rest, stagger .12s/card |
| Depth carousel drag | pointer | 0 | spring | x by drag |
| Hover (cards/buttons) | hover | 0 | .25s | scale ≤1.03 |
Reduced motion: final state shown, no scrub/blur, no infinite motion.

## 11. Interaction & state
Spotlight: rAF loop, lerp factor .1, radial-gradient mask following pointer, disabled under 1024px / (hover:none). Scroll story: IntersectionObserver 15% threshold, one-shot reveals. Depth carousel: gsap drag + auto-advance 4s. Hover locks 150ms. Cleanup: remove listeners on unmount.

## 12. Responsive
| Element | <640 | ≥768 | ≥1024 |
|---|---|---|---|
| H1 | clamp(32px,10vw,56px) | clamp(48px,8vw,88px) | clamp(56px,12vw,110px) |
| Spotlight | off | off | on |
| Carousel | single column | depth rail | depth rail |
Use 100dvh, safe-area insets, no horizontal scroll at 375px.

## 13. Constraints & acceptance
Do not: infinite pulse blobs, shimmer on headlines, CSS transitions on video, competing animations in one viewport.
Must: rest state visible if JS fails; prefers-reduced-motion respected; video muted/loop/playsInline.
Acceptance: first viewport shows dark liquid-glass nav, a word-by-word blur headline over slow liquid media, a spotlight following the cursor, and a solid "New Reminder" CTA — nothing overlaps, nothing is blank if scripts fail.