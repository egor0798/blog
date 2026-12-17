import { beforeEach, describe, expect, it, vi } from "vitest";
import { createComment } from "@/lib/api";
import { addComment, type CommentFormState } from "./actions";

vi.mock("@/lib/api", () => ({ createComment: vi.fn() }));

const idle: CommentFormState = { status: "idle" };

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const valid = { name: "Ada Lovelace", email: "ada@example.com", body: "Great post!" };

describe("addComment server action", () => {
  beforeEach(() => {
    vi.mocked(createComment).mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("posts a valid comment and returns it with a unique client key", async () => {
    vi.mocked(createComment).mockResolvedValue({ id: 501, postId: 3, ...valid });

    const first = await addComment(3, idle, form(valid));
    const second = await addComment(3, idle, form(valid));

    expect(createComment).toHaveBeenCalledWith(3, valid);
    expect(first.status).toBe("success");
    if (first.status !== "success" || second.status !== "success") return;
    expect(first.comment).toMatchObject({ id: 501, postId: 3, ...valid });
    // JSONPlaceholder всегда возвращает id 501 — ключи должны различаться.
    expect(first.comment.clientKey).not.toBe(second.comment.clientKey);
  });

  it("trims input before validating and sending", async () => {
    vi.mocked(createComment).mockResolvedValue({ id: 501, postId: 1, ...valid });
    await addComment(1, idle, form({ name: "  Ada Lovelace ", email: " ada@example.com ", body: " Great post! " }));
    expect(createComment).toHaveBeenCalledWith(1, valid);
  });

  it("returns field errors and keeps the entered values", async () => {
    const input = { name: "A", email: "not-an-email", body: "  " };
    const result = await addComment(1, idle, form(input));

    expect(createComment).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      status: "error",
      fieldErrors: {
        name: expect.any(String),
        email: expect.any(String),
        body: expect.any(String),
      },
      values: { name: "A", email: "not-an-email", body: "" },
    });
  });

  it("rejects over-long fields", async () => {
    const result = await addComment(1, idle, form({ ...valid, body: "x".repeat(1001) }));
    expect(result.status === "error" && result.fieldErrors?.body).toBeTruthy();
  });

  it("rejects an invalid post id without calling the API", async () => {
    for (const id of [0, -1, 1.5, Number.NaN]) {
      const result = await addComment(id, idle, form(valid));
      expect(result.status).toBe("error");
    }
    expect(createComment).not.toHaveBeenCalled();
  });

  it("reports API failures without losing the input", async () => {
    vi.mocked(createComment).mockRejectedValue(new Error("network down"));
    const result = await addComment(1, idle, form(valid));
    expect(result).toMatchObject({ status: "error", values: valid });
    expect(result.status === "error" && result.fieldErrors).toBeFalsy();
  });
});
