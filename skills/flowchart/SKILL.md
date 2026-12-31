---
name: flowchart
description: "Draw how a process decides what to do as a complete Mermaid flowchart, with every choice, branch and ending checked against the code. Use for /flowchart, or when the user asks for a flowchart, decision tree or branch diagram, or wants to know what happens when, which path something takes, or why it ends up somewhere."
---

# Flowchart

Draw the choices a process makes, in the reader's words, so they can follow any case from start to end. A script checks that the chart is complete. Do not hand-write the Mermaid.

Use this for "what decides what happens?". When the question is "what condition is it in, and what moves it?", a state chart fits better: use `statechart` if it is installed.

## Workflow

1. **Pick one process.** Write it as a question the chart answers, such as "When does the system start a job?". Name the event that starts it.
2. **Read the code that decides.** Follow calls until every choice is found. Include early returns, errors, timeouts, retries, permission checks and "do nothing" paths. Work from the code; docs and comments can be stale. For a process without code, use its written source and say so.
3. **Write the flow file** (below) in a scratch folder outside the repo. List in `scope` every line range that makes the decisions.
4. **Run the check** and fix every problem it reports:

   ```sh
   node <skill dir>/scripts/flowchart.mjs FLOW.mjs --root REPO --out DIR
   ```

5. **Compare with reality.** Run or trace at least one real case, such as a test, a log or a small script, and follow it through the chart. Put it in `example`. If the chart and the run disagree, the chart is wrong.
6. **Look at the picture**, then hand it off.

The script needs Node 20 or later. To also get an SVG, install the renderer once in the folder you run from: `npm i --ignore-scripts pele@1.9.0`. Without it, the script writes the Mermaid text and the report only.

## Flow file

```js
export const title = "When does the shop ship an order?";
export const scope = ["orders.py:10-42"];           // code this chart promises to cover
export const colors = { "Shipped": "teal", "Waiting": "yellow", "Needs a person": "orange" };

export const nodes = {
  start: { start: "A customer pays", code: "orders.py:10-12", next: "stock" },
  stock: { ask: "Is it in stock?", code: "orders.py:14-20", answers: { yes: "pack", no: "wait" } },
  pack:  { do: "Pack the order", code: ["orders.py:22-30", "boxes.py:5-9"], next: "sent" },
  sent:  { end: "Shipped", code: "orders.py:31-33", group: "Shipped" },
  wait:  { end: "Waits for stock, checked again every hour", code: "orders.py:18-20", group: "Waiting" },
};

export const omitted = [{ code: "orders.py:35-42", why: "Old orders from before 2024 only" }];
export const example = { title: "Order 1234, in stock", path: ["start", "stock", "pack", "sent"] };
```

- Each node has one of `start`, `ask`, `do` or `end`, holding its text. `ask` has `answers` (answer: next node), `start` and `do` have `next`, and `end` has neither.
- `code` is `path:line` or `path:from-to` under `--root`, or a list of them. Every node needs it. For a source that is not code, point at the document's lines.
- `group` sets the color: `blue`, `orange`, `purple`, `yellow`, `teal`, `tan`, `pink` or `red`. Color endings by what they mean for the reader, such as "needs a person", because that is what they look for first.
- A loop is a `next` or an answer that points back to an earlier node.

## Write it for the reader

- Ask one question per `ask` node, and phrase it so the answers are obvious. Write what someone sees or cares about, never a variable or function name.
- Join checks into one question when they lead to the same ending for the same reason. Keep them apart when the reader would act differently.
- Say in each ending what happens next and who has to act, such as "Waits for a free slot, then starts by itself". "Returns null" tells the reader nothing.
- Keep the order the code uses. If you change it to read better, check that no outcome changes, and say so in the hand-off.
- Complete means every branch is drawn or listed in `omitted` with a reason. Never drop one silently to make the chart smaller.
- Above about 15 questions, split the chart by sub-question and let an ending name the next chart.

## What the script checks

It exits `1` and lists each problem when:

- a node can't be reached, leads nowhere, or can never reach an ending
- a question has fewer than two answers, or all its answers go to the same place
- a branch in `scope` (`if`, `else`, `return`, `raise`, `catch`, loops and similar at the start of a line) is in no node's `code` and not in `omitted`
- the `example` path doesn't follow the arrows from a start to an ending

It exits `2` when the flow file is invalid or a `code` range doesn't exist. It exits `0` when the chart is complete.

It cannot tell whether your words match the code, and it misses choices inside a line, such as `a if b else c`, `&&` or a database filter. It also misses code outside `scope`. Read those yourself. That is what step 5 is for.

## Output

- `chart.mmd`: the Mermaid flowchart. Thick arrows show the `example`.
- `chart.svg`: the same chart as an image, when Pele is installed.
- `report.md`: any problems, every ending with the shortest list of answers that leads there, the code behind each node, and what was left out.

## Hand off

Show the image first, or the Mermaid text if you have no image. Then give, briefly:

- the answer to the chart's question in one or two sentences
- the real case you followed, and whether it matched
- anything surprising, such as an ending where nothing happens and nobody is told
- what is left out: `omitted`, code outside `scope`, and any reordering
- where the files are, the command to redraw them, and the version of the code you read
