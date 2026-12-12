---
name: Stampede
description: Retry policies compared through the same fault, drawn as a match-day ingress board.
colors:
  navy: "#13294b"
  navy-2: "#1b3660"
  navy-3: "#284a7c"
  navy-line: "#3b5686"
  on-navy: "#ffffff"
  on-navy-2: "#c7d3e5"
  retry: "#df5f0b"
  retry-ink: "#b54a05"
  retry-wash: "#fde3cf"
  fault: "#fff0a8"
  fault-edge: "#e8b400"
  first: "#7d8ea3"
  first-2: "#5f7189"
  served: "#11804a"
  steady: "#11804a"
  wait: "#c9d0d8"
  capacity: "#14181d"
  stuck: "#b3261e"
  stuck-wash: "#fbe4e2"
  board: "#ffffff"
  board-2: "#f2f4f7"
  rule: "#e1e5ea"
  rule-2: "#c5ccd5"
  rule-3: "#8c97a4"
  ink: "#14181d"
  ink-2: "#3a444f"
  ink-3: "#5c6875"
  select: "#e8eef7"
  focus: "#2f6fdb"
typography:
  display:
    fontFamily: "'Overpass Variable', 'Overpass', system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.015em"
    fontFeature: "tnum"
  title:
    fontFamily: "'Overpass Variable', 'Overpass', system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.2
    fontFeature: "tnum"
  figure:
    fontFamily: "'Overpass Variable', 'Overpass', system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 800
    lineHeight: 1.3
    fontFeature: "tnum"
  body:
    fontFamily: "'Overpass Variable', 'Overpass', system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  label:
    fontFamily: "'Overpass Variable', 'Overpass', system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 650
    lineHeight: 1.45
    fontFeature: "tnum"
  counter-label:
    fontFamily: "'Overpass Variable', 'Overpass', system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
rounded:
  sign: "3px"
  inner: "2px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "48px"
components:
  button:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.sign}"
    padding: "0 16px"
    height: "40px"
  button-hover:
    backgroundColor: "{colors.board-2}"
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.on-navy}"
    typography: "{typography.label}"
    rounded: "{rounded.sign}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.navy-3}"
  button-danger:
    backgroundColor: "{colors.board}"
    textColor: "{colors.stuck}"
    rounded: "{rounded.sign}"
    height: "40px"
  button-danger-hover:
    backgroundColor: "{colors.stuck-wash}"
  button-on-navy:
    backgroundColor: "{colors.navy-2}"
    textColor: "{colors.on-navy}"
    rounded: "{rounded.sign}"
    height: "40px"
  button-on-navy-hover:
    backgroundColor: "{colors.navy-3}"
  plate-stuck:
    backgroundColor: "{colors.stuck}"
    textColor: "{colors.on-navy}"
    typography: "{typography.label}"
    rounded: "{rounded.sign}"
    padding: "2px 8px 0"
    height: "26px"
  plate-recovered:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.on-navy}"
    typography: "{typography.label}"
    rounded: "{rounded.sign}"
    padding: "2px 8px 0"
    height: "26px"
  plate-steady:
    backgroundColor: "{colors.steady}"
    textColor: "{colors.on-navy}"
    typography: "{typography.label}"
    rounded: "{rounded.sign}"
    padding: "2px 8px 0"
    height: "26px"
  plate-pending:
    textColor: "{colors.ink-3}"
    typography: "{typography.label}"
    rounded: "{rounded.sign}"
    height: "26px"
  rail-select:
    backgroundColor: "{colors.navy-2}"
    textColor: "{colors.on-navy}"
    rounded: "{rounded.sign}"
    padding: "0 12px"
    height: "40px"
  field-box:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sign}"
    height: "30px"
    width: "96px"
  segmented-on:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.on-navy}"
    rounded: "{rounded.inner}"
    height: "32px"
  board-head:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.on-navy}"
    typography: "{typography.counter-label}"
    height: "44px"
  board-row-selected:
    backgroundColor: "{colors.select}"
    height: "46px"
---

# Design System: Stampede

## Overview

**Creative North Star: "The Ingress Board"**

Stampede is drawn as the signage of a stadium on match day. The ground is a bright white board divided by light grey sector rules. Signage navy owns the structural plates: the left rail, the header band, the board's column heads and the verdict plates that say whether a policy came back. Figures sit in near-black inside fixed counter cells, set in Overpass, the road and stadium signage face, with tabular figures everywhere so nothing shifts while a run finishes.

Colour is reserved for the story the simulation tells. Steward yellow marks the fault window and nothing else. Turnstile orange, always hatched, is the second crowd of retries piling onto the first. First attempts are solid slate, the crowd waiting in the queue is a pale grey area, and answers served are one green line. The interface is dense, flat and printed rather than lit: plates and rules, never floating cards or glows.

The build differs from its direction contract in one place: each crush panel carries two lines, the green served line and a near-black capacity step ("What the service can take"). The capacity step is part of the shipped system and is recorded here.

