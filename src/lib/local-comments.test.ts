// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  type LocalComment,
  removeLocalComment,
  saveLocalComment,
  useLocalComments,
} from "./local-comments";

const KEY = (postId: number) => `placeholder-blog:comments:${postId}`;

let seq = 0;
function comment(postId: number, body = "hello"): LocalComment {
  seq += 1;
  return {
    id: 501,
    postId,
    name: "Ada",
    email: "ada@example.com",
    body,
    clientKey: `key-${seq}`,
    createdAt: 1_700_000_000_000 + seq,
  };
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("local comments store", () => {
  it("starts empty", () => {
    const { result } = renderHook(() => useLocalComments(1));
    expect(result.current).toEqual([]);
  });

  it("saves comments per post and re-renders subscribers", () => {
    const { result } = renderHook(() => useLocalComments(1));
    const c = comment(1);

    act(() => {
      saveLocalComment(c);
      saveLocalComment(comment(2));
    });

    expect(result.current).toEqual([c]);
    expect(JSON.parse(window.localStorage.getItem(KEY(1))!)).toEqual([c]);
    expect(JSON.parse(window.localStorage.getItem(KEY(2))!)).toHaveLength(1);
  });

  it("persists across mounts (i.e. page reloads)", () => {
    const c = comment(3);
    saveLocalComment(c);
    const { result } = renderHook(() => useLocalComments(3));
    expect(result.current).toEqual([c]);
  });

  it("removes a comment by client key and cleans up the key when empty", () => {
    const a = comment(1, "a");
    const b = comment(1, "b");
    saveLocalComment(a);
    saveLocalComment(b);
    const { result } = renderHook(() => useLocalComments(1));

    act(() => removeLocalComment(1, a.clientKey));
    expect(result.current).toEqual([b]);

    act(() => removeLocalComment(1, b.clientKey));
    expect(result.current).toEqual([]);
    expect(window.localStorage.getItem(KEY(1))).toBeNull();
  });

  it("returns a referentially stable snapshot between renders", () => {
    saveLocalComment(comment(1));
    const { result, rerender } = renderHook(() => useLocalComments(1));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it("ignores corrupted or foreign data", () => {
    window.localStorage.setItem(KEY(1), "{not json");
    expect(renderHook(() => useLocalComments(1)).result.current).toEqual([]);

    const good = comment(2);
    window.localStorage.setItem(KEY(2), JSON.stringify([good, { body: 42 }, null, "x"]));
    expect(renderHook(() => useLocalComments(2)).result.current).toEqual([good]);
  });

  it("keeps at most 50 comments per post", () => {
    for (let i = 0; i < 55; i++) saveLocalComment(comment(1, `c${i}`));
    const stored = JSON.parse(window.localStorage.getItem(KEY(1))!) as LocalComment[];
    expect(stored).toHaveLength(50);
    expect(stored.at(-1)!.body).toBe("c54");
  });

  it("picks up changes made in another tab", () => {
    const { result } = renderHook(() => useLocalComments(1));
    const fromOtherTab = comment(1, "other tab");

    act(() => {
      // Другая вкладка пишет напрямую в localStorage и шлёт событие storage.
      window.localStorage.setItem(KEY(1), JSON.stringify([fromOtherTab]));
      window.dispatchEvent(new StorageEvent("storage", { key: KEY(1) }));
    });

    expect(result.current).toEqual([fromOtherTab]);
  });
});
