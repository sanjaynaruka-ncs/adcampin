import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Navbar from "../../components/navbar";
import BlogRelatedArticles from "./BlogRelatedArticles";
import {
  getPublishedBlogPost,
  getPublishedBlogPosts,
} from "@/lib/blog";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export const revalidate = 3600;

export async function generateStaticParams() {
  const { posts } = await getPublishedBlogPosts();

  return posts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedBlogPost(slug);

  if (!post) {
    return {
      title: "Article Not Found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const title = post.meta_title || post.title;
  const description =
    post.meta_description ||
    post.excerpt ||
    "Read the latest insights from AdCampin.";

  const url = `https://www.adcampin.com/blogs/${post.slug}/`;

  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      siteName: "AdCampin",
      publishedTime: post.published_at || undefined,
      images: post.featured_image_url
        ? [{ url: post.featured_image_url, alt: post.title }]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: post.featured_image_url
        ? [post.featured_image_url]
        : undefined,
    },
  };
}

export default async function BlogArticlePage({
  params,
}: PageProps) {
  const { slug } = await params;
  const post = await getPublishedBlogPost(slug);

  if (!post) {
    notFound();
  }

  const articleContent = post.content?.trim() || "";

  const { posts: publishedPosts } = await getPublishedBlogPosts();

  const relatedPosts = publishedPosts.filter(
    (publishedPost) => publishedPost.id !== post.id
  );

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-white text-slate-900 dark:bg-[#0b0f19] dark:text-white">
        <article className="mx-auto max-w-4xl px-6 pb-20 pt-12 sm:pt-16">
          <Link
            href="/blogs/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 transition hover:text-cyan-600 dark:text-blue-400"
          >
            <span aria-hidden="true">←</span>
            Back to all articles
          </Link>

          <header className="mt-10">
            {post.published_at && (
              <p className="text-sm font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                {new Date(post.published_at).toLocaleDateString(
                  "en-IN",
                  {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }
                )}
              </p>
            )}

            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              {post.title}
            </h1>

            {post.excerpt && (
              <p className="mt-6 text-lg leading-8 text-slate-600 dark:text-slate-400">
                {post.excerpt}
              </p>
            )}
          </header>

          {post.featured_image_url && (
            <div className="relative mt-10 aspect-[16/9] overflow-hidden rounded-2xl bg-slate-100 dark:bg-white/5">
              <Image
                src={post.featured_image_url}
                alt={post.featured_image_alt || post.title}
                fill
                priority
                unoptimized
                sizes="(max-width: 896px) 100vw, 896px"
                className="object-cover"
              />
            </div>
          )}


          <div className="mt-12 sm:mt-14">
            {articleContent ? (
              <div
                className="
                  mx-auto max-w-[760px] break-words
                  text-[17px] leading-[1.85] text-slate-700
                  dark:text-slate-300
                  [&>*:first-child]:mt-0
                  [&_a]:font-semibold [&_a]:text-blue-600
                  [&_a]:underline [&_a]:underline-offset-4
                  dark:[&_a]:text-blue-400
                  [&_strong]:font-bold [&_strong]:text-slate-900
                  dark:[&_strong]:text-white
                "
              >
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h1: ({ children }) => (
                      <h2 className="mb-5 mt-12 text-3xl font-extrabold leading-tight tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                        {children}
                      </h2>
                    ),
                    h2: ({ children }) => (
                      <h2 className="mb-5 mt-12 border-b border-slate-200 pb-3 text-2xl font-bold leading-tight tracking-tight text-slate-950 dark:border-white/10 dark:text-white sm:text-3xl">
                        {children}
                      </h2>
                    ),
                    h3: ({ children }) => (
                      <h3 className="mb-3 mt-8 text-xl font-bold leading-snug text-slate-900 dark:text-white sm:text-2xl">
                        {children}
                      </h3>
                    ),
                    p: ({ children }) => (
                      <p className="mb-6 leading-[1.9]">
                        {children}
                      </p>
                    ),
                    ul: ({ children }) => (
                      <ul className="mb-7 mt-3 list-disc space-y-3 pl-7 marker:text-blue-600 dark:marker:text-blue-400">
                        {children}
                      </ul>
                    ),
                    ol: ({ children }) => (
                      <ol className="mb-7 mt-3 list-decimal space-y-3 pl-7 marker:font-bold marker:text-blue-600 dark:marker:text-blue-400">
                        {children}
                      </ol>
                    ),
                    li: ({ children }) => (
                      <li className="pl-1 leading-[1.85]">
                        {children}
                      </li>
                    ),
                    blockquote: ({ children }) => (
                      <blockquote className="my-8 border-l-4 border-blue-500 bg-blue-50 px-6 py-5 italic text-slate-700 dark:bg-blue-500/10 dark:text-slate-300">
                        {children}
                      </blockquote>
                    ),
                    table: ({ children }) => (
                      <div className="my-9 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                        <table className="w-full border-collapse text-left text-sm">
                          {children}
                        </table>
                      </div>
                    ),
                    thead: ({ children }) => (
                      <thead className="bg-slate-100 dark:bg-white/10">
                        {children}
                      </thead>
                    ),
                    th: ({ children }) => (
                      <th className="border-b border-slate-200 px-4 py-3 font-bold text-slate-900 dark:border-white/10 dark:text-white">
                        {children}
                      </th>
                    ),
                    td: ({ children }) => (
                      <td className="border-b border-slate-200 px-4 py-3 dark:border-white/10">
                        {children}
                      </td>
                    ),
                    hr: () => (
                      <hr className="my-12 border-slate-200 dark:border-white/10" />
                    ),
                  }}
                >
                  {articleContent}
                </ReactMarkdown>
              </div>
            ) : (
              <p className="text-slate-500 dark:text-slate-400">
                This article is being prepared.
              </p>
            )}
          </div>

          <BlogRelatedArticles posts={relatedPosts} />
        </article>
      </main>
    </>
  );
}