import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { Reaction } from "@/types";

interface RouteParams {
  params: {
    commentId: string;
  };
}

export async function PUT(
  request: NextRequest,
  { params }: RouteParams
): Promise<NextResponse> {
  try {
    const { commentId } = params;

    if (!commentId || isNaN(Number(commentId))) {
      return NextResponse.json(
        { error: "Invalid commentId parameter" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { user_id, emoji } = body as { user_id?: string; emoji?: string };

    if (!user_id || typeof user_id !== "string" || user_id.trim() === "") {
      return NextResponse.json(
        { error: "user_id is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    if (!emoji || typeof emoji !== "string" || emoji.trim() === "") {
      return NextResponse.json(
        { error: "emoji is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    const ALLOWED_EMOJIS = ["👍", "❤️", "😂", "😮", "🎉"];
    if (!ALLOWED_EMOJIS.includes(emoji)) {
      return NextResponse.json(
        {
          error: `emoji must be one of the allowed values: ${ALLOWED_EMOJIS.join(", ")}`,
        },
        { status: 400 }
      );
    }

    const supabase = createServerClient();

    // Verify the comment exists
    const { data: comment, error: commentError } = await supabase
      .from("comments")
      .select("id")
      .eq("id", Number(commentId))
      .single();

    if (commentError || !comment) {
      return NextResponse.json(
        { error: "Comment not found" },
        { status: 404 }
      );
    }

    // Check if this reaction already exists for the user+comment+emoji combo
    const { data: existingReaction, error: fetchError } = await supabase
      .from("reactions")
      .select("*")
      .eq("comment_id", Number(commentId))
      .eq("user_id", user_id.trim())
      .eq("emoji", emoji)
      .maybeSingle();

    if (fetchError) {
      console.error("Error fetching existing reaction:", fetchError);
      return NextResponse.json(
        { error: "Failed to check existing reaction" },
        { status: 500 }
      );
    }

    // Toggle behaviour: if reaction exists, remove it; if not, create it
    if (existingReaction) {
      const { error: deleteError } = await supabase
        .from("reactions")
        .delete()
        .eq("id", existingReaction.id);

      if (deleteError) {
        console.error("Error deleting reaction:", deleteError);
        return NextResponse.json(
          { error: "Failed to remove reaction" },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { action: "removed", reaction: existingReaction as Reaction },
        { status: 200 }
      );
    }

    // Upsert: insert new reaction
    const { data: newReaction, error: insertError } = await supabase
      .from("reactions")
      .insert({
        comment_id: Number(commentId),
        user_id: user_id.trim(),
        emoji,
      })
      .select("*")
      .single();

    if (insertError || !newReaction) {
      console.error("Error inserting reaction:", insertError);
      return NextResponse.json(
        { error: "Failed to add reaction" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { action: "added", reaction: newReaction as Reaction },
      { status: 201 }
    );
  } catch (error) {
    console.error("Unexpected error in PUT /api/comments/[commentId]/reactions:", error);

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}