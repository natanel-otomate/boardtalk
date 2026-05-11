import { useState, useEffect, useCallback } from "react";
import { Comment, Reply } from "@/types";
import ReactionBar from "@/components/ReactionBar";
import { createBrowserClient } from "@/lib/supabase";

interface CommentItemProps {
  comment: Comment;
  currentUserId: string;
  boardId: string;
}

interface ReplyFormState {
  body: string;
  isSubmitting: boolean;
  error: string | null;
}

export default function CommentItem({
  comment,
  currentUserId,
  boardId,
}: CommentItemProps) {
  const [showReplies, setShowReplies] = useState(false);
  const [showReplyInput, setShowReplyInput] = useState(false);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [repliesLoading, setRepliesLoading] = useState(false);
  const [repliesError, setRepliesError] = useState<string | null>(null);
  const [replyForm, setReplyForm] = useState<ReplyFormState>({
    body: "",
    isSubmitting: false,
    error: null,
  });
  const [localReplyCount, setLocalReplyCount] = useState(
    comment.reply_count ?? 0
  );

  const fetchReplies = useCallback(async () => {
    setRepliesLoading(true);
    setRepliesError(null);
    try {
      const res = await fetch(
        `/api/comments/${comment.id}/replies?board_id=${boardId}`
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error ?? `Failed to load replies (${res.status})`);
      }
      const data: Reply[] = await res.json();
      setReplies(data);
    } catch (err: unknown) {
      setRepliesError(
        err instanceof Error ? err.message : "Failed to load replies"
      );
    } finally {
      setRepliesLoading(false);
    }
  }, [comment.id, boardId]);

  useEffect(() => {
    if (showReplies) {
      fetchReplies();
    }
  }, [showReplies, fetchReplies]);

  const handleToggleReplies = () => {
    setShowReplies((prev) => !prev);
  };

  const handleToggleReplyInput = () => {
    setShowReplyInput((prev) => !prev);
    if (!showReplies && !showReplyInput) {
      setShowReplies(true);
    }
  };

  const handleReplyBodyChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    setReplyForm((prev) => ({ ...prev, body: e.target.value, error: null }));
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedBody = replyForm.body.trim();
    if (!trimmedBody) {
      setReplyForm((prev) => ({
        ...prev,
        error: "Reply cannot be empty.",
      }));
      return;
    }

    setReplyForm((prev) => ({ ...prev, isSubmitting: true, error: null }));

    const optimisticReply: Reply = {
      id: `optimistic-${Date.now()}`,
      comment_id: comment.id,
      author_id: currentUserId,
      author_name: "You",
      body: trimmedBody,
      created_at: new Date().toISOString(),
    };

    setReplies((prev) => [...prev, optimisticReply]);
    setLocalReplyCount((prev) => prev + 1);
    setShowReplies(true);

    try {
      const res = await fetch(`/api/comments/${comment.id}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: trimmedBody,
          author_id: currentUserId,
          board_id: boardId,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error ?? `Failed to post reply (${res.status})`);
      }

      const savedReply: Reply = await res.json();

      setReplies((prev) =>
        prev.map((r) => (r.id === optimisticReply.id ? savedReply : r))
      );
      setReplyForm({ body: "", isSubmitting: false, error: null });
      setShowReplyInput(false);
    } catch (err: unknown) {
      setReplies((prev) =>
        prev.filter((r) => r.id !== optimisticReply.id)
      );
      setLocalReplyCount((prev) => Math.max(0, prev - 1));
      setReplyForm((prev) => ({
        ...prev,
        isSubmitting: false,
        error:
          err instanceof Error ? err.message : "Failed to post reply. Try again.",
      }));
    }
  };

  const formattedDate = (() => {
    try {
      return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(comment.created_at));
    } catch {
      return comment.created_at;
    }
  })();

  const replyFormattedDate = (dateStr: string) => {
    try {
      return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(dateStr));
    } catch {
      return dateStr;
    }
  };

  return (
    <article className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 flex flex-col gap-3">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-sm font-semibold uppercase select-none">
            {comment.author_name?.charAt(0) ?? "?"}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate">
              {comment.author_name ?? "Unknown"}
            </p>
            <time
              dateTime={comment.created_at}
              className="text-xs text-gray-400"
            >
              {formattedDate}
            </time>
          </div>
        </div>
      </header>

      {/* Body */}
      <p className="text-sm text-gray-800 whitespace-pre-wrap break-words leading-relaxed">
        {comment.body}
      </p>

      {/* Reaction Bar */}
      <ReactionBar
        commentId={comment.id}
        currentUserId={currentUserId}
        boardId={boardId}
        initialReactions={comment.reactions ?? []}
      />

      {/* Footer actions */}
      <footer className="flex items-center gap-4 pt-1">
        <button
          type="button"
          onClick={handleToggleReplies}
          className="flex items-center gap-1 text-xs text-gray-500 hover:text-indigo-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
          aria-expanded={showReplies}
          aria-label={
            showReplies
              ? "Hide replies"
              : `Show ${localReplyCount} ${localReplyCount === 1 ? "reply" : "replies"}`
          }
        >
          <svg
            className="w-3.5 h-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
          <span>
            {localReplyCount} {localReplyCount === 1 ? "reply" : "replies"}
          </span>
        </button>

        <button
          type="button"
          onClick={handleToggleReplyInput}
          className="text-xs text-gray-500 hover:text-indigo-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
          aria-pressed={showReplyInput}
        >
          {showReplyInput ? "Cancel" : "Reply"}
        </button>
      </footer>

      {/* Inline reply input */}
      {showReplyInput && (
        <form
          onSubmit={handleSubmitReply}
          className="flex flex-col gap-2 pt-1"
          aria-label="Write a reply"
        >
          <textarea
            value={replyForm.body}
            onChange={handleReplyBodyChange}
            placeholder="Write a reply…"
            rows={2}
            disabled={replyForm.isSubmitting}
            className="w-full resize-none rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed transition"
            aria-label="Reply text"
          />
          {replyForm.error && (
            <p role="alert" className="text-xs text-red-600">
              {replyForm.error}
            </p>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowReplyInput(false);
                setReplyForm({ body: "", isSubmitting: false, error: null });
              }}
              className="text-xs text-gray-500 hover:text-gray-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded px-2 py-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={replyForm.isSubmitting || !replyForm.body.trim()}
              className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {replyForm.isSubmitting ? (
                <>
                  <svg
                    className="animate-spin w-3 h-3"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8z"
                    />
                  </svg>
                  Posting…
                </>
              ) : (
                "Post Reply"
              )}
            </button>
          </div>
        </form>
      )}

      {/* Replies list */}
      {showReplies && (
        <section
          aria-label="Replies"
          className="flex flex-col gap-3 pl-4 border-l-2 border-indigo-100 mt-1"
        >
          {repliesLoading && (
            <div className="flex items-center gap-2 py-2">
              <svg
                className="animate-spin w-4 h-4 text-indigo-400"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v8z"
                />
              </svg>
              <span className="text-xs text-gray-400">Loading replies…</span>
            </div>
          )}

          {repliesError && !repliesLoading && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 rounded-md bg-red-50 border border-red-200 px-3 py-2"
            >
              <p className="text-xs text-red-700">{repliesError}</p>
              <button
                type="button"
                onClick={fetchReplies}
                className="text-xs text-indigo-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
              >
                Retry
              </button>
            </div>
          )}

          {!repliesLoading && !repliesError && replies.length === 0 && (
            <p className="text-xs text-gray-400 py-1">No replies yet.</p>
          )}

          {!repliesLoading &&
            !repliesError &&
            replies.map((reply) => (
              <article
                key={reply.id}
                className="flex flex-col gap-1.5"
                aria-label={`Reply by ${reply.author_name ?? "Unknown"}`}
              >
                <header className="flex items-center gap-2">
                  <div className="flex-shrink-0 w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-xs font-semibold uppercase select-none">
                    {reply.author_name?.charAt(0) ?? "?"}
                  </div>
                  <p className="text-xs font-semibold text-gray-800 truncate">
                    {reply.author_name ?? "Unknown"}
                  </p>
                  <time
                    dateTime={reply.created_at}
                    className="text-xs text-gray-400 ml-auto flex-shrink-0"
                  >
                    {replyFormattedDate(reply.created_at)}
                  </time>
                </header>
                <p className="text-xs text-gray-700 whitespace-pre-wrap break-words leading-relaxed pl-8">
                  {reply.body}
                </p>
              </article>
            ))}
        </section>
      )}
    </article>
  );
}