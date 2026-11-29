# PHYSICS CONQUEST — The Battle of Knowledge

A territory-conquest physics quiz game for a **Grade 10 classroom**: four teams, one smartboard, one 40-minute lesson.
The teacher runs everything from the board (or from a second "teacher console" window), and students compete to
conquer a 60-territory continent by answering physics questions.

Built with **React + TypeScript + Tailwind CSS + Framer Motion + KaTeX**, with an SVG map. Everything runs in the
browser and is stored in `localStorage`. There are no accounts, servers or paid APIs, and it works offline.

---

## Quick start

```bash
cd physics-conquest
npm install
npm run dev            # http://localhost:5173  (development)
npm test               # game-logic tests
npm run build          # production build → dist/ (with offline service worker)
npm run build:single   # ONE self-contained file → dist-single/index.html
```

**Easiest way to use it in class:** run `npm run build:single` once and copy `dist-single/index.html` to the classroom
computer or a USB stick. Double-click it. It runs in any modern browser (Chrome or Edge recommended) without internet access.

---

## The 40-minute lesson

| Time | Phase | What happens |
|---|---|---|
| 5 min | **Setup & instructions** | Rename teams, choose categories, show the rules screen (it has its own countdown). |
| 30 min | **Main competition** | Teams take turns in a fixed order. A *Misconception Storm* hits the leading team every 8 turns. |
| ~3 min | **Golden Questions** | Starts automatically when the main clock runs out. The current round is finished first, so every team gets the same number of regular turns. Then each team answers one Golden Question. |
| 2 min | **Results** | Victory screen: trophy, confetti, final map, rankings and accuracy. Results can be exported. |

All durations can be changed on the setup screen.

## Rules

* Each team starts with **two adjacent territories in its own corner**. One of them is a **capital (♛)**, which can never be
  captured, so no team can be eliminated.
* Every question is multiple choice. The team **taps its answer** and the game marks it automatically, then shows the
  right answer and the explanation; press **Continue**. Running out of time counts as a wrong answer.
* **Difficulty is automatic.** Every territory has a fixed difficulty shown by coloured dots on the map:
  ● easy near the starting corners, ●● moderate in the middle ring, ●●● hard in the heart of the continent.

  | Level | Timer | Reward for a claim |
  |---|---|---|
  | Easy | 15 s | Capture the territory |
  | Moderate | 30 s | Capture it and gain 1 energy |
  | Hard | 45 s | Capture it, gain 2 energy and capture one more connected neutral territory |

* On its turn a team picks a territory that **borders its own land**:
  * **Neutral**: answer correctly to claim it. A wrong answer leaves it neutral and the turn passes.
  * **Enemy (⚔)**: an *attack*, played in turns (no race). The attacker answers first; a wrong answer ends the attack.
    If they are right, the **defender gets their own question**: right, they keep the territory; wrong, the attacker takes it.
* **Energy** can be spent on: **2⚡** +15 s · **3⚡** replace the question · **4⚡** shield a territory for one round ·
  **5⚡** extra turn.
* **Special territories (◇)** hide a reward until they are captured: Double Capture, Force Field, Time Bonus (+15 s),
  Energy Boost (+3⚡), Second Chance, Extra Turn, or Mystery (a random power-up). They are never placed next to
  starting territories.
* **Misconception Storm** (every 8 completed turns): a storm strikes one border territory of the **leading team**
  (never a capital or a shielded territory). That team answers one moderate question: right, they keep it and gain 2 energy;
  wrong, the territory becomes neutral. It keeps the leader honest and gives the other teams a way back.
* **Golden Questions** (the final round): when the main time is up, each team answers one hard Golden Question, the team
  with the fewest territories first. A right answer lets the team claim **any** neutral territory (or, if none are left,
  any unprotected enemy territory).
* **Winning**: the most territories wins. Ties are broken by ① the most correct answers, then ② the most hard answers, then
  ③ **sudden death**: the tied teams answer a question each, in turn; teams that miss drop out (unless every team misses),
  until one team is left.

## Teacher controls

Open the panel with **☰** (top right) or press **T**. For a separate screen, click **"Open teacher console window"**.
That opens a second window kept in sync with the smartboard. Put it on your laptop screen: it always shows the correct answer.

