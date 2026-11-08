import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { cardsFromNote } from "../src/notes/flashcards";
import { noteFileName, noteToMarkdown } from "../src/notes/markdown";
import { searchNotes } from "../src/notes/search";
import { TEMPLATES, callout, templateDoc } from "../src/notes/templates";
import { countWords, extractLinks, imageIds, isEmptyDoc, plainText, readingMinutes, snippet } from "../src/notes/text";
import type { Note, NoteNode } from "../src/notes/types";
import { folderList } from "../src/notes/store";
import { notesAsFiles } from "../src/store/backup";

const p = (text: string): NoteNode => ({ type: "paragraph", content: [{ type: "text", text }] });
const doc = (...content: NoteNode[]): NoteNode => ({ type: "doc", content });
const code = (text: string, language = "cpp"): NoteNode => ({ type: "codeBlock", attrs: { language }, content: [{ type: "text", text }] });
const note = (over: Partial<Note>): Note => ({ id: "n", title: "T", doc: doc(), text: "", folder: "", tags: [], pinned: false, noteLinks: [], itemLinks: [], words: 0, createdAt: 0, updatedAt: 0, ...over });

describe("reading a note", () => {
  const d = doc(
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Graphs" }] },
    code("unordered_map<int,int> seen;"),
    { type: "paragraph", content: [{ type: "text", text: "see " }, { type: "mention", attrs: { id: "dsa:a", label: "Two Sum" } }, { type: "noteLink", attrs: { id: "n2", label: "Hashing" } }, { type: "inlineMath", attrs: { latex: "O(n)" } }] },
    { type: "mermaid", attrs: { code: "flowchart LR" } },
    { type: "image", attrs: { src: "cci-img:abc" } }
  );
  it("includes code, mentions, math and diagrams in the text", () => {
    const t = plainText(d);
    for (const s of ["Graphs", "unordered_map", "Two Sum", "Hashing", "O(n)", "flowchart"]) assert.ok(t.includes(s), s);
  });
  it("finds links and images", () => {
    assert.deepEqual(extractLinks(d), { noteLinks: ["n2"], itemLinks: ["dsa:a"] });
    assert.deepEqual(imageIds(d), ["abc"]);
  });
  it("counts words and reading time", () => {
    assert.equal(countWords("one  two\nthree"), 3);
    assert.equal(readingMinutes(0), 1);
    assert.equal(readingMinutes(600), 3);
  });
  it("treats an image-only note as not empty", () => {
    assert.equal(isEmptyDoc(doc({ type: "paragraph" })), true);
    assert.equal(isEmptyDoc(doc({ type: "image", attrs: { src: "cci-img:a" } })), false);
  });
  it("cuts a snippet around the match", () => {
    assert.ok(snippet("x".repeat(200) + " needle " + "y".repeat(200), ["needle"], 60).includes("needle"));
  });
});

describe("Markdown", () => {
  it("writes formatting, lists and code", () => {
    const md = noteToMarkdown({
      title: "Two Sum",
      tags: ["hash"],
      doc: doc(
        { type: "paragraph", content: [{ type: "text", text: "bold", marks: [{ type: "bold" }] }, { type: "text", text: " " }, { type: "text", text: "x", marks: [{ type: "code" }] }, { type: "text", text: " " }, { type: "text", text: "site", marks: [{ type: "link", attrs: { href: "https://a.b" } }] }] },
        { type: "bulletList", content: [{ type: "listItem", content: [p("one")] }] },
        { type: "orderedList", attrs: { start: 1 }, content: [{ type: "listItem", content: [p("first")] }] },
        { type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [p("done")] }] },
        code("int x;", "cpp")
      ),
    });
    for (const s of ["# Two Sum", "#hash", "**bold**", "`x`", "[site](https://a.b)", "- one", "1. first", "- [x] done", "```cpp\nint x;\n```"]) assert.ok(md.includes(s), s);
  });
  it("gives every custom block a readable form", () => {
    const md = noteToMarkdown({
      title: "",
      tags: [],
      doc: doc(
        callout("mistake", "Forgot n=0"),
        { type: "details", content: [{ type: "detailsSummary", content: [{ type: "text", text: "Why?" }] }, { type: "detailsContent", content: [p("Because")] }] },
        { type: "blockMath", attrs: { latex: "x^2" } },
        { type: "mermaid", attrs: { code: "graph TD" } },
        { type: "table", content: [{ type: "tableRow", content: [{ type: "tableHeader", content: [p("a")] }, { type: "tableHeader", content: [p("b")] }] }, { type: "tableRow", content: [{ type: "tableCell", content: [p("1")] }, { type: "tableCell", content: [p("2")] }] }] }
      ),
    });
    for (const s of ["# Untitled", "> **🐞 Mistake**", "> Forgot n=0", "<summary>Why?</summary>", "Because", "$$\nx^2\n$$", "```mermaid\ngraph TD\n```", "| a | b |", "| --- | --- |", "| 1 | 2 |"]) assert.ok(md.includes(s), s);
  });
  it("makes safe file names", () => {
    assert.equal(noteFileName('a/b:c*"d'), "a b c d");
    assert.equal(noteFileName("   "), "Untitled");
  });
  it("exports notes into their folders, without clashes or the trash", () => {
    const files = notesAsFiles([note({ id: "1", title: "Two Sum", folder: "DSA/Arrays" }), note({ id: "2", title: "Two Sum", folder: "DSA/Arrays" }), note({ id: "3", title: "Gone", deletedAt: 1 })]);
    assert.deepEqual(Object.keys(files), ["DSA/Arrays/Two Sum.md", "DSA/Arrays/Two Sum 2.md"]);
    assert.deepEqual(Object.keys(notesAsFiles([note({ title: "Loose" })])), ["Loose.md"]);
  });
});

