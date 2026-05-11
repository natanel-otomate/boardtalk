import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import type { Comment } from "@/types";

const PAGE_SIZE = 20;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const boardId = searchParams.get("board_id");
    const pageParam = searchParams.get("page");
    const page = pageParam ? parseInt(pageParam, 10) : 1;

    if (!boardId) {
      return NextResponse.json(
        { error: "board_id is required" },
        { status: 400 }
      );
    }

    if (isNaN(page) || page < 1) {
      return NextResponse.json(
        { error: "page must be a positive integer" },
        { status: 400 }
      );
    }

    const supabase = createServerClient();
    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, error, count } = await supabase
      .from("comments")
      .select(
        `
        id,
        board_id,
        user_id,
        author_name,
        body,
        created_at,
        reply_count,
        reactions (
          id,
          user_id,
          comment_id,
          emoji,
          created_at
        )
      `,
        { count: "exact" }
      )
      .eq("board_id", boardId)
      .is("parent_id", null)
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) {
      console.error("[GET /api/comments] Supabase error:", error);
      return NextResponse.json(
        { error: "Failed to fetch comments" },
        { status: 500 }
      );
    }

    const totalCount = count ?? 0;
    const totalPages = Math.ceil(totalCount / PAGE_SIZE);
    const hasMore = page < totalPages;

    return NextResponse.json({
      comments: (data as Comment[]) ?? [],
      pagination: {
        page,
        page_size: PAGE_SIZE,
        total_count: totalCount,
        total_pages: totalPages,
        has_more: hasMore,
      },
    });
  } catch (err) {
    console.error("[GET /api/comments] Unexpected error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const { board_id, user_id, author_name, body: commentBody } =
      body as {
        board_id?: string;
        user_id?: string;
        author_name?: string;
        body?: string;
      };

    if (!board_id || typeof board_id !== "string" || board_id.trim() === "") {
      return NextResponse.json(
        { error: "board_id is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    if (!user_id || typeof user_id !== "string" || user_id.trim() === "") {
      return NextResponse.json(
        { error: "user_id is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    if (
      !author_name ||
      typeof author_name !== "string" ||
      author_name.trim() === ""
    ) {
      return NextResponse.json(
        { error: "author_name is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    if (
      !commentBody ||
      typeof commentBody !== "string" ||
      commentBody.trim() === ""
    ) {
      return NextResponse.json(
        { error: "body is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    if (commentBody.trim().length > 2000) {
      return NextResponse.json(
        { error: "body must not exceed 2000 characters" },
        { status: 400 }
      );
    }

    const supabase = createServerClient();

    const { data, error } = await supabase
      .from("comments")
      .insert({
        board_id: board_id.trim(),
        user_id: user_id.trim(),
        author_name: author_name.trim(),
        body: commentBody.trim(),
        parent_id: null,
        reply_count: 0,
      })
      .select(
        `
        id,
        board_id,
        user_id,
        author_name,
        body,
        created_at,
        reply_count,
        reactions (
          id,
          user_id,
          comment_id,
          emoji,
          created_at
        )
      `
      )
      .single();

    if (error) {
      console.error("[POST /api/comments] Supabase error:", error);
      return NextResponse.json(
        { error: "Failed to create comment" },
        { status: 500 }
      );
    }

    return NextResponse.json({ comment: data as Comment }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/comments] Unexpected error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}