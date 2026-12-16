import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Navbar from "../components/navbar";
import { getPublishedBlogPosts } from "@/lib/blog";

export const metadata: Metadata = {
  title: "Blog | Marketing Insights & Advertising Guides",
  description:
    "Explore advertising insights, campaign optimization strategies, marketing guides and practical tips from AdCampin.",
  alternates: {
    canonical: "https://www.adcampin.com/blogs/",
  },
  openGraph: {
    title: "AdCampin Blog",
    description:
      "Advertising insights, marketing guides and practical strategies for growing businesses.",
    url: "https://www.adcampin.com/blogs/",
    siteName: "AdCampin",
    type: "website",
  },
};

export const revalidate = 3600;

export default async function BlogsPage() {
  const { posts, error } = await getPublishedBlogPosts();

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-white text-slate-900 transition-colors dark:bg-[#0b0f19] dark:text-white">
        <section className="relative overflow-hidden border-b border-slate-200 bg-slate-50 py-20 dark:border-white/10 dark:bg-[#0b0f19] sm:py-28">
          <div className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />

          <div className="relative mx-auto max-w-7xl px-6 text-center">
            <span className="mb-5 inline-flex rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-2 text-sm font-semibold tracking-wide text-blue-600 dark:text-blue-400">
              AD CAMPIN INSIGHTS
            </span>

            <h1 className="mx-auto max-w-4xl text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Insights to Help You{" "}
              <span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">
                Grow Smarter
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-slate-600 dark:text-slate-400 sm:text-lg">
              Explore practical advertising strategies, marketing insights
              and guides to help your business make better decisions.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-16 sm:py-20">
          {error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-500/20 dark:bg-red-500/5">
              <h2 className="text-xl font-bold">
                Unable to load articles
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Please try again later.
              </p>
            </div>
          ) : posts && posts.length > 0 ? (
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post) => (
                <article
                  key={post.id}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-white/10 dark:bg-white/[0.04]"
                >
                  <Link
                    href={`/blogs/${post.slug}/`}
                    className="block"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-blue-600/10 to-cyan-500/10">
                      {post.featured_image_url ? (
                        <Image
                          src={post.featured_image_url}
                          alt={post.title}
                          fill
                          unoptimized
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <span className="text-2xl font-extrabold tracking-tight text-blue-600 dark:text-blue-400">
                            AdCampin
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-6">
                      {post.published_at && (
                        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                          {new Date(
                            post.published_at
                          ).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </p>
                      )}

                      <h2 className="text-xl font-bold leading-snug transition-colors group-hover:text-blue-600 dark:group-hover:text-blue-400">
                        {post.title}
                      </h2>

                      {post.excerpt && (
                        <p className="mt-3 line-clamp-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
                          {post.excerpt}
                        </p>
                      )}

                      <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400">
                        Read article
                        <span aria-hidden="true">→</span>
                      </span>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 px-6 py-20 text-center dark:border-white/15">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/10 text-2xl text-blue-600 dark:text-blue-400">
                ✦
              </div>

              <h2 className="mt-6 text-2xl font-bold">
                Articles Coming Soon
              </h2>

              <p className="mx-auto mt-3 max-w-md leading-7 text-slate-600 dark:text-slate-400">
                We&apos;re preparing useful insights, advertising strategies
                and practical guides. Check back soon.
              </p>
            </div>
          )}
        </section>
      </main>
    </>
  );
}