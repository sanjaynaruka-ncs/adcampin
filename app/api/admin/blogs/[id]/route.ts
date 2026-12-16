
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import {
  getUniqueBlogSlug,
  revalidateBlogContent,
} from "@/lib/blog-admin";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

function getErrorMessage(
  error: unknown,
  fallback: string,
): string {
  return error instanceof Error ? error.message : fallback;
}

export async function GET(_req: Request, context: RouteContext) {
  try {
    const { supabase } = await requireAdmin();
    const { id } = await context.params;

    const { data, error } = await supabase
      .from("blog_posts")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, post: data });
  } catch (error: unknown) {
    const message = getErrorMessage(
      error,
      "Unable to load article.",
    );

    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 404 },
    );
  }
}

export async function PUT(req: Request, context: RouteContext) {
  try {
    const { supabase } = await requireAdmin();
    const { id } = await context.params;
    const body = await req.json();

    const { data: existing, error: existingError } = await supabase
      .from("blog_posts")
      .select("*")
      .eq("id", id)
      .single();

    if (existingError || !existing) {
      return NextResponse.json(
        { error: "Article not found." },
        { status: 404 },
      );
    }

    const title = String(body.title || "").trim();
    const requestedSlug = String(body.slug || title).trim();
    const excerpt = String(body.excerpt || "").trim();
    const content = String(body.content || "");
    const metaTitle = String(body.meta_title || "").trim();
    const metaDescription = String(body.meta_description || "").trim();
    const featuredImageAlt = String(body.featured_image_alt || "").trim();
    const status = body.status === "published" ? "published" : "draft";

    if (title.length < 3 || title.length > 200) {
      return NextResponse.json(
        { error: "Title must contain between 3 and 200 characters." },
        { status: 400 },
      );
    }

    if (excerpt.length > 500) {
      return NextResponse.json(
        { error: "Excerpt cannot exceed 500 characters." },
        { status: 400 },
      );
    }

    if (metaTitle.length > 200 || metaDescription.length > 320) {
      return NextResponse.json(
        { error: "SEO title or description exceeds the allowed length." },
        { status: 400 },
      );
    }

    if (status === "published" && !content.trim()) {
      return NextResponse.json(
        { error: "Article content is required before publishing." },
        { status: 400 },
      );
    }

    const slug = await getUniqueBlogSlug(requestedSlug, id);
    const now = new Date().toISOString();

    const publishedAt =
      status === "published"
        ? existing.status === "published" && existing.published_at
          ? existing.published_at
          : now
        : null;

    const { data, error } = await supabase
      .from("blog_posts")
      .update({
        title,
        slug,
        excerpt: excerpt || null,
        content,
        meta_title: metaTitle || null,
        meta_description: metaDescription || null,
        featured_image_url: body.featured_image_url || null,
        featured_image_path: body.featured_image_path || null,
        featured_image_alt: featuredImageAlt || null,
        status,
        published_at: publishedAt,
        updated_at: now,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      throw error;
    }

    revalidateBlogContent([existing.slug, slug]);

    return NextResponse.json({
      success: true,
      post: data,
    });
  } catch (error: unknown) {
    console.error("Admin Blog Update Error:", error);

    const message = getErrorMessage(
      error,
      "Unable to update article.",
    );

    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
  try {
    const { supabase } = await requireAdmin();
    const { id } = await context.params;

    const { data: existing, error: existingError } = await supabase
      .from("blog_posts")
      .select("id, slug, featured_image_path")
      .eq("id", id)
      .single();

    if (existingError || !existing) {
      return NextResponse.json(
        { error: "Article not found." },
        { status: 404 },
      );
    }

    const { error } = await supabase
      .from("blog_posts")
      .delete()
      .eq("id", id);

    if (error) {
      throw error;
    }

    if (existing.featured_image_path) {
      const { error: storageError } = await supabase.storage
        .from("blog-images")
        .remove([existing.featured_image_path]);

      if (storageError) {
        console.error("Blog image cleanup failed:", storageError);
      }
    }

    revalidateBlogContent([existing.slug]);

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Admin Blog Delete Error:", error);

    const message = getErrorMessage(
      error,
      "Unable to delete article.",
    );

    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