The panel lets you start, pause and resume the game; override the automatic marking if something goes wrong
(mark the current answer correct or incorrect); replace questions or change their difficulty; add time; skip a turn; trigger a misconception storm; start the final;
end the competition; reset the game; **undo** the last action; rename teams; adjust energy and power-ups; **set territory
ownership** (click the map in edit mode, or use the drop-down); open the **question editor**; and export results as CSV or JSON.

The correct answer is **never shown on the student screen** until the teams have answered. On the smartboard panel
you can *hold* the peek button to see it privately.

### Keyboard shortcuts

| Key | Action |
|---|---|
| Space | Pause / resume |
| A – D or 1 – 4 | Answer a single-team question |
| N | Replace question (free) |
| + | Add 15 seconds (free) |
| Enter | Continue after the result / start a storm or the final round |
| Esc | Cancel / close |
| Ctrl+Z or U | Undo |
| M | Mute |
| F | Full-screen presentation mode |
| E | Question editor |
| ? | Shortcut help |

Rapid double clicks and double key presses are ignored. Every game action is tied to the screen it was made on,
so a second click can never score twice.

## Questions

There are 197 built-in multiple-choice questions (98 of them hard) written from **Grade 11 Physics** (Mr. Wrya Jaleel Hatim, Zhyar High
School), covering Chapter 1 to Chapter 3 up to page 116. Projectile Motion (2-3) and Relative Motion (2-4) are left out.
The categories are the book's sections:

| Section | Category | Section | Category |
|---|---|---|---|
| 1-1 | Displacement & Velocity | 3-1 | Changes in Motion |
| 1-2 | Acceleration | 3-2 | Newton's First Law |
| 1-3 | Falling Objects | 3-3 | Newton's Second & Third Laws |
| 2-1 | Introduction to Vectors | 3-4 | Everyday Forces (weight, normal force, friction) |
| 2-2 | Vector Operations | | |

Questions follow the book's conventions (g = 9.81 m/s², east/north positive, km/h ÷ 3.6 = m/s). Calculations are kept to
one or two quick steps with friendly numbers, so each one fits its timer. Every question has four options (the wrong options
are common mistakes), the correct answer and, where useful, a worked explanation. No question repeats within a competition.

The **question editor** (from the setup screen, the teacher panel, or press **E**) lets you create, edit, duplicate and delete
questions. Each question can have text with KaTeX maths (`$F = ma$`, `$\frac{1}{2}mv^2$`), a category, a difficulty, a type
(multiple choice, true/false, definition, calculation), 2–6 answer options with the correct one marked (required, so
answers can be marked automatically), an explanation, an image or diagram
(URL or upload) and a custom time limit.

### Importing

You can import **CSV** or **JSON**. Download the CSV template from the editor. CSV columns:

```
text,category,difficulty,type,options,answer,explanation,image,timeLimit
"What is the SI unit of force?",force,easy,mc,"joule|newton|watt|pascal",B,"Named after Isaac Newton",,
```

* `category`: a section number (`1-1` … `3-4`), an id (`motion`, `acceleration`, `freefall`, `vectors`, `vectorops`,
  `force`, `firstlaw`, `laws`, `everyday`) or the category name
* `difficulty`: `easy` / `moderate` / `hard`
* `type`: `mc`, `tf`, `short`, `calc`
* `options`: separated by `|`
* `answer`: the option text or its letter (A–D). Every question needs options, except true/false; rows without
  them are skipped with a message, because answers are marked automatically.

JSON is an array of objects with the same fields (`options` may be an array).

## Saving & offline

* The game state is saved after every action, so a page reload continues exactly where you were.
* Custom questions are saved separately and survive game resets.
* The hosted build (`npm run build`) registers a service worker and keeps working offline after the first visit.
  The single-file build needs no server at all.

## Project layout

```
src/
  data/          question bank, categories, colours
  game/          reducer (all rules), map generator, store (persistence + window sync + undo),
                 question library, sound synthesis, CSV/JSON import & export
  components/    map, HUD, overlays, setup/instructions, victory, teacher panel, question editor
tests/           map & game-rule tests (vitest)
```
