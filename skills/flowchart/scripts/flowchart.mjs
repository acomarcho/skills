#!/usr/bin/env node
// Checks a flow file for completeness and draws it as a Mermaid flowchart.
// Usage: node flowchart.mjs FLOW.mjs [--root REPO] [--out DIR]
// Exit codes: 0 complete, 1 problems found (files are still written), 2 invalid input.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const COLORS = {
  blue: "#c3e0ff", orange: "#f0d3bf", purple: "#e3d5ff", yellow: "#fbeeb0",
  teal: "#bfe3df", tan: "#e5d9ce", pink: "#ffcbe6", red: "#ffd3d6",
};
const KINDS = ["start", "ask", "do", "end"];
const BRANCH = /^\s*(?:[})\]]\s*)*(?:if|elif|else|elsif|unless|guard|switch|match|case|default|when|try|except|catch|rescue|finally|for|foreach|while|until|loop|return|raise|throw|break|continue|goto)\b/;

const invalid = (message) => { console.error(message); process.exit(2); };
const list = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

const args = process.argv.slice(2);
const options = { root: ".", out: undefined };
let flowFile;
while (args.length) {
  const arg = args.shift();
  if (arg === "--root" || arg === "--out") {
    if (!args.length) invalid(`${arg} needs a folder.`);
    options[arg.slice(2)] = args.shift();
  } else if (arg.startsWith("-") || flowFile) invalid(`Unexpected argument: ${arg}`);
  else flowFile = arg;
}
if (!flowFile) invalid("Usage: node flowchart.mjs FLOW.mjs [--root REPO] [--out DIR]");

let flow;
try {
  flow = await import(pathToFileURL(path.resolve(flowFile)).href);
} catch (error) {
  invalid(`Cannot load ${flowFile}: ${error.message}`);
}
const { title, nodes, scope = [], colors = {}, omitted = [], example } = flow;
if (typeof title !== "string" || !title) invalid("Export a title.");
if (!nodes || typeof nodes !== "object" || !Object.keys(nodes).length) invalid("Export nodes.");

// Read the code ranges.
const files = new Map();
function readRange(ref, where) {
  const match = /^(.+):(\d+)(?:-(\d+))?$/.exec(ref);
  if (!match) invalid(`${where}: write code as path:line or path:from-to, not "${ref}".`);
  const [, file, first, last = first] = match;
  if (!files.has(file)) {
    try {
      files.set(file, fs.readFileSync(path.resolve(options.root, file), "utf8").replace(/\n$/, "").split("\n"));
    } catch {
      invalid(`${where}: cannot read ${file} under ${options.root}.`);
    }
  }
  const [from, to] = [Number(first), Number(last)];
  if (from < 1 || to < from || to > files.get(file).length) invalid(`${where}: ${ref} is outside the file (${files.get(file).length} lines).`);
  return { file, from, to };
}

// Normalize the nodes.
const flowNodes = new Map();
for (const [id, node] of Object.entries(nodes)) {
  const kinds = KINDS.filter((kind) => kind in node);
  if (kinds.length !== 1) invalid(`${id}: use exactly one of ${KINDS.join(", ")}.`);
  const [kind] = kinds;
  if (typeof node[kind] !== "string" || !node[kind]) invalid(`${id}: ${kind} needs text.`);
  if (kind === "ask" ? !node.answers || node.next : node.answers) invalid(`${id}: only ask nodes have answers, and they have no next.`);
  if (kind === "end" && node.next) invalid(`${id}: an end has no next.`);
  if (node.group !== undefined && !(node.group in colors)) invalid(`${id}: group "${node.group}" is not in colors.`);
  if (!list(node.code).length) invalid(`${id}: add the code it comes from.`);
  const exits = kind === "ask" ? Object.entries(node.answers).map(([label, to]) => ({ label, to }))
    : node.next ? [{ label: "", to: node.next }] : [];
  for (const { to } of exits) if (!Object.hasOwn(nodes, to)) invalid(`${id}: there is no node "${to}".`);
  flowNodes.set(id, { id, kind, text: node[kind], group: node.group, exits, code: list(node.code), ranges: list(node.code).map((ref) => readRange(ref, id)) });
}
for (const [group, color] of Object.entries(colors)) if (!(color in COLORS)) invalid(`colors: "${group}" uses ${color}. Use ${Object.keys(COLORS).join(", ")}.`);
for (const entry of omitted) if (!entry.why || !list(entry.code).length) invalid("omitted: each entry needs code and why.");

