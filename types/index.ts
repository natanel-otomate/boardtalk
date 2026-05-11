export interface Comment {
  id: string;
  board_id: string;
  user_id: string;
  user_name: string;
  body: string;
  created_at: string;
  reply_count: number;
  reactions?: Reaction[];
}

export interface Reply {
  id: string;
  comment_id: string;
  user_id: string;
  user_name: string;
  body: string;
  created_at: string;
}

export interface Reaction {
  id: string;
  comment_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

export interface MondayContext {
  boardId: string | number;
  userId: string | number;
  workspaceId?: string | number;
  accountId?: string | number;
  theme?: string;
}

export interface MondaySDKContext {
  boardId: string | number;
  userId: string | number;
  workspaceId?: string | number;
  accountId?: string | number;
  theme?: string;
  data?: Record<string, unknown>;
}

export interface PaginatedCommentsResponse {
  comments: Comment[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface CreateCommentPayload {
  board_id: string;
  user_id: string;
  user_name: string;
  body: string;
}

export interface CreateReplyPayload {
  comment_id: string;
  user_id: string;
  user_name: string;
  body: string;
}

export interface UpsertReactionPayload {
  comment_id: string;
  user_id: string;
  emoji: string;
}

export interface ReactionCount {
  emoji: string;
  count: number;
  reacted: boolean;
}

export interface Database {
  public: {
    Tables: {
      comments: {
        Row: {
          id: string;
          board_id: string;
          user_id: string;
          user_name: string;
          body: string;
          created_at: string;
          reply_count: number;
        };
        Insert: {
          id?: string;
          board_id: string;
          user_id: string;
          user_name: string;
          body: string;
          created_at?: string;
          reply_count?: number;
        };
        Update: {
          id?: string;
          board_id?: string;
          user_id?: string;
          user_name?: string;
          body?: string;
          created_at?: string;
          reply_count?: number;
        };
      };
      replies: {
        Row: {
          id: string;
          comment_id: string;
          user_id: string;
          user_name: string;
          body: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          comment_id: string;
          user_id: string;
          user_name: string;
          body: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          comment_id?: string;
          user_id?: string;
          user_name?: string;
          body?: string;
          created_at?: string;
        };
      };
      reactions: {
        Row: {
          id: string;
          comment_id: string;
          user_id: string;
          emoji: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          comment_id: string;
          user_id: string;
          emoji: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          comment_id?: string;
          user_id?: string;
          emoji?: string;
          created_at?: string;
        };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}