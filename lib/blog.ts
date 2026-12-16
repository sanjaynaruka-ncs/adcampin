
import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";

export type BlogListPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  featured_image_url: string | null;
  published_at: string | null;
};

export type BlogPost = BlogListPost & {
  content: string;
  featured_image_alt: string | null;
  meta_title: string | null;
  meta_description: string | null;
};

function getPublicSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase public environment variables are missing.");
  }

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

const getCachedPublishedBlogPosts = unstable_cache(
  async (): Promise<BlogListPost[]> => {
    const supabase = getPublicSupabaseClient();

    const { data, error } = await supabase
      .from("blog_posts")
      .select(
        "id, title, slug, excerpt, featured_image_url, published_at"
      )
      .eq("status", "published")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as BlogListPost[];
  },
  ["adcampin-published-blog-posts-v1"],
  {
    revalidate: 3600,
    tags: ["blog-posts"],
  }
);

const getCachedPublishedBlogPost = unstable_cache(
  async (slug: string): Promise<BlogPost | null> => {
    const supabase = getPublicSupabaseClient();

    const { data, error } = await supabase
      .from("blog_posts")
      .select(
        "id, title, slug, excerpt, content, featured_image_url, featured_image_alt, published_at, meta_title, meta_description"
      )
      .eq("slug", slug)
      .eq("status", "published")
      .not("published_at", "is", null)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    return data as BlogPost | null;
  },
  ["adcampin-published-blog-post-by-slug-v1"],
  {
    revalidate: 3600,
    tags: ["blog-posts"],
  }
);

export async function getPublishedBlogPosts() {
  try {
    const posts = await getCachedPublishedBlogPosts();
    const now = Date.now();

    return {
      posts: posts.filter(
        (post) =>
          post.published_at &&
          new Date(post.published_at).getTime() <= now
      ),
      error: null as string | null,
    };
  } catch (error) {
    console.error("Published blog posts query failed:", error);

    return {
      posts: [] as BlogListPost[],
      error:
        error instanceof Error
          ? error.message
          : "Unable to load published articles.",
    };
  }
}

export async function getPublishedBlogPost(
  slug: string
): Promise<BlogPost | null> {
  try {
    const post = await getCachedPublishedBlogPost(slug);

    if (
      !post?.published_at ||
      new Date(post.published_at).getTime() > Date.now()
    ) {
      return null;
    }

    return post;
  } catch (error) {
    console.error("Published blog article query failed:", error);
    return null;
  }
}