// Check that the chart is complete.
const problems = [];
const starts = [...flowNodes.values()].filter((node) => node.kind === "start");
if (!starts.length) problems.push("There is no start.");
if (![...flowNodes.values()].some((node) => node.kind === "end")) problems.push("There is no end.");

// Breadth-first, so each node keeps the shortest way to reach it.
const cameFrom = new Map(starts.map((node) => [node.id, null]));
for (const id of cameFrom.keys())
  for (const exit of flowNodes.get(id).exits) if (!cameFrom.has(exit.to)) cameFrom.set(exit.to, { id, label: exit.label });

const finishes = new Set([...flowNodes.values()].filter((node) => node.kind === "end").map((node) => node.id));
for (let grew = true; grew; ) {
  grew = false;
  for (const node of flowNodes.values())
    if (!finishes.has(node.id) && node.exits.some((exit) => finishes.has(exit.to))) grew = Boolean(finishes.add(node.id));
}
for (const node of flowNodes.values()) {
  const name = `${node.id} ("${node.text}")`;
  if (!cameFrom.has(node.id)) problems.push(`${name} can't be reached from a start.`);
  if (node.kind !== "end" && !node.exits.length) problems.push(`${name} leads nowhere.`);
  else if (!finishes.has(node.id)) problems.push(`${name} can never reach an end.`);
  if (node.kind === "ask" && node.exits.length === 1) problems.push(`${name} has only one answer.`);
  if (node.kind === "ask" && node.exits.length > 1 && new Set(node.exits.map((exit) => exit.to)).size === 1) problems.push(`${name} leads to the same place whatever the answer.`);
}

const drawn = [...flowNodes.values()].flatMap((node) => node.ranges);
const skipped = omitted.flatMap((entry) => list(entry.code).map((ref) => readRange(ref, "omitted")));
const covers = (ranges, file, line) => ranges.some((range) => range.file === file && range.from <= line && line <= range.to);
const seen = new Set();
let branches = 0;
for (const ref of list(scope)) {
  const { file, from, to } = readRange(ref, "scope");
  for (let line = from; line <= to; line++) {
    const text = files.get(file)[line - 1];
    if (seen.has(`${file}:${line}`) || !BRANCH.test(text)) continue;
    seen.add(`${file}:${line}`);
    branches++;
    if (!covers(drawn, file, line) && !covers(skipped, file, line)) problems.push(`Not in the chart: ${file}:${line} \`${text.trim().slice(0, 100)}\``);
  }
}
if (!list(scope).length) problems.push("There is no scope, so missing branches can't be found.");

const highlighted = new Set();
if (example) {
  const steps = list(example.path);
  for (const id of steps) if (!flowNodes.has(id)) invalid(`example: there is no node "${id}".`);
  steps.slice(1).forEach((to, i) => {
    if (flowNodes.get(steps[i]).exits.some((exit) => exit.to === to)) highlighted.add(`${steps[i]}>${to}`);
    else problems.push(`The example goes from ${steps[i]} to ${to}, but no arrow does.`);
  });
  if (flowNodes.get(steps[0])?.kind !== "start" || flowNodes.get(steps.at(-1))?.kind !== "end") problems.push("The example must go from a start to an end.");
} else problems.push("There is no example. Follow one real case through the chart.");

// Draw it.
const quote = (text) => `"${text.replace(/&/g, "#amp;").replace(/"/g, "#quot;").replace(/</g, "#lt;").replace(/>/g, "#gt;")}"`;
const shape = { start: (t) => `([${t}])`, ask: (t) => `{${t}}`, do: (t) => `[${t}]`, end: (t) => `([${t}])` };
const short = new Map([...flowNodes.keys()].map((id, i) => [id, `n${i}`]));
const groups = Object.keys(colors).filter((group) => [...flowNodes.values()].some((node) => node.group === group));
const chart = ["---", `title: ${JSON.stringify(title)}`, "---", "flowchart TD"];
for (const node of flowNodes.values()) chart.push(`  ${short.get(node.id)}${shape[node.kind](quote(node.text))}`);
for (const node of flowNodes.values())
  for (const { label, to } of node.exits)
    chart.push(`  ${short.get(node.id)} ${highlighted.has(`${node.id}>${to}`) ? "==>" : "-->"}${label ? `|${quote(label)}|` : ""} ${short.get(to)}`);
