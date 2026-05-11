app/api/comments/[commentId]/replies/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase';
import { Reply } from '@/types';

interface RouteParams {
  params: {
    commentId: string;
  };
}

export async function GET(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse> {
  const { commentId } = params;

  if (!commentId || isNaN(Number(commentId))) {
    return NextResponse.json(
      { error: 'Invalid commentId parameter' },
      { status: 400 }
    );
  }

  const supabase = createServerClient();

  const { data: parentComment, error: parentError } = await supabase
    .from('comments')
    .select('id')
    .eq('id', Number(commentId))
    .single();

  if (parentError || !parentComment) {
    return NextResponse.json(
      { error: 'Parent comment not found' },
      { status: 404 }
    );
  }

  const { data: replies, error } = await supabase
    .from('replies')
    .select('*')
    .eq('comment_id', Number(commentId))
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching replies:', error);
    return NextResponse.json(
      { error: 'Failed to fetch replies', details: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { replies: replies as Reply[], count: replies?.length ?? 0 },
    { status: 200 }
  );
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse> {
  const { commentId } = params;

  if (!commentId || isNaN(Number(commentId))) {
    return NextResponse.json(
      { error: 'Invalid commentId parameter' },
      { status: 400 }
    );
  }

  let body: { author_id: string; author_name: string; body: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400 }
    );
  }

  const { author_id, author_name, body: replyBody } = body;

  if (!author_id || typeof author_id !== 'string' || author_id.trim() === '') {
    return NextResponse.json(
      { error: 'author_id is required and must be a non-empty string' },
      { status: 422 }
    );
  }

  if (!author_name || typeof author_name !== 'string' || author_name.trim() === '') {
    return NextResponse.json(
      { error: 'author_name is required and must be a non-empty string' },
      { status: 422 }
    );
  }

  if (!replyBody || typeof replyBody !== 'string' || replyBody.trim() === '') {
    return NextResponse.json(
      { error: 'body is required and must be a non-empty string' },
      { status: 422 }
    );
  }

  if (replyBody.trim().length > 2000) {
    return NextResponse.json(
      { error: 'Reply body must not exceed 2000 characters' },
      { status: 422 }
    );
  }

  const supabase = createServerClient();

  const { data: parentComment, error: parentError } = await supabase
    .from('comments')
    .select('id')
    .eq('id', Number(commentId))
    .single();

  if (parentError || !parentComment) {
    return NextResponse.json(
      { error: 'Parent comment not found' },
      { status: 404 }
    );
  }

  const insertPayload = {
    comment_id: Number(commentId),
    author_id: author_id.trim(),
    author_name: author_name.trim(),
    body: replyBody.trim(),
  };

  const { data: newReply, error: insertError } = await supabase
    .from('replies')
    .insert(insertPayload)
    .select()
    .single();

  if (insertError) {
    console.error('Error inserting reply:', insertError);
    return NextResponse.json(
      { error: 'Failed to create reply', details: insertError.message },
      { status: 500 }
    );
  }

  const { error: updateError } = await supabase.rpc('increment_reply_count', {
    comment_id_input: Number(commentId),
  });

  if (updateError) {
    console.error('Error incrementing reply count:', updateError);
  }

  return NextResponse.json(
    { reply: newReply as Reply },
    { status: 201 }
  );
}