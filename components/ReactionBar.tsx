'use client';

import { useState, useCallback } from 'react';
import type { Reaction } from '@/types';

const EMOJIS = ['👍', '❤️', '😂', '😮', '🎉'] as const;
type Emoji = typeof EMOJIS[number];

interface ReactionBarProps {
  commentId: string;
  reactions: Reaction[];
  currentUserId: string;
  sessionToken: string;
}

interface ReactionCount {
  emoji: Emoji;
  count: number;
  userHasReacted: boolean;
}

function buildReactionCounts(
  reactions: Reaction[],
  currentUserId: string
): ReactionCount[] {
  return EMOJIS.map((emoji) => {
    const matching = reactions.filter((r) => r.emoji === emoji);
    return {
      emoji,
      count: matching.length,
      userHasReacted: matching.some((r) => r.user_id === currentUserId),
    };
  });
}

export default function ReactionBar({
  commentId,
  reactions: initialReactions,
  currentUserId,
  sessionToken,
}: ReactionBarProps) {
  const [reactions, setReactions] = useState<Reaction[]>(initialReactions);
  const [pendingEmoji, setPendingEmoji] = useState<Emoji | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const counts = buildReactionCounts(reactions, currentUserId);

  const handleReaction = useCallback(
    async (emoji: Emoji) => {
      if (pendingEmoji !== null) return;

      setErrorMsg(null);
      setPendingEmoji(emoji);

      const alreadyReacted = reactions.some(
        (r) => r.emoji === emoji && r.user_id === currentUserId
      );

      // Optimistic update
      let optimisticReactions: Reaction[];
      if (alreadyReacted) {
        optimisticReactions = reactions.filter(
          (r) => !(r.emoji === emoji && r.user_id === currentUserId)
        );
      } else {
        const optimisticReaction: Reaction = {
          id: `optimistic-${emoji}-${currentUserId}`,
          comment_id: commentId,
          user_id: currentUserId,
          emoji,
          created_at: new Date().toISOString(),
        };
        optimisticReactions = [...reactions, optimisticReaction];
      }

      setReactions(optimisticReactions);

      try {
        const res = await fetch(`/api/comments/${commentId}/reactions`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
          },
          body: JSON.stringify({ emoji, user_id: currentUserId }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data?.error ?? `Request failed with status ${res.status}`);
        }

        const data: { reactions: Reaction[] } = await res.json();
        setReactions(data.reactions);
      } catch (err: unknown) {
        // Roll back optimistic update
        setReactions(reactions);
        setErrorMsg(
          err instanceof Error ? err.message : 'Failed to update reaction. Please try again.'
        );
      } finally {
        setPendingEmoji(null);
      }
    },
    [commentId, currentUserId, pendingEmoji, reactions, sessionToken]
  );

  return (
    <div className="mt-2 flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        {counts.map(({ emoji, count, userHasReacted }) => {
          const isPending = pendingEmoji === emoji;
          return (
            <button
              key={emoji}
              onClick={() => handleReaction(emoji)}
              disabled={pendingEmoji !== null}
              aria-label={`React with ${emoji}${count > 0 ? `, ${count} reaction${count !== 1 ? 's' : ''}` : ''}`}
              aria-pressed={userHasReacted}
              className={[
                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm transition-all duration-150 select-none',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1',
                pendingEmoji !== null
                  ? 'cursor-not-allowed opacity-60'
                  : 'cursor-pointer hover:scale-105 active:scale-95',
                userHasReacted
                  ? 'border-blue-400 bg-blue-50 text-blue-700 font-semibold'
                  : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50',
                isPending ? 'animate-pulse' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="leading-none">{emoji}</span>
              {count > 0 && (
                <span
                  className={[
                    'text-xs font-medium tabular-nums leading-none',
                    userHasReacted ? 'text-blue-600' : 'text-gray-500',
                  ].join(' ')}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <p
          role="alert"
          className="text-xs text-red-500 mt-0.5 leading-snug"
        >
          {errorMsg}
        </p>
      )}
    </div>
  );
}