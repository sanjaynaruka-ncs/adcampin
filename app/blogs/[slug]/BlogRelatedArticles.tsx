
"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BlogListPost } from "@/lib/blog";

type BlogRelatedArticlesProps = {
  posts: BlogListPost[];
};

export default function BlogRelatedArticles({
  posts,
}: BlogRelatedArticlesProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const container = scrollRef.current;

    if (!container) return;

    const hasMore = container.scrollWidth > container.clientWidth + 4;

    setHasOverflow(hasMore);
    setCanScrollLeft(container.scrollLeft > 4);
    setCanScrollRight(
      container.scrollLeft + container.clientWidth <
        container.scrollWidth - 4
    );
  }, []);

  useEffect(() => {
    updateScrollState();

    const container = scrollRef.current;
    if (!container) return;

    const observer = new ResizeObserver(updateScrollState);
    observer.observe(container);

    return () => observer.disconnect();
  }, [updateScrollState, posts.length]);

  const scroll = (direction: "left" | "right") => {
    const container = scrollRef.current;
    if (!container) return;

    container.scrollBy({
      left:
        direction === "right"
          ? container.clientWidth * 0.8
          : -container.clientWidth * 0.8,
      behavior: "smooth",
    });
  };

  if (posts.length === 0) return null;

  return (
    <section className="mt-20 border-t border-slate-200 pt-12 dark:border-white/10">
      <div className="mb-7 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Keep Exploring
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
            Related Articles
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Discover more insights from AdCampin.
          </p>
        </div>

        {hasOverflow && (
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => scroll("left")}
              disabled={!canScrollLeft}
              aria-label="Previous articles"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-xl text-slate-700 transition hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-30 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
            >
              &#8592;
            </button>

            <button
              type="button"
              onClick={() => scroll("right")}
              disabled={!canScrollRight}
              aria-label="Next articles"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-xl text-slate-700 transition hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-30 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
            >
              &#8594;
            </button>
          </div>
        )}
      </div>

      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {posts.map((relatedPost) => (
          <Link
            key={relatedPost.id}
            href={`/blogs/${relatedPost.slug}/`}
            className="group w-[min(82vw,320px)] flex-shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200 bg-white transition duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-lg dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-blue-500/50"
          >
            <div className="relative aspect-[16/9] overflow-hidden bg-slate-100 dark:bg-white/5">
              {relatedPost.featured_image_url ? (
                <Image
                  src={relatedPost.featured_image_url}
                  alt={relatedPost.title}
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 82vw, 320px"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-gradient-to-br from-blue-600 to-indigo-800">
                  <span className="text-3xl font-bold text-white">
                    AdCampin
                  </span>
                </div>
              )}
            </div>

            <div className="p-5">
              <h3 className="line-clamp-2 text-lg font-bold leading-snug text-slate-900 transition group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                {relatedPost.title}
              </h3>

              {relatedPost.excerpt && (
                <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                  {relatedPost.excerpt}
                </p>
              )}

              <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-600 dark:text-blue-400">
                Read Article
                <span aria-hidden="true" className="transition group-hover:translate-x-1">
                  →
                </span>
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
