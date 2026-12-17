import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { API_URL } from "./config";
import type { Comment, NewComment, Post, PostsPage, User } from "./types";

export const POSTS_PER_PAGE = 12;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
  ) {
    super(`JSONPlaceholder responded ${status} for ${path}`);
    this.name = "ApiError";
  }
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...init?.headers,
    },
    signal: init?.signal ?? AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new ApiError(res.status, path);
  return res;
}

/* ------------------------------------------------------------------ */
/* Чтение. Все функции кэшируются директивой `use cache`: ответы       */
/* JSONPlaceholder статичны, поэтому страницы пререндерятся на билде,  */
/* а повторные запросы не ходят во внешний API.                        */
/* ------------------------------------------------------------------ */

/** GET /posts?_page=N&_limit=12 — страница ленты + общее число постов. */
export async function getPostsPage(page: number): Promise<PostsPage> {
  "use cache";
  cacheLife("hours");
  cacheTag("posts", `posts-page-${page}`);

  const res = await request(`/posts?_page=${page}&_limit=${POSTS_PER_PAGE}`);
  const posts = (await res.json()) as Post[];
  const total = Number(res.headers.get("x-total-count")) || posts.length;
  return { posts, total };
}

/** GET /posts — нужен для generateStaticParams и навигации «пред./след.». */
export async function getAllPostIds(): Promise<number[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("posts");

  const res = await request("/posts");
  const posts = (await res.json()) as Post[];
  return posts.map((p) => p.id);
}

/** GET /posts/{id}. Возвращает null, если поста нет (404). */
export async function getPost(id: number): Promise<Post | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(`post-${id}`);

  try {
    const res = await request(`/posts/${id}`);
    return (await res.json()) as Post;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** GET /posts/{id}/comments */
export async function getComments(postId: number): Promise<Comment[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(`post-${postId}-comments`);

  const res = await request(`/posts/${postId}/comments`);
  return (await res.json()) as Comment[];
}

/* ------------------------------------------------------------------ */
/* Запись                                                             */
/* ------------------------------------------------------------------ */

/**
 * POST /posts/{id}/comments.
 * JSONPlaceholder имитирует создание: отвечает 201 с id=501, но ничего
 * не сохраняет — поэтому новый комментарий показывается из ответа API
 * на клиенте, а не перечитывается с сервера.
 */
export async function createComment(
  postId: number,
  data: NewComment,
): Promise<Comment> {
  const res = await request(`/posts/${postId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify({ ...data, postId }),
  });
  return (await res.json()) as Comment;
}

/* ------------------------------------------------------------------ */
/* Авторы (сверх ТЗ): GET /users, /users/{id}, /posts?userId={id}      */
/* ------------------------------------------------------------------ */

/** GET /users — 10 авторов, нужен для имён в ленте и generateStaticParams. */
export async function getUsers(): Promise<User[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("users");

  const res = await request("/users");
  return (await res.json()) as User[];
}

/** GET /users/{id}. Возвращает null, если автора нет (404). */
export async function getUser(id: number): Promise<User | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(`user-${id}`);

  try {
    const res = await request(`/users/${id}`);
    return (await res.json()) as User;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** GET /posts?userId={id} */
export async function getPostsByUser(userId: number): Promise<Post[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("posts", `user-${userId}-posts`);

  const res = await request(`/posts?userId=${userId}`);
  return (await res.json()) as Post[];
}

/** id → имя автора; если /users недоступен, лента работает без имён. */
export async function getAuthorNames(): Promise<Map<number, string>> {
  const users = await getUsers().catch(() => []);
  return new Map(users.map((u) => [u.id, u.name]));
}