if (groups.length || example) {
  chart.push(`  subgraph legend["Legend"]`, "    direction LR");
  groups.forEach((group, i) => chart.push(`    k${i}([${quote(group)}])`));
  if (example) chart.push(`    kx[${quote(`Thick arrows: ${example.title}`)}]`);
  chart.push("  end");
}
chart.push("  classDef plain fill:#ffffff,stroke:#8a8a8a,color:#1c1c1c", "  classDef ask fill:#f4f4f5,stroke:#52525b,color:#1c1c1c");
groups.forEach((group, i) => {
  chart.push(`  classDef g${i} fill:${COLORS[colors[group]]},stroke:#6b6b6b,color:#1c1c1c`);
  chart.push(`  class ${[...[...flowNodes.values()].filter((node) => node.group === group).map((node) => short.get(node.id)), `k${i}`].join(",")} g${i}`);
});
const ungrouped = (ask) => [...flowNodes.values()].filter((node) => !node.group && (node.kind === "ask") === ask).map((node) => short.get(node.id));
if (ungrouped(true).length) chart.push(`  class ${ungrouped(true).join(",")} ask`);
const plain = [...ungrouped(false), ...(example ? ["kx"] : [])];
if (plain.length) chart.push(`  class ${plain.join(",")} plain`);
const mermaid = chart.join("\n") + "\n";

// Report it.
const kindCount = (kind) => [...flowNodes.values()].filter((node) => node.kind === kind).length;
const report = [`# ${title}`, "", `${kindCount("ask")} questions, ${kindCount("end")} endings. ${branches} branch lines in scope.`, ""];
report.push(problems.length ? `## Problems (${problems.length})` : "## Complete", "");
report.push(...(problems.length ? problems.map((problem) => `- ${problem}`) : ["Every branch line in scope is drawn or listed as left out."]), "");
report.push("## How each ending is reached", "");
for (const node of flowNodes.values()) {
  if (node.kind !== "end" || !cameFrom.has(node.id)) continue;
  const steps = [];
  for (let step = cameFrom.get(node.id); step; step = cameFrom.get(step.id)) if (step.label) steps.unshift(`${flowNodes.get(step.id).text} **${step.label}**`);
  report.push(`### ${node.text}`, "", ...(steps.length ? steps.map((step, i) => `${i + 1}. ${step}`) : ["Always."]), "");
}
if (example) report.push("## Example", "", `${example.title}: ${list(example.path).map((id) => flowNodes.get(id).text).join(" → ")}`, "");
report.push("## Where each node comes from", "", "| Node | Code |", "|---|---|");
for (const node of flowNodes.values()) report.push(`| ${node.text.replace(/\|/g, "\\|")} | ${node.code.map((ref) => `\`${ref}\``).join(", ")} |`);
if (omitted.length) report.push("", "## Left out", "", ...omitted.map((entry) => `- ${list(entry.code).map((ref) => `\`${ref}\``).join(", ")}: ${entry.why}`));

const out = path.resolve(options.out ?? path.basename(flowFile).replace(/\.[^.]*$/, "") + "-flowchart");
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "chart.mmd"), mermaid);
fs.writeFileSync(path.join(out, "report.md"), report.join("\n") + "\n");

let picture = "No image: run `npm i --ignore-scripts pele@1.9.0` in this folder to get chart.svg.";
let pele;
try {
  pele = await import(pathToFileURL(createRequire(path.resolve("flowchart.js")).resolve("pele")).href);
} catch {}
fs.rmSync(path.join(out, "chart.svg"), { force: true }); // Never leave an older picture beside a newer chart.
if (pele) {
  try {
    const { svg } = pele.render(mermaid, { limit: 1_000_000, outputLimit: 8_000_000, maxEdges: 10_000 });
    // Light colors everywhere: the group colors are light, whatever the viewer's theme.
    const style = "<style>.pele{--pele-bg:#fff;--pele-fg:#1c1c1c;--pele-muted:#555;--pele-line:#777;--pele-surface:#fcfcfc;--pele-surface-alt:#f1f1f1;--pele-border:#c9c9c9;background:#fff}</style>";
    fs.writeFileSync(path.join(out, "chart.svg"), svg.replace(/<svg[^>]*>/, (tag) => tag + style));
    picture = "Wrote chart.svg.";
  } catch (error) {
    picture = `No image: Pele could not draw this chart (${error.message}).`;
  }
}

console.log(report.slice(0, report.indexOf("## How each ending is reached")).join("\n").trimEnd());
console.log(`\nWrote ${out}\n${picture}`);
process.exit(problems.length ? 1 : 0);