describe("flashcards", () => {
  const toggle: NoteNode = { type: "details", content: [{ type: "detailsSummary", content: [{ type: "text", text: "Why is it O(n)?" }] }, { type: "detailsContent", content: [p("Each element is visited once")] }] };
  it("makes a card from each toggle and callout", () => {
    const cards = cardsFromNote({ title: "Two Sum", doc: doc(toggle, callout("edge", "Empty input")) });
    assert.equal(cards.length, 2);
    assert.equal(cards[0].front, "Why is it O(n)?");
    assert.equal(cards[0].back, "Each element is visited once");
    assert.match(cards[1].front, /Edge case: Two Sum/);
  });
  it("skips empty blocks", () => {
    assert.equal(cardsFromNote({ title: "x", doc: doc(callout("insight")) }).length, 0);
  });
  it("keeps the same id for the same block", () => {
    const a = cardsFromNote({ title: "x", doc: doc(toggle) })[0].source;
    const b = cardsFromNote({ title: "renamed", doc: doc(p("new text"), toggle) })[0].source;
    assert.equal(a, b);
  });
});

describe("templates", () => {
  it("covers each kind of note with the promised sections", () => {
    assert.deepEqual(TEMPLATES.map((t) => t.id), ["dsa", "pattern", "subject", "design", "upsolve"]);
    const headings = (id: string) => (templateDoc(id).content ?? []).filter((n) => n.type === "heading").map((n) => n.content?.[0].text);
    assert.deepEqual(headings("dsa"), ["Link", "Brute force", "Optimal", "Code", "Complexity", "Edge cases", "Mistakes"]);
    assert.deepEqual(headings("design"), ["Requirements", "Estimates", "API", "Data model", "Diagram", "Bottlenecks"]);
    assert.deepEqual(headings("upsolve"), ["Problem", "What I tried", "Key trick", "Fixed code"]);
  });
});

describe("search", () => {
  const list = [
    note({ id: "a", title: "Graphs", text: "bfs uses a queue", tags: ["bfs"] }),
    note({ id: "b", title: "Maps", text: "std::unordered_map<int,int> freq; dp[i] = dp[i-1]" }),
    note({ id: "c", title: "Trashed queue", text: "queue", deletedAt: 5 }),
  ];
  it("finds text inside code", () => {
    assert.equal(searchNotes(list, "unordered_map")[0].note.id, "b");
  });
  it("matches prefixes and tags, and skips the trash", () => {
    assert.deepEqual(searchNotes(list, "queu").map((h) => h.note.id), ["a"]);
    assert.equal(searchNotes(list, "bfs")[0].note.id, "a");
  });
  it("returns nothing for an empty search", () => assert.equal(searchNotes(list, "  ").length, 0));
});

describe("folders", () => {
  it("lists parents of nested folders and empty folders, once", () => {
    assert.deepEqual(folderList([note({ folder: "DSA/Graphs" }), note({ folder: "DSA/Graphs" }), note({ folder: "Old", deletedAt: 1 })], ["OS"]), ["DSA", "DSA/Graphs", "OS"]);
  });
});
