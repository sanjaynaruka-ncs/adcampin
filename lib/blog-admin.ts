import { revalidatePath, revalidateTag } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-admin";

export function createBlogSlug(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180)
    .replace(/-+$/g, "");
}

export async function getUniqueBlogSlug(
  requestedSlug: string,
  excludeId?: string
) {
  const baseSlug = createBlogSlug(requestedSlug);

  if (!baseSlug) {
    throw new Error("A valid article slug is required.");
  }

  let candidate = baseSlug;
  let counter = 2;

  while (true) {
    let query = supabaseAdmin
      .from("blog_posts")
      .select("id")
      .eq("slug", candidate)
      .limit(1);

    if (excludeId) {
      query = query.neq("id", excludeId);
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    if (!data || data.length === 0) {
      return candidate;
    }

    candidate = `${baseSlug}-${counter}`;
    counter += 1;

    if (counter > 1000) {
      throw new Error("Unable to generate a unique article slug.");
    }
  }
}

export function revalidateBlogContent(slugs: string[] = []) {
  revalidateTag("blog-posts", { expire: 0 });
  revalidatePath("/blogs");
  revalidatePath("/blogs/[slug]", "page");
  revalidatePath("/sitemap.xml");

  for (const slug of new Set(slugs.filter(Boolean))) {
    revalidatePath(`/blogs/${slug}`);
  }
}