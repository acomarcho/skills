---
name: visualizer
description: Create one self-contained, well-designed HTML brief that explains a subject visually, with real diagrams (native SVG or a diagramming language such as Graphviz) woven through a narrative. Use for visual explanations, how-it-works write-ups, technical deep dives, learning material, design or decision briefs, comparisons, process maps, and requests to visualize, diagram or replace a wall of text.
---

# Visualizer

Make one scrolling HTML page that teaches the subject. Diagrams carry the explanation; text connects them and explains what the diagrams can't. A reader who started knowing nothing should finish able to explain how it works and why, and, where the subject has them, what was decided, what can go wrong and how it recovers.

## The deliverable

- One `.html` file, fully self-contained, that works offline.
- Every diagram is an inline `<svg>`: drawn by hand, or written in a diagramming language (Graphviz DOT, Mermaid, D2, PlantUML…) and rendered to SVG while building. Never build a diagram from HTML/CSS boxes, cards, tables, `<foreignObject>` or canvas. HTML and CSS are only for the text, layout and navigation around the diagrams.
- Detailed by default: everything the user asked about, plus whichever of these the subject has: mechanisms, branches, failures and recovery, decisions and the alternatives considered. Go shorter only when asked.

## 1. Understand it first

Read the primary sources: code, docs, conversations, data. Write a private fact sheet with a source reference for each fact, covering whichever of these the subject has:

- the actors and parts, and what moves between them
- every action a person, program or part can take, listed from the source itself (its routes, commands, tools, controls or moving parts, not from memory), each traced along the path that really runs from its trigger
- each thing that moves, followed to every side it reaches, including a receiver that is busy, waiting on a person, or fails after accepting it, and when the sender is told it worked
- branches with their conditions, ordering and timing
- the modes or settings the example runs under: what each lets through and what it holds back
- where state is saved, and what each side holds if things stop midway
- failures and their recovery
- decisions and the alternatives rejected
- what is true now, if the subject has changed over time

Record conditions and numbers exactly as the source states them, not as what they seem to mean, and per variant where behaviour differs; check which variant your example is. If the example is a specific product or version, confirm each part in its own documents, search further before calling a detail unknown, and never mix in generic parts. State only the reasons the sources give; label anything else as your reading. Advice to the reader, above all on health, safety or security, says what the authoritative source says. Draw only from this sheet; when unsure, go back to the source.

Then write the questions a newcomer would ask, in the order they'd ask them. That list becomes the brief's sections.

## 2. Plan the story

- **Open with the answer.** A headline that states it (two lines at most on a phone), one sentence, then one overview diagram of the whole thing in a few steps. Draw it landscape, about 720 wide and short, labelling lines directly instead of using a key, so at least half of it fits on the first screen of a 768x448 embedded viewer; only phones get a portrait version. Use only everyday words on it. More summary and a contents list go after it.
- **Teach before you rely.** Explain each new idea in plain words, ideally with a small picture, before any diagram depends on it: every term, code name, symbol and unit it shows. Use the names the reader will actually see, one name per thing, and no invented shorthand. Say when a value belongs to the example rather than the rule. Show a long value (ID, hash, path) in full once, then shorten it the same way everywhere.
- **Follow one real example end to end.** A concrete, realistic case with real names and values, consistent across every diagram, with branches and failures shown as variations of it. Draw the example's own version, not a textbook one, name the settings it runs under, and make sure it could really run as told.
- **One question per section.** A heading phrased as the question or its answer, a short lead-in, the diagram, then a few short notes tied to numbered markers: what the picture can't show (mostly why), not a repeat of its labels. Put the number that answers the question on the figure. Edge cases, secondary numbers and source references go in a closed `<details>` block under it ("More detail").
- **Layer the detail.** The story holds what a newcomer needs to understand how it works and why; move everything else to "More detail" or to a reference part after the story (`<section class="reference">`, still drawn and still teaching its terms). Nothing is dropped, but not everything sits on the main path. Keep the story on how it works. Gather practical guidance (what to do, current rules, who it applies to) in one section after the story, covering every case the authoritative source covers, including who should not; where the reader could be hurt, say so in one line where it first matters and link there. Keep the story to about ten figures, captions to a sentence or two and visible notes to about five per figure. If the subject has variants, compare them side by side in one diagram; if it has failures a person notices, map each symptom to its cause, what each side holds, and what to do.
- **Cite quietly.** Cite the subject's own sources, never your work folder, in "More detail" and the source list, not in the running text. Keep the research out of the story: say plainly what is known, mark a guess with "probably", and put remarks about the sources in "More detail" or the limits section.
- **Close with** practical guidance if any, decisions and trade-offs, limits and open questions, the reference part and a source list.

It must read as one explanation, not a gallery: every diagram answers its section's question and sets up the next. Not a wall of text either: if a paragraph describes structure, order or branching, draw it instead.

## 3. Choose the picture

Choose freely for each question and vary the forms across the brief. Some common fits:

- how parts connect → architecture or topology drawing
- who sends what, in what order → sequence diagram
- what happens under which conditions → flowchart
- states something passes through → state diagram
- timing, waits and timeouts → timeline
- what survives a failure midway → the steps marked where state is saved, and what each side holds if it stops there
- what a person sees or types → annotated SVG mock of the real screen or output
- numbers → a chart with units and a shared scale
- physical things → cutaway, exploded or step-by-step drawings with parts placed by computed geometry (a small script from real sizes, angles and directions), so contacts, clearances and turning directions are true. In step drawings zoom in on the action and make each step visibly differ (exaggerate tiny motions and say so)

