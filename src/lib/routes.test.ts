import { describe, expect, it } from "vitest";
import {
  internalPath,
  matchAuthorRoute,
  matchInternalRoute,
  matchPublicRoute,
  parsePostId,
  publicPath,
  routes,
} from "./routes";

describe("routes", () => {
  it("builds public URLs in the format from the spec", () => {
    expect(routes.post(42)).toBe("/post-42");
    expect(routes.comments(42)).toBe("/post-42-comments");
    expect(routes.homePage(1)).toBe("/");
    expect(routes.homePage(3)).toBe("/?page=3");
  });
});

describe("matchPublicRoute", () => {
  it.each([
    ["/post-1", { page: "post", id: 1 }],
    ["/post-100", { page: "post", id: 100 }],
    ["/post-7-comments", { page: "comments", id: 7 }],
    ["/post-7/", { page: "post", id: 7 }],
  ])("matches %s", (path, expected) => {
    expect(matchPublicRoute(path)).toEqual(expected);
  });

  it.each([
    "/post-",
    "/post-0",
    "/post-01",
    "/post-abc",
    "/post--1",
    "/post-1.5",
    "/post-7-comment",
    "/post-7-comments-x",
    "/post-7/comments",
    "/posts-7",
    "/xpost-7",
    "/post-12345678901",
  ])("rejects %s", (path) => {
    expect(matchPublicRoute(path)).toBeNull();
  });
});

describe("matchInternalRoute", () => {
  it("matches internal App Router paths", () => {
    expect(matchInternalRoute("/posts/5")).toEqual({ page: "post", id: 5 });
    expect(matchInternalRoute("/posts/5/comments")).toEqual({ page: "comments", id: 5 });
  });

  it("rejects anything else", () => {
    expect(matchInternalRoute("/posts")).toBeNull();
    expect(matchInternalRoute("/posts/abc")).toBeNull();
    expect(matchInternalRoute("/posts/5/other")).toBeNull();
  });
});

describe("public ↔ internal paths", () => {
  it.each(["/post-9", "/post-9-comments"])("round-trips %s", (path) => {
    const route = matchPublicRoute(path)!;
    const internal = internalPath(route);
    expect(matchInternalRoute(internal)).toEqual(route);
    expect(publicPath(route)).toBe(path);
  });
});

describe("parsePostId", () => {
  it("accepts positive integers only", () => {
    expect(parsePostId("42")).toBe(42);
    expect(parsePostId("0")).toBeNull();
    expect(parsePostId("-1")).toBeNull();
    expect(parsePostId("4.2")).toBeNull();
    expect(parsePostId("1e3")).toBeNull();
    expect(parsePostId("abc")).toBeNull();
    expect(parsePostId("99999999999999999999")).toBeNull();
  });
});

describe("authors", () => {
  it("builds and matches author URLs", () => {
    expect(routes.author(3)).toBe("/authors/3");
    expect(matchAuthorRoute("/authors/3")).toBe(3);
    expect(matchAuthorRoute("/authors/3/")).toBe(3);
    expect(matchAuthorRoute("/authors")).toBeNull();
    expect(matchAuthorRoute("/authors/abc")).toBeNull();
    expect(matchAuthorRoute("/authors/3/posts")).toBeNull();
  });
});
