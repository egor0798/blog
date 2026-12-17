import { describe, expect, it } from "vitest";
import { capitalize, toParagraphs, toSnippet } from "./text";

describe("toSnippet", () => {
  it("returns short text unchanged, with whitespace collapsed", () => {
    expect(toSnippet("hello\n  world")).toBe("hello world");
  });

  it("cuts long text at a word boundary and adds an ellipsis", () => {
    const text = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do";
    const snippet = toSnippet(text, 30);
    expect(snippet.endsWith("…")).toBe(true);
    expect(snippet.length).toBeLessThanOrEqual(31);
    expect(text.startsWith(snippet.slice(0, -1))).toBe(true);
    expect(snippet).not.toMatch(/\s…$/);
  });

  it("cuts mid-word when there is no reasonable boundary", () => {
    expect(toSnippet("a".repeat(50), 10)).toBe(`${"a".repeat(10)}…`);
  });
});

describe("toParagraphs", () => {
  it("splits by newlines, trims, drops empties and capitalizes", () => {
    expect(toParagraphs("first line\n\n  second line \n")).toEqual([
      "First line",
      "Second line",
    ]);
  });
});

describe("capitalize", () => {
  it("uppercases the first letter only", () => {
    expect(capitalize("hello World")).toBe("Hello World");
    expect(capitalize("")).toBe("");
  });
});
