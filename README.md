# Hridya Sharma · Portfolio

A portfolio you can walk into: a small 3D library holding project case studies, learning notes, live GitHub and LeetCode activity, a debate corner and a wall of milestones.

**Stack:** React 19 · Vite · TypeScript · Tailwind CSS v4 · React Three Fiber · Drei · GSAP · Zustand · Framer Motion · React Router · Lucide. Serverless functions in `api/` run on Vercel.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173 — the /api functions run inside the dev server too
npm run build      # type-check + production build into dist/
```

## The library

The library is the home page: a name is written on misted glass, the mist clears on a winter evening, and visitors scroll through the gate, up the garden path and in through the doors to the front desk. The code lives in `src/library/`.

- **Nothing is gated.** Press `I` (or use the top-right button) for the Quick Portfolio Index. `/?lite` is a text-only version, shown automatically when WebGL is unavailable.
- **Links:** `/?book=<slug>` opens a project's book. `/projects/<slug>` from the earlier site leads there too, and any other old address leads to the front door.
- **Controls:** drag to look, WASD, the arrow keys or the on-screen joystick (touch) to walk, `M` for sound, `Esc` to skip or close things, `?` for help.
- **Content** is read only from `src/data/`, so editing those files updates the 3D and text versions.

**World.** `public/models/library/world.glb` is modelled in Blender with its lighting baked into the lightmaps in `lm/`. `world/layout.gen.json` holds the walkable floor, furniture outlines and named markers exported with it.

**The way in.** `ui/Arrival.tsx` draws the misted glass, `approach.ts` turns scrolling into steps, and `camera/Entrance.tsx` moves the camera, gate and doors. "Skip intro" or `Esc` goes straight to the desk. `world/dusk.ts` re-lights the baked daytime model for a snowy evening. `public/og-library.jpg` is a picture of the first view, for link previews: retake it if that view changes.

**Loading.** Everything seen from the gate and the desk loads behind the glass. People marked `later` in `characters/Npc.tsx` follow, and `world/gently.ts` hands them to the graphics card a little at a time so nothing stutters.

**Sound.** `sound/` makes every sound in the browser: wind, footsteps, hinges, a clock and turning pages. It starts only after a click, tap or key press, and the speaker button or `M` turns it off.

**Characters**

| Character | File | What they do |
|---|---|---|
| Hridya | `public/models/characters/hridya.glb` | Reads at the front desk, looks up and greets the visitor with a book of six choices (`characters/DeskHridya.tsx`) |
| Researcher | `public/models/characters/researcher.glb` | Plays white at the chess table (`characters/Npc.tsx`) |
| Reader | `public/models/characters/reader.glb` | Plays black at the chess table (`characters/Npc.tsx`) |
| Elder | `public/models/characters/elder.glb` | Reads at the long table (`characters/Npc.tsx`) |
| Student | `public/models/characters/student.glb` | Browses the shelves (`characters/Npc.tsx`) |
| Lounger | `public/models/characters/lounger.glb` | Has tea on the sofa (`characters/Npc.tsx`) |

The models are compressed with meshopt. Compress new exports the same way before adding them.

Phones load the `-phone.glb` copies and `lm-phone/` instead: the same shapes with pictures at most 512 px (lightmaps at half size). Remake a copy whenever its original changes.

## Editing content

All content lives in `src/data/`. Components never need to change to update text.

| File | What it controls |
|---|---|
| `profile.ts` | Name, email, links, photo, "currently exploring", pinned repos, fallback repo descriptions |
| `projects.ts` | The five featured projects, their case studies, and "More from the workbench" |
| `skills.ts` | The toolkit (`using` vs `learning`) |
| `lab.ts` | Curiosity Lab topics, status labels, related experiments |
| `debates.ts` | Debate questions with two short lines a side. Add `mine` to show your own take |
| `speaking.ts` | Speaking, MUN, debate and consulting cards. Fill `details`, `when` and `media` |
| `interests.ts` | Personality cards and the rabbit-hole scrapbook |
| `timeline.ts` | Journey milestones |
| `process.ts` | The five "How I think" stages |

Anything marked **✎ Draft** on the site is a placeholder waiting for first-hand detail. Nothing there is invented: replace the prompt text and remove `draft: true` / `sample: true` / `placeholder: true`.

**Photo:** put an image in `public/` (e.g. `public/profile.jpg`) and set `photo: '/profile.jpg'` in `profile.ts`.
**Resume:** replace `public/Hridya-Sharma-Resume.pdf`. Note that it currently includes your phone number, which becomes public once deployed.

## Live data

- `api/github.ts` — profile, repos, recent commits (including team repos you pushed to) and the contribution calendar for `SharmaHridya`. Cached for 90 s. The browser polls every minute while the tab is visible.
- `api/leetcode.ts` — solved counts, topics, languages, streak, contest rating and recent accepted problems for `hridyas_33`. Cached for 15 min. (LeetCode blocks direct browser requests, so this has to go through the server.)

No tokens are ever sent to the browser.

## Contact form

`api/contact.ts` validates the message and sends it with [Resend](https://resend.com). Until the keys below are set, the form shows a clear error with a mailto fallback.

## Deploy to Vercel

1. Push this folder to a GitHub repository and import it in Vercel (framework preset: Vite).
2. Add environment variables (Project → Settings → Environment Variables):
   - `RESEND_API_KEY` — from resend.com (free tier)
   - `CONTACT_TO_EMAIL` — where messages should arrive
   - `CONTACT_FROM_EMAIL` — optional; a sender on a domain you verified in Resend. The default `onboarding@resend.dev` only delivers to the email you signed up to Resend with.
   - `GITHUB_TOKEN` — optional; a token with no scopes raises GitHub's limit from 60 to 5,000 requests/hour
3. If your URL is not `hridya-portfolio.vercel.app`, replace that domain in `index.html`, `public/robots.txt` and `public/sitemap.xml`.
