export interface Post {
  userId: number;
  id: number;
  title: string;
  body: string;
}

export interface Comment {
  postId: number;
  id: number;
  name: string;
  email: string;
  body: string;
}

export interface PostsPage {
  posts: Post[];
  total: number;
}

export type NewComment = Pick<Comment, "name" | "email" | "body">;