**Key Characteristics:**
- White board ground, navy plates, near-black ink; flat throughout.
- One typeface (Overpass) at heavy weights, tabular figures on every element.
- Enamel-sign corners (3px) on every bordered control and plate.
- Data colours map one-to-one to simulation roles and never decorate chrome.
- Every colour-coded fact also carries a word, a pattern or a label.

## Colors

A navy-and-white signage palette with three narrowly assigned signal colours, each tied to one meaning in the simulation.

### Primary
- **Signage Navy** (navy): the rail, the header band, board column heads, the Recovered plate, the pressed state of segmented controls, primary buttons and text selection.
- **Raised Navy** (navy-2): fields, selects and buttons that sit on the navy rail.
- **Lit Navy** (navy-3): hover on navy buttons, the 4px rule under the header band, the top rule of a selected crush panel, the logo tile and citation text.
- **Navy Rule** (navy-line): borders and section dividers inside the rail.
- **On Navy** (on-navy) and **Muted On Navy** (on-navy-2): text on navy plates; the muted value carries secondary lines such as the load line and the scenario description.

### Secondary
- **Turnstile Orange** (retry): retries, always as a diagonal hatch over Retry Wash (retry-wash), and the accent colour of range sliders outside the rail.
- **Turnstile Ink** (retry-ink): the p99 latency line in the inspector trace.

### Tertiary
- **Steward Yellow** (fault) with **Steward Edge** (fault-edge): the fault window band in every chart, plus its legend key and the rail's Fault heading key.

### Data and verdict roles
- **Slate First Tries** (first) and **Deep Slate** (first-2): first attempts as solid fill; the deeper value draws the p50 latency line.
- **Served Green** (served): the one served line in each crush panel.
- **Queue Grey** (wait): the waiting-crowd area under each chart.
- **Capacity Black** (capacity): the capacity step that drops during the fault.
- **Stuck Red** (stuck) with **Stuck Wash** (stuck-wash): the Stuck plate, error text, notices, the danger button and unknown citations.
- **Steady Green** (steady): the Never overloaded plate. It shares the served value but is a separate role.

### Neutral
- **Board White** (board): the page ground, inputs and default buttons.
- **Board Tint** (board-2): hover ground for buttons and board rows.
- **Sector Rule** (rule), **Field Rule** (rule-2), **Strong Rule** (rule-3): in order, counter cell and grid dividers; input and drawer borders; default button borders, chart baselines and the pending plate's dashed edge.
- **Ink** (ink), **Ink 2** (ink-2), **Ink 3** (ink-3): figures and headings; secondary copy; units, tick labels, counter labels and help text.
- **Selection Tint** (select): the selected board row and citation chips.
- **Focus Blue** (focus): the 2px focus outline on the white board. On navy the outline switches to On Navy.

### Named Rules
**The Steward Rule.** Yellow marks the fault window and nothing else. No highlights, warnings or badges in yellow.

**The Hatched Retry Rule.** Retries are drawn as orange diagonal hatching over a pale orange wash, never as flat orange, so first tries and retries are distinguishable without colour.

**The Plate Rule.** Navy is structural. It fills the rail, the header band, column heads and the Recovered plate; it is not used as a decorative accent on the white board.

## Typography

**Display Font:** Overpass Variable (with Overpass, system-ui, sans-serif)
**Body Font:** Overpass Variable
**Label/Mono Font:** Overpass Variable; no monospace face is used.

**Character:** One signage face at heavy weights. Headings, figures and plates run at 800, labels at 600 to 700, and every number is tabular.

### Hierarchy
- **Display** (800, 1.5rem, 1.15, -0.015em): the scenario name in the header band. One per page.
- **Title** (800, 1.125rem, 1.2): block headings ("The board"), inspector headings, and the brand name.
- **Figure** (800, 0.9375rem, 1.3): counter values and board numbers; crush panel names use the same size at 800.
- **Body** (400, 0.9375rem, 1.45): base text. Description lines are capped at 70 to 80ch.
- **Label** (600 to 700, 0.8125rem): field labels, rail section headings, buttons, plates, tags and the legend. Sentence case, no tracking.
- **Counter Label** (400, 0.75rem): the small label above each counter value and the board column heads (700 there).

### Named Rules
**The Split-Flap Rule.** Every figure is tabular and lives in a fixed-width cell (board columns 44px, 128px and 74px; counters in equal thirds), so columns never shift as values arrive.

**The Sentence Case Rule.** Labels and headings are sentence case at normal tracking. Hierarchy comes from weight and size, not from capitals or letter-spacing.

## Layout

A three-column application grid: a 280px navy rail, a fluid work column, and a 340px inspector, with the rail and inspector sticky at full viewport height. The header band bleeds to the edges of the work column. Crush panels sit in a grid, two across on desktop, with 24px gaps; paired panel heads reserve two title lines so charts in a row share their axes. The board follows 48px below the panels.

Spacing runs on a 4px-based scale (4, 8, 12, 16, 24, 32, 48). Inside controls the rhythm is tight (8 and 12); between rail sections and panels it opens to 16 and 24.

At 1240px and below the inspector leaves the grid and opens as a fixed drawer from the right, and board number columns narrow to 66px. At 860px and below the rail stacks above the work column, its lower sections fold into a disclosure, the drawer becomes full width, and the board table is replaced by stacked blocks with a three-cell counter grid.