Rules for every diagram:

- Each arrow states something true: what travels, or what causes what (from cause to effect). Label it, route it through every hop it really passes, and draw one from each input that feeds a step.
- Decision diamonds hold one question each. Label every exit and connect it to its real next step, end, or the exact step it loops back to. Keep branch directions the same across the brief.
- Show who does each step. In a sequence diagram time runs down: draw each message when it happens, with the reply to every request that gets one. A state diagram shows one side's view.
- A colour, line style or shape means one thing throughout the brief, and a part keeps its name, colour and shape in every figure. Keep the set small and teach each one in the first figure that uses it, not in a big legend up front.
- Label every part the text names, in every panel where it appears. Put each marker on the exact point its note describes; number markers in reading order, number the figures, and give the same step the same number in every figure that shows it.
- Put the example's key values on the diagram next to their step: the one or two a reader needs to follow it, in plain words. Field names, exact messages, timers and study details go to "More detail" or the reference, so the main path stands out.
- When listing causes or effects, give each one's direction (more or less, faster or slower).
- Use flowchart shapes for flowcharts, and avoid grids of same-looking boxes that hide relationships. Avoid crossing lines; never put a label where lines cross.
- A chart is true at first glance: like with like, every axis labelled with its unit, each measured point plotted, lines only where the source has the values in between, caveats on the chart. A sketch without data still keeps the order and rough proportions the sources report. The same quantity or timeline uses the same unit and starting point everywhere, or says why not.
- Large, detailed diagrams are welcome when they stay legible. Split only at a meaningful point and name the connection.

## 4. Design

Aim for an editorial look: calm, spacious, consistent. `assets/starter.html` is a tested base for type, layout, figures and diagram styles. Restyle it freely, but keep what makes it work everywhere:

- **Fonts:** system font stacks only. Strict viewers block web fonts.
- **Scrolling:** normal page flow. No `100vh` wrappers, no `overflow: hidden` on `html` or `body`, no scroll snapping, no fixed bars taller than about 48px, no nested scroll areas.
- **Navigation:** a contents list with plain `#anchor` links, numbered sections, links back to the top.
- **Diagram text** renders at 14px or more on desktop and 11px or more on phones, with contrast of at least 4.5:1. Never shrink a figure to fit: widen it, put its panels in rows, or cut labels. The figure showing the key mechanism should be among the largest. SVGs scale with the column (`viewBox`, width 100%).
- **Narrow screens get their own layout.** Every diagram must fit a 390px phone and a 768px viewer without sideways scrolling. Give each wide diagram a portrait version (stacked lanes or steps, wrapped labels, notes below) showing the same facts, switched with the starter's `.only-wide` / `.only-narrow` classes (portrait up to 820px; the overview uses `.not-phone` / `.only-phone`, which switch at 560px).
- **Self-contained:** inline all CSS, scripts and SVG; images only as `data:` URIs; no CDN libraries.
- **Interaction is optional.** If you add any, the reader controls it, the static picture is complete without it, and each step's explanation appears beside what changed. No autoplay.

## 5. Build

Keep a work folder with each diagram's source, and assemble the page with a small script that inlines the rendered SVGs. The helpers live in this skill's `scripts/` folder; run `npm i @viz-js/viz playwright-core` in your work folder:

- `node scripts/dot.mjs diagram.dot > diagram.svg` renders Graphviz to a scalable SVG in the page's fonts. Set `fontname="Helvetica"` in the DOT.
- For hand-written SVG, lay things out on a grid, define arrowheads once in `<defs>`, and allow about 0.6 × font size per character.
- Give each SVG `role="img"` and a `<title>`.

## 6. Check and fix

1. Run `node scripts/check.mjs brief.html`. It serves the page under a strict viewer's rules and flags layout problems at desktop, 768px viewer and phone widths. It saves screenshots, and the text of the "More detail" blocks (closed in the screenshots) as `details.md`. Fix every problem it reports.
2. Look at every screenshot yourself: labels inside their shapes, arrows touching the right ends, consistent colours, an obvious hierarchy, a designed look.
3. Check each diagram against the fact sheet (arrows, branches, conditions, order), then the other way: every action, failure and timer on the sheet appears somewhere in the brief. Make every repeated number, name and message agree, test every "never", "always" and "only", check each figure against its key, and work out any arithmetic a claim implies. Make sure every drawing works as drawn and the example could really run under its own settings.
4. If you can start a fresh agent, give it only the screenshots and `details.md`. Ask it to explain the subject back, answer the newcomer questions, list anything confusing, and score strictly, 1 to 10, for comprehension, completeness, diagram correctness, focus, legibility, visual design, narrative and overall quality. Fix each misunderstanding at its cause and repeat with a new reader until the explanation is right and at least 80% of the scores are 8 or more, with none below 7. If a score stays low for two rounds, rework the plan, the fact sheet or the figure's form instead of patching details. After about five rounds, stop and say which scores are still low.
5. If you can start a fresh agent, give another the brief, its screenshots and the primary sources, but not your fact sheet. Ask it to list every claim the sources contradict, every drawing that could not work as drawn (it can read the SVG coordinates), every reason the sources don't give, any advice softer or older than the authoritative source's current wording, whether the example could run as told, and every important behaviour missing, going through the step 1 list. Your fact sheet can share your mistakes; this catches them. Fix each finding in the fact sheet first, then everywhere it was used, and repeat until nothing would mislead a reader.

## 7. Deliver

Show the HTML brief first, inline if the chat can display it, and mention where the diagram sources are.
