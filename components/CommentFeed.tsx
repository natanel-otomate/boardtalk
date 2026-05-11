'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Comment } from '@/types';
import CommentItem from '@/components/CommentItem';

const POLL_INTERVAL_MS = 10_000;
const PAGE_SIZE = 20;

interface CommentFeedProps {
  boardId: string;
  userId: string;
  userName: string;
}

interface FetchCommentsResult {
  comments: Comment[];
  hasMore: boolean;
  total: number;
}

export default function CommentFeed({ boardId, userId, userName }: CommentFeedProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [newCommentBody, setNewCommentBody] = useState<string>('');
  const [isPosting, setIsPosting] = useState<boolean>(false);
  const [postError, setPostError] = useState<string | null>(null);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const fetchComments = useCallback(
    async (targetPage: number, isBackground: boolean = false): Promise<FetchCommentsResult | null> => {
      try {
        const params = new URLSearchParams({
          board_id: boardId,
          page: String(targetPage),
          page_size: String(PAGE_SIZE),
        });

        const res = await fetch(`/api/comments?${params.toString()}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body?.error ?? `Request failed with status ${res.status}`);
        }

        const data = await res.json();
        return {
          comments: data.comments as Comment[],
          hasMore: data.hasMore as boolean,
          total: data.total as number,
        };
      } catch (err) {
        if (!isBackground) {
          setError(err instanceof Error ? err.message : 'Failed to load comments.');
        }
        return null;
      }
    },
    [boardId]
  );

  const loadInitialComments = useCallback(async () => {
    setIsInitialLoading(true);
    setError(null);
    const result = await fetchComments(1, false);
    if (!isMountedRef.current) return;
    if (result) {
      setComments(result.comments);
      setHasMore(result.hasMore);
      setPage(1);
    }
    setIsInitialLoading(false);
  }, [fetchComments]);

  const pollLatestComments = useCallback(async () => {
    const result = await fetchComments(1, true);
    if (!isMountedRef.current) return;
    if (result) {
      setComments((prev) => {
        const existingIds = new Set(prev.map((c) => c.id));
        const newOnes = result.comments.filter((c) => !existingIds.has(c.id));
        if (newOnes.length === 0) return prev;
        return [...newOnes, ...prev];
      });
      setHasMore(result.hasMore);
    }
  }, [fetchComments]);

  useEffect(() => {
    isMountedRef.current = true;
    loadInitialComments();

    return () => {
      isMountedRef.current = false;
    };
  }, [loadInitialComments]);

  useEffect(() => {
    if (isInitialLoading) return;

    intervalRef.current = setInterval(() => {
      pollLatestComments();
    }, POLL_INTERVAL_MS);

    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isInitialLoading, pollLatestComments]);

  const handleLoadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    const nextPage = page + 1;
    const result = await fetchComments(nextPage, false);
    if (!isMountedRef.current) return;
    if (result) {
      setComments((prev) => {
        const existingIds = new Set(prev.map((c) => c.id));
        const deduplicated = result.comments.filter((c) => !existingIds.has(c.id));
        return [...prev, ...deduplicated];
      });
      setHasMore(result.hasMore);
      setPage(nextPage);
    }
    setIsLoadingMore(false);
  }, [isLoadingMore, hasMore, page, fetchComments]);

  const handlePostComment = useCallback(async () => {
    const body = newCommentBody.trim();
    if (!body || isPosting) return;

    const optimisticComment: Comment = {
      id: `optimistic-${Date.now()}`,
      board_id: boardId,
      user_id: userId,
      user_name: userName,
      body,
      created_at: new Date().toISOString(),
      reply_count: 0,
      reactions: [],
    };

    setComments((prev) => [optimisticComment, ...prev]);
    setNewCommentBody('');
    setIsPosting(true);
    setPostError(null);

    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ board_id: boardId, user_id: userId, user_name: userName, body }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error ?? `Post failed with status ${res.status}`);
      }

      const { comment: savedComment } = await res.json();

      if (!isMountedRef.current) return;

      setComments((prev) =>
        prev.map((c) => (c.id === optimisticComment.id ? (savedComment as Comment) : c))
      );
    } catch (err) {
      if (!isMountedRef.current) return;
      setComments((prev) => prev.filter((c) => c.id !== optimisticComment.id));
      setPostError(err instanceof Error ? err.message : 'Failed to post comment. Please try again.');
    } finally {
      if (isMountedRef.current) {
        setIsPosting(false);
      }
    }
  }, [newCommentBody, isPosting, boardId, userId, userName]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handlePostComment();
      }
    },
    [handlePostComment]
  );

  const handleCommentUpdated = useCallback((updatedComment: Comment) => {
    setComments((prev) =>
      prev.map((c) => (c.id === updatedComment.id ? updatedComment : c))
    );
  }, []);

  if (isInitialLoading) {
    return (
      <div className="flex items-center justify-center h-64 w-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-gray-500">Loading comments…</p>
        </div>
      </div>
    );
  }

  if (error && comments.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 w-full gap-4">
        <p className="text-sm text-red-500 font-medium">{error}</p>
        <button
          onClick={loadInitialComments}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:bg-blue-800 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full max-w-3xl mx-auto px-4 py-6 gap-6">
      {/* Compose box */}
      <div className="flex flex-col gap-2 bg-white border border-gray-200 rounded-xl shadow-sm p-4">
        <label htmlFor="new-comment" className="text-sm font-semibold text-gray-700">
          Add a comment
        </label>
        <textarea
          id="new-comment"
          rows={3}
          value={newCommentBody}
          onChange={(e) => setNewCommentBody(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Share a thought about this board… (⌘+Enter to post)"
          disabled={isPosting}
          className="w-full resize-none rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 transition"
        />
        {postError && (
          <p className="text-xs text-red-500 font-medium" role="alert">
            {postError}
          </p>
        )}
        <div className="flex items-center justify-between mt-1">
          <span className="text-xs text-gray-400">
            {newCommentBody.trim().length > 0
              ? `${newCommentBody.trim().length} character${newCommentBody.trim().length !== 1 ? 's' : ''}`
              : ''}
          </span>
          <button
            onClick={handlePostComment}
            disabled={isPosting || !newCommentBody.trim()}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isPosting ? 'Posting…' : 'Post'}
          </button>
        </div>
      </div>

      {/* Non-blocking fetch error banner */}
      {error && comments.length > 0 && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-lg px-4 py-3"
        >
          <p className="text-sm text-red-600">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-red-400 hover:text-red-600 transition-colors text-lg leading-none"
            aria-label="Dismiss error"
          >
            &times;
          </button>
        </div>
      )}

      {/* Comment list */}
      {comments.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-2">
          <p className="text-gray-400 text-sm font-medium">No comments yet.</p>
          <p className="text-gray-300 text-xs">Be the first to start the conversation!</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4 list-none">
          {comments.map((comment) => (
            <li key={comment.id}>
              <CommentItem
                comment={comment}
                currentUserId={userId}
                currentUserName={userName}
                onCommentUpdated={handleCommentUpdated}
              />
            </li>
          ))}
        </ul>
      )}

      {/* Load more */}
      {hasMore && (
        <div className="flex justify-center">
          <button
            onClick={handleLoadMore}
            disabled={isLoadingMore}
            className="px-6 py-2 text-sm font-medium text-blue-600 border border-blue-300 rounded-lg hover:bg-blue-50 active:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isLoadingMore ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin inline-block" />
                Loading…
              </span>
            ) : (
              'Load more comments'
            )}
          </button>
        </div>
      )}
    </div>
  );
}