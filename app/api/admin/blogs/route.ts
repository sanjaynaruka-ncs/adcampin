
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import {
  getUniqueBlogSlug,
  revalidateBlogContent,
} from "@/lib/blog-admin";

export const dynamic = "force-dynamic";

function getErrorMessage(
  error: unknown,
  fallback: string,
): string {
  return error instanceof Error ? error.message : fallback;
}

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data, error } = await supabase
      .from("blog_posts")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      posts: data ?? [],
    });
  } catch (error: unknown) {
    const message = getErrorMessage(
      error,
      "Unable to load blog articles.",
    );

    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 403 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const { supabase } = await requireAdmin();
    const body = await req.json();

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

    const slug = await getUniqueBlogSlug(requestedSlug);

    const now = new Date().toISOString();

    const { data, error } = await supabase
      .from("blog_posts")
      .insert({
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
        published_at: status === "published" ? now : null,
        updated_at: now,
      })
      .select("*")
      .single();

    if (error) {
      throw error;
    }

    revalidateBlogContent([slug]);

    return NextResponse.json({
      success: true,
      post: data,
    });
  } catch (error: unknown) {
    console.error("Admin Blog Create Error:", error);

    const message = getErrorMessage(
      error,
      "Unable to create article.",
    );

    return NextResponse.json(
      { error: message },
      { status: message === "Unauthorized" ? 401 : 500 },
    );
  }
}
