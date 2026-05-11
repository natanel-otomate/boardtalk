'use client';

import { useEffect, useState, useCallback } from 'react';
import { MondayContext } from '@/types';
import CommentFeed from '@/components/CommentFeed';

declare global {
  interface Window {
    monday: {
      listen: (event: string, callback: (res: { data: unknown }) => void) => void;
      get: (type: string) => Promise<{ data: unknown }>;
      execute: (action: string, params?: Record<string, unknown>) => void;
    };
  }
}

export default function BoardPage() {
  const [mondayContext, setMondayContext] = useState<MondayContext | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sdkReady, setSdkReady] = useState(false);

  const initializeMonday = useCallback(async () => {
    try {
      if (typeof window === 'undefined') return;

      const monday = window.monday;

      if (!monday) {
        setError('Monday.com SDK not available. Please open this app inside Monday.com.');
        setIsLoading(false);
        return;
      }

      monday.listen('context', (res: { data: unknown }) => {
        try {
          const contextData = res.data as {
            boardId?: number | string;
            user?: { id?: number | string; name?: string };
            account?: { id?: number | string };
            theme?: string;
          };

          if (!contextData?.boardId) {
            setError('No board context received. Please ensure this app is added to a board view.');
            setIsLoading(false);
            return;
          }

          const ctx: MondayContext = {
            boardId: String(contextData.boardId),
            userId: contextData.user?.id ? String(contextData.user.id) : 'anonymous',
            userName: contextData.user?.name ?? 'Unknown User',
            accountId: contextData.account?.id ? String(contextData.account.id) : undefined,
            theme: (contextData.theme as 'light' | 'dark') ?? 'light',
          };

          setMondayContext(ctx);
          setIsLoading(false);
          setError(null);
        } catch (err) {
          console.error('Error parsing Monday context:', err);
          setError('Failed to parse board context.');
          setIsLoading(false);
        }
      });

      setSdkReady(true);

      const timeout = setTimeout(() => {
        setMondayContext((prev) => {
          if (!prev) {
            setError('Timed out waiting for Monday.com board context. Please refresh the page.');
            setIsLoading(false);
          }
          return prev;
        });
      }, 8000);

      return () => clearTimeout(timeout);
    } catch (err) {
      console.error('Failed to initialize Monday SDK:', err);
      setError('Failed to initialize Monday.com SDK. Please refresh the page.');
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    const loadSdk = async () => {
      if (typeof window === 'undefined') return;

      if (window.monday) {
        cleanup = (await initializeMonday()) ?? undefined;
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://cdn.monday.com/apps-framework-client/monday-sdk-js/latest/monday-sdk-js.js';
      script.async = true;
      script.onload = async () => {
        cleanup = (await initializeMonday()) ?? undefined;
      };
      script.onerror = () => {
        setError('Failed to load Monday.com SDK script. Check your network connection.');
        setIsLoading(false);
      };
      document.head.appendChild(script);
    };

    loadSdk();

    return () => {
      if (cleanup) cleanup();
    };
  }, [initializeMonday]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-600 text-sm font-medium">
            {sdkReady ? 'Connecting to your Monday.com board…' : 'Loading BoardTalk…'}
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="flex flex-col items-center gap-4 max-w-md px-6 text-center">
          <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
            <svg
              className="w-6 h-6 text-red-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
              />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-gray-900">Something went wrong</h2>
          <p className="text-gray-500 text-sm leading-relaxed">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setIsLoading(true);
              setMondayContext(null);
              setSdkReady(false);
              initializeMonday();
            }}
            className="mt-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!mondayContext) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="flex flex-col items-center gap-3 px-6 text-center">
          <div className="w-10 h-10 border-4 border-gray-300 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-gray-500 text-sm">Waiting for board context…</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto px-4 py-6">
        <header className="mb-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
              <svg
                className="w-4 h-4 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-3 3v-3z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900 leading-tight">BoardTalk</h1>
              <p className="text-xs text-gray-400 leading-tight">
                Board #{mondayContext.boardId} · Signed in as{' '}
                <span className="font-medium text-gray-500">{mondayContext.userName}</span>
              </p>
            </div>
          </div>
        </header>

        <CommentFeed
          boardId={mondayContext.boardId}
          userId={mondayContext.userId}
          userName={mondayContext.userName}
        />
      </div>
    </main>
  );
}