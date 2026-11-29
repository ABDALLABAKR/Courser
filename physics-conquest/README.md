# PHYSICS CONQUEST — The Battle of Knowledge

A territory-conquest physics quiz game for a **Grade 10 classroom**: four teams, one smartboard, one 40-minute lesson.
The teacher runs everything from the board (or from a second "teacher console" window), and students compete to
conquer a 40-territory continent by answering physics questions.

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
| 30 min | **Main competition** | Teams take turns in a fixed order. A *Physics Showdown* runs every 8 turns. |
| 3 min | **Final showdown** | Starts automatically when the main clock runs out. The current round is finished first, so every team gets the same number of regular turns. |
| 2 min | **Results** | Victory screen: trophy, confetti, final map, rankings and accuracy. Results can be exported. |

All durations can be changed on the setup screen.

## Rules

* Each team starts with **two adjacent territories in its own corner**. One of them is a **capital (♛)**, which can never be
  captured, so no team can be eliminated.
* On its turn a team picks a territory that **borders its own land**:
  * **Neutral**: answer correctly to claim it. A wrong answer leaves it neutral and the turn passes.
  * **Enemy (⚔)**: a *challenge*. Both teams answer the same question at once and the teacher picks the winner
    (challenger, defender or neither).
* **Difficulty** (the team chooses):

  | Level | Timer | Reward |
  |---|---|---|
  | Easy | 15 s | Capture 1 territory |
  | Moderate | 30 s | Capture 1 territory and gain 1 energy |
  | Hard | 45 s | Capture up to 2 connected neutral territories (a bonus pick) and gain 2 energy. In a challenge, take the enemy territory. |

* **Energy** can be spent on: **2⚡** +15 s · **3⚡** replace the question · **4⚡** shield a territory for one round ·
  **5⚡** extra turn.
* **Special territories (◇)** hide a reward until they are captured: Double Capture, Force Field, Time Bonus (+15 s),
  Energy Boost (+3⚡), Second Chance, Extra Turn, or Mystery (a random power-up). They are never placed next to
  starting territories, and there are only 8 by default, so knowledge matters more than luck.
* **Physics Showdown** (every 8 completed turns): all four teams answer the same hard question. The winner claims **any** neutral
  territory on the map.
* **Winning**: the most territories wins. Ties are broken by ① the most correct answers, then ② the most hard answers, then
  ③ a tie-breaker question.

## Teacher controls

Open the panel with **☰** (top right) or press **T**. For a separate screen, click **"Open teacher console window"**.
That opens a second window kept in sync with the smartboard. Put it on your laptop screen: it always shows the correct answer.

The panel lets you start, pause and resume the game; mark answers; pick challenge and showdown winners; reveal or hide the answer
on the board; replace questions or change their difficulty; add time; skip a turn; trigger a showdown; start the final;
end the competition; reset the game; **undo** the last action; rename teams; adjust energy and power-ups; **set territory
ownership** (click the map in edit mode, or use the drop-down); open the **question editor**; and export results as CSV or JSON.

The correct answer is **never shown on the student screen** unless you press *Reveal*. On the smartboard panel you
can *hold* the peek button to see it privately.

### Keyboard shortcuts

| Key | Action |
|---|---|
| Space | Pause / resume |
| C / X | Correct / incorrect |
| 1 – 4 | Winner (showdown: team number; challenge: 1 = challenger, 2 = defender) |
| 0 | No winner |
| 1 / 2 / 3 | Easy / moderate / hard (on the difficulty screen) |
| R | Reveal / hide answer |
| N | Replace question (free) |
| + | Add 15 seconds (free) |
| Enter | Continue / reveal showdown question |
| Esc | Cancel / close |
| Ctrl+Z or U | Undo |
| M | Mute |
| F | Full-screen presentation mode |
| E | Question editor |
| ? | Shortcut help |

Rapid double clicks and double key presses are ignored. Every game action is tied to the screen it was made on,
so a second click can never score twice.

## Questions

There are 122 built-in questions across 10 categories (physical quantities & units, scalars & vectors, motion & kinematics,
Newton's laws, forces & friction, work & energy, power, momentum, pressure, density), each with easy, moderate and hard
questions, answers and worked explanations. They use $g = 10\ \text{m/s}^2$. No question repeats within a competition.

The **question editor** (from the setup screen, the teacher panel, or press **E**) lets you create, edit, duplicate and delete
questions. Each question can have text with KaTeX maths (`$F = ma$`, `$\frac{1}{2}mv^2$`), a category, a difficulty, a type
(multiple choice, true/false, short answer, calculation), options, the correct answer, an explanation, an image or diagram
(URL or upload) and a custom time limit.

### Importing

You can import **CSV** or **JSON**. Download the CSV template from the editor. CSV columns:

```
text,category,difficulty,type,options,answer,explanation,image,timeLimit
"What is the SI unit of force?",forces,easy,mc,"joule|newton|watt|pascal",B,"Named after Isaac Newton",,
```

* `category`: an id (`units`, `vectors`, `kinematics`, `newton`, `forces`, `energy`, `power`, `momentum`, `pressure`,
  `density`) or a category name
* `difficulty`: `easy` / `moderate` / `hard`
* `type`: `mc`, `tf`, `short`, `calc`
* `options`: separated by `|`
* `answer`: the option text or its letter (A–D)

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