## Elevation & Depth

The system is flat. Depth comes from navy plates against the white board and from rules of increasing weight: 1px sector rules, a 2px ink rule over each crush panel and inspector heading, and a 4px navy rule under the header band and over the selected panel.

### Shadow Vocabulary
- **Drawer** (`box-shadow: 0 12px 32px rgb(19 41 75 / 0.18), 0 2px 6px rgb(19 41 75 / 0.12)`): only on the inspector when it opens as a drawer over the work column.

### Named Rules
**The Rule Weight Rule.** Separation is drawn with rules, not shadows. A shadow appears only on a surface that overlays content.

## Shapes

Enamel-sign corners: every plate, tag, field, select, button and counter grid is rounded at 3px (sign). Elements nested inside a rounded container, such as segmented buttons and citation chips, use 2px (inner). Chart marks are square-edged; legend swatches are 14 by 12px blocks or 2px line samples. Pending verdicts use a dashed Strong Rule border instead of a fill.

## Components

### Buttons
Squared, heavy-labelled and quiet until pressed.
- **Shape:** enamel corners (3px), at least 40px tall, 16px horizontal padding, 700 weight label at 0.8125rem.
- **Default:** Board White with a Strong Rule border; hover shifts to Board Tint.
- **Primary:** Signage Navy fill and border with On Navy text; hover to Lit Navy.
- **Danger:** Stuck Red border and text; hover to Stuck Wash.
- **On navy:** Raised Navy with a Navy Rule border, left-aligned label and icon; hover to Lit Navy.
- **Icon button:** 36px square (40px on navy), transparent border, Lucide line icon.
- **Transitions:** background and border colour over 160ms on cubic-bezier(0.16, 1, 0.3, 1). Disabled buttons drop to 55% opacity.

### Verdict plates
The enamel sign that leads every panel and board row.
- **Shape:** 26px tall, 3px corners, 800 weight label, never wraps.
- **Stuck:** Stuck Red with white text. **Recovered:** Signage Navy with the recovery time in words. **Never overloaded:** Steady Green. **Simulating:** dashed Strong Rule outline with Ink 3 text.

### Tags
Outlined navy-band labels such as "Simulation" and "Shared link": 26px, 1px On Navy 2 border, 3px corners, 700 weight.

### Inputs / Fields
- **Style:** sliders pair with a 96px numeric field box (30px tall, Field Rule border, right-aligned 700 weight value and a unit suffix in Ink 3). Inspector text fields are 40px with the same border. On the rail, fields and selects use Raised Navy with Navy Rule borders.
- **Focus:** the field box shows a 2px Focus Blue outline at 1px offset via focus-within; on the rail the outline is On Navy.
- **Error:** 0.8125rem, 650 weight Stuck Red text under the field.
- **Segmented control:** a 3px-padded outlined group of 32px buttons; the pressed option fills Signage Navy (inverted to On Navy fill with navy text on the rail).

### Navigation
The navy rail is the only navigation: brand, scenario select, share and explain actions, then Service, Fault and Load sections separated by Navy Rule dividers. Section headings are 800 weight labels. On narrow screens the lower sections collapse under a "Service, load and fault" disclosure with a drawn chevron.

### Crush panel (signature)
One per policy. A 2px ink rule on top (4px Lit Navy when selected), a head with the verdict plate and the policy name prefixed by a muted P-number, a three-cell counter strip (Served, Tries per request, Wasted work), and the chart: first tries in solid slate, retries hatched orange above them, the capacity step in Capacity Black, the served line in Served Green at 2.25px, the fault window in Steward Yellow behind everything, and the waiting crowd as a grey area below a baseline. Ticks are 11px Ink 3. Hovering shows a dashed ink cursor with a haloed readout.

### The board
A fixed-layout table with a navy head row (44px) and 46px body rows divided by Sector Rules. Number columns are right-aligned 700 weight figures. Rows hover to Board Tint and the selected row fills Selection Tint. Below 860px it becomes stacked blocks.

## Do's and Don'ts

### Do:
- **Do** use Steward Yellow (fault) for the fault window only.
- **Do** draw retries as the orange diagonal hatch over Retry Wash, never as flat orange.
- **Do** keep every figure tabular and in a fixed-width cell.
- **Do** put verdicts on plates with words ("Stuck", "Back 31 s after the fault"), not colour alone.
- **Do** use 3px corners on plates, fields and buttons, and 2px only for elements nested inside them.
- **Do** separate regions with rules (1px, 2px, 4px) and keep surfaces flat.

### Don't:
- **Don't** introduce a second typeface or a monospace face for figures; Overpass with tabular numerals covers them.
- **Don't** place shadows on panels, plates or buttons; the drawer shadow is for the overlaying inspector alone.
- **Don't** add another line to a crush panel beyond the served line and the capacity step; everything else is filled shape.
- **Don't** use navy as a decorative accent on the white board outside plates, column heads and pressed states.
- **Don't** set labels in uppercase with letter-spacing.
