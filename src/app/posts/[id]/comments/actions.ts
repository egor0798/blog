"use server";

import { createComment } from "@/lib/api";
import type { Comment, NewComment } from "@/lib/types";

export type FieldErrors = Partial<Record<keyof NewComment, string>>;

export type CommentFormState =
  | { status: "idle" }
  | { status: "success"; comment: Comment & { clientKey: string } }
  | { status: "error"; message: string; fieldErrors?: FieldErrors; values: NewComment };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(values: NewComment): FieldErrors {
  const errors: FieldErrors = {};
  if (values.name.length < 2) errors.name = "Name must be at least 2 characters.";
  else if (values.name.length > 80) errors.name = "Name is too long (max 80).";
  if (!EMAIL_RE.test(values.email)) errors.email = "Enter a valid email address.";
  if (values.body.length < 3) errors.body = "Comment must be at least 3 characters.";
  else if (values.body.length > 1000) errors.body = "Comment is too long (max 1000).";
  return errors;
}

/**
 * Server Action: валидирует данные на сервере (клиентской валидации
 * доверять нельзя) и отправляет POST /posts/{id}/comments.
 * Аргументы Server Action приходят с клиента, поэтому postId тоже проверяется.
 */
export async function addComment(
  postId: number,
  _prev: CommentFormState,
  formData: FormData,
): Promise<CommentFormState> {
  if (!Number.isSafeInteger(postId) || postId <= 0) {
    return { status: "error", message: "Unknown post.", values: { name: "", email: "", body: "" } };
  }

  const values: NewComment = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    body: String(formData.get("body") ?? "").trim(),
  };

  const fieldErrors = validate(values);
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Please fix the highlighted fields.", fieldErrors, values };
  }

  try {
    const created = await createComment(postId, values);
    return {
      status: "success",
      // JSONPlaceholder всегда отвечает id=501 — для React-ключей нужен свой.
      comment: { ...created, postId, clientKey: crypto.randomUUID() },
    };
  } catch (error) {
    console.error("Failed to create comment", error);
    return {
      status: "error",
      message: "Couldn’t send your comment. Please try again.",
      values,
    };
  }
}
