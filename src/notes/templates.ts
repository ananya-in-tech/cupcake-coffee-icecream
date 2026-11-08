import type { NoteNode } from "./types";

const h = (text: string, level = 2): NoteNode => ({ type: "heading", attrs: { level }, content: [{ type: "text", text }] });
const p = (text = ""): NoteNode => (text ? { type: "paragraph", content: [{ type: "text", text }] } : { type: "paragraph" });
const code = (text = "", language = "cpp"): NoteNode => ({ type: "codeBlock", attrs: { language }, content: text ? [{ type: "text", text }] : undefined });
const bullets = (...items: string[]): NoteNode => ({ type: "bulletList", content: items.map((t) => ({ type: "listItem", content: [p(t)] })) });
export const callout = (kind: CalloutKind, text = ""): NoteNode => ({ type: "callout", attrs: { kind }, content: [p(text)] });

export type CalloutKind = "insight" | "edge" | "mistake" | "complexity" | "pattern";

export const CALLOUTS: Record<CalloutKind, { icon: string; label: string }> = {
  insight: { icon: "💡", label: "Insight" },
  edge: { icon: "⚠️", label: "Edge case" },
  mistake: { icon: "🐞", label: "Mistake" },
  complexity: { icon: "⏱", label: "Complexity" },
  pattern: { icon: "📌", label: "Pattern" },
};

export interface Template {
  id: string;
  label: string;
  blurb: string;
  content: NoteNode[];
}

export const TEMPLATES: Template[] = [
  {
    id: "dsa",
    label: "DSA problem",
    blurb: "Link, brute force, optimal, code, complexity, edge cases, mistakes",
    content: [
      h("Link"), p(),
      h("Brute force"), p(),
      h("Optimal"), callout("insight"),
      h("Code"), code(),
      h("Complexity"), callout("complexity", "Time O(?), space O(?)"),
      h("Edge cases"), callout("edge"),
      h("Mistakes"), callout("mistake"),
    ],
  },
  {
    id: "pattern",
    label: "Pattern",
    blurb: "When to use it, template code, problems that use it",
    content: [h("When to use"), callout("pattern"), h("Template code"), code(), h("Problems that use it"), bullets("Type @ to link a problem")],
  },
  {
    id: "subject",
    label: "Core subject",
    blurb: "Concept, interview explanation, example, follow-ups",
    content: [h("Concept"), p(), h("Interview explanation"), p(), h("Example"), p(), h("Follow-ups"), bullets("")],
  },
  {
    id: "design",
    label: "System design",
    blurb: "Requirements, estimates, API, data model, diagram, bottlenecks",
    content: [
      h("Requirements"), bullets("Functional:", "Non-functional:"),
      h("Estimates"), p(),
      h("API"), code("", "bash"),
      h("Data model"), p(),
      h("Diagram"), { type: "mermaid", attrs: { code: "flowchart LR\n  Client --> API\n  API --> DB[(Database)]" } },
      h("Bottlenecks"), bullets(""),
    ],
  },
  {
    id: "upsolve",
    label: "Contest upsolve",
    blurb: "Problem, what you tried, key trick, fixed code",
    content: [h("Problem"), p(), h("What I tried"), p(), h("Key trick"), callout("insight"), h("Fixed code"), code()],
  },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id);
export const templateDoc = (id: string): NoteNode => ({ type: "doc", content: templateById(id)?.content ?? [p()] });
