"use client";

import { useCallback, useEffect, useState } from "react";
import NextImage from "next/image";

type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  featured_image_url: string | null;
  featured_image_path: string | null;
  featured_image_alt: string | null;
  status: "draft" | "published";
  meta_title: string | null;
  meta_description: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

type BlogForm = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featured_image_url: string;
  featured_image_path: string;
  featured_image_alt: string;
  meta_title: string;
  meta_description: string;
};

const emptyForm: BlogForm = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  featured_image_url: "",
  featured_image_path: "",
  featured_image_alt: "",
  meta_title: "",
  meta_description: "",
};

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function createSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function BlogsAdmin() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [form, setForm] = useState<BlogForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/blogs", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load articles.");
      }

      setPosts(result.posts || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load articles."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  function updateField<K extends keyof BlogForm>(
    field: K,
    value: BlogForm[K]
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function startNewArticle() {
    setEditingId(null);
    setForm(emptyForm);
    setPreview(false);
    setMessage("");
    setError("");
  }

  function editArticle(post: BlogPost) {
    setEditingId(post.id);
    setForm({
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt || "",
      content: post.content || "",
      featured_image_url: post.featured_image_url || "",
      featured_image_path: post.featured_image_path || "",
      featured_image_alt: post.featured_image_alt || "",
      meta_title: post.meta_title || "",
      meta_description: post.meta_description || "",
    });
    setPreview(false);
    setMessage("");
    setError("");
  }

  async function uploadImage(file: File | undefined) {
    if (!file) return;

    setUploading(true);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/admin/blogs/upload", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Image upload failed.");
      }

      setForm((current) => ({
        ...current,
        featured_image_url: result.url,
        featured_image_path: result.path,
      }));

      setMessage("Featured image uploaded successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Image upload failed."
      );
    } finally {
      setUploading(false);
    }
  }

  async function saveArticle(status: "draft" | "published") {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...form,
        status,
      };

      const response = await fetch(
        editingId
          ? `/api/admin/blogs/${editingId}`
          : "/api/admin/blogs",
        {
          method: editingId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save article.");
      }

      setEditingId(result.post.id);
      setForm({
        title: result.post.title,
        slug: result.post.slug,
        excerpt: result.post.excerpt || "",
        content: result.post.content || "",
        featured_image_url: result.post.featured_image_url || "",
        featured_image_path: result.post.featured_image_path || "",
        featured_image_alt: result.post.featured_image_alt || "",
        meta_title: result.post.meta_title || "",
        meta_description: result.post.meta_description || "",
      });

      setMessage(
        status === "published"
          ? "Article published successfully."
          : "Article saved as draft. It is not publicly visible."
      );

      await loadPosts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save article."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteArticle(post: BlogPost) {
    const confirmed = window.confirm(
      `Delete "${post.title}" permanently? This cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/admin/blogs/${post.id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to delete article.");
      }

      if (editingId === post.id) {
        startNewArticle();
      }

      setMessage("Article deleted successfully.");
      await loadPosts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete article."
      );
    }
  }

  const filteredPosts = posts.filter((post) => {
    if (filter === "all") return true;
    return post.status === filter;
  });

  const publishedCount = posts.filter(
    (post) => post.status === "published"
  ).length;

  const draftCount = posts.filter(
    (post) => post.status === "draft"
  ).length;

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-white/10 dark:bg-[#111827] dark:text-white";

  const labelClass =
    "mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white">
            Blog Management
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create, edit and publish articles on the AdCampin website.
          </p>
        </div>

        <button
          type="button"
          onClick={startNewArticle}
          className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          + New Article
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Total Articles
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-950 dark:text-white">
            {posts.length}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Published
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">
            {publishedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Drafts
          </p>
          <p className="mt-2 text-3xl font-bold text-amber-600">
            {draftCount}
          </p>
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              Articles
            </h2>

            <select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as typeof filter)
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#111827] dark:text-white"
            >
              <option value="all">All articles</option>
              <option value="published">Published</option>
              <option value="draft">Drafts</option>
            </select>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Loading articles...
            </p>
          ) : filteredPosts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 px-4 py-12 text-center dark:border-white/15">
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                No articles found
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Create your first blog article to get started.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPosts.map((post) => (
                <div
                  key={post.id}
                  className={`rounded-xl border p-4 transition ${
                    editingId === post.id
                      ? "border-blue-500 bg-blue-50/50 dark:bg-blue-500/5"
                      : "border-slate-200 dark:border-white/10"
                  }`}
                >
                  <div className="flex gap-3">
                    {post.featured_image_url ? (
                      <div className="relative h-16 w-20 shrink-0">
                        <NextImage
                          src={post.featured_image_url}
                          alt=""
                          fill
                          unoptimized
                          sizes="80px"
                          className="rounded-lg object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-400 dark:bg-white/5">
                        BLOG
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                            post.status === "published"
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"
                          }`}
                        >
                          {post.status}
                        </span>
                        <span className="text-xs text-slate-400">
                          Updated {formatDate(post.updated_at)}
                        </span>
                      </div>

                      <h3 className="mt-2 truncate text-sm font-bold text-slate-900 dark:text-white">
                        {post.title}
                      </h3>

                      <p className="mt-1 truncate text-xs text-slate-500">
                        /blogs/{post.slug}/
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => editArticle(post)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                    >
                      Edit
                    </button>

                    {post.status === "published" && (
                      <a
                        href={`/blogs/${post.slug}/`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                      >
                        View article ↗
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteArticle(post)}
                      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-500/20 dark:hover:bg-red-500/10"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                {editingId ? "Edit Article" : "Create Article"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {editingId
                  ? "Update your article details."
                  : "Add content and save it as a draft or publish it."}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPreview((current) => !current)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
            >
              {preview ? "Edit Article" : "Preview"}
            </button>
          </div>

          {preview ? (
            <article className="space-y-5">
              {form.featured_image_url && (
                <div className="relative aspect-video w-full">
                  <NextImage
                    src={form.featured_image_url}
                    alt={form.featured_image_alt || form.title}
                    fill
                    unoptimized
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="rounded-xl object-cover"
                  />
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                  AdCampin Blog Preview
                </p>
                <h1 className="mt-3 text-2xl font-bold text-slate-950 dark:text-white">
                  {form.title || "Article title"}
                </h1>
                {form.excerpt && (
                  <p className="mt-3 text-sm leading-7 text-slate-500">
                    {form.excerpt}
                  </p>
                )}
              </div>

              <div className="space-y-4 text-sm leading-7 text-slate-700 dark:text-slate-300">
                {form.content
                  .split(/\n{2,}/)
                  .filter((paragraph) => paragraph.trim())
                  .map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-wrap">
                      {paragraph}
                    </p>
                  ))}
              </div>
            </article>
          ) : (
            <div className="space-y-5">
              <div>
                <label className={labelClass}>Article Title *</label>
                <input
                  className={inputClass}
                  value={form.title}
                  maxLength={200}
                  onChange={(event) => {
                    const title = event.target.value;
                    setForm((current) => ({
                      ...current,
                      title,
                      slug: editingId
                        ? current.slug
                        : createSlug(title),
                    }));
                  }}
                  placeholder="Enter article title"
                />
                <p className="mt-1 text-right text-xs text-slate-400">
                  {form.title.length}/200
                </p>
              </div>

              <div>
                <label className={labelClass}>URL Slug</label>
                <input
                  className={inputClass}
                  value={form.slug}
                  onChange={(event) =>
                    updateField("slug", createSlug(event.target.value))
                  }
                  placeholder="article-url-slug"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Public URL: /blogs/{form.slug || "article-slug"}/
                </p>
              </div>

              <div>
                <label className={labelClass}>Short Excerpt</label>
                <textarea
                  className={inputClass}
                  rows={3}
                  maxLength={500}
                  value={form.excerpt}
                  onChange={(event) =>
                    updateField("excerpt", event.target.value)
                  }
                  placeholder="A short introduction displayed on the blog listing page."
                />
                <p className="mt-1 text-right text-xs text-slate-400">
                  {form.excerpt.length}/500
                </p>
              </div>

              <div>
                <label className={labelClass}>Article Content *</label>
                <textarea
                  className={inputClass}
                  rows={12}
                  value={form.content}
                  onChange={(event) =>
                    updateField("content", event.target.value)
                  }
                  placeholder={"Write your article here.\n\nUse a blank line to start a new paragraph."}
                />
                <p className="mt-1 text-xs text-slate-400">
                  Paragraphs are separated by blank lines on the public article page.
                </p>
              </div>

              <div>
                <label className={labelClass}>Featured Image</label>

                {form.featured_image_url && (
                  <div className="mb-3">
                    <div className="relative aspect-video w-full">
                      <NextImage
                        src={form.featured_image_url}
                        alt="Featured image preview"
                        fill
                        unoptimized
                        sizes="(max-width: 768px) 100vw, 50vw"
                        className="rounded-xl object-cover"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateField("featured_image_url", "");
                        updateField("featured_image_path", "");
                      }}
                      className="mt-2 text-xs font-semibold text-red-600"
                    >
                      Remove featured image
                    </button>
                  </div>
                )}

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  onChange={(event) =>
                    uploadImage(event.target.files?.[0])
                  }
                  className="block w-full text-sm text-slate-500 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-500/10 dark:file:text-blue-400"
                />

                <p className="mt-2 text-xs text-slate-400">
                  JPG, PNG or WebP. Maximum file size: 5 MB.
                  {uploading ? " Uploading..." : ""}
                </p>

                <div className="mt-4">
                  <label className={labelClass}>
                    Featured Image Alt Text
                  </label>
                  <input
                    className={inputClass}
                    value={form.featured_image_alt}
                    maxLength={250}
                    onChange={(event) =>
                      updateField("featured_image_alt", event.target.value)
                    }
                    placeholder="Describe the featured image for screen readers and search engines"
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    Describe what the image shows. Keep it natural and relevant.
                    {` ${form.featured_image_alt.length}/250`}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-5 dark:border-white/10">
                <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
                  Search Engine Optimization
                </h3>

                <div className="space-y-4">
                  <div>
                    <label className={labelClass}>SEO Title</label>
                    <input
                      className={inputClass}
                      value={form.meta_title}
                      maxLength={200}
                      onChange={(event) =>
                        updateField("meta_title", event.target.value)
                      }
                      placeholder="SEO title (defaults to article title)"
                    />
                    <p className="mt-1 text-right text-xs text-slate-400">
                      {form.meta_title.length}/200
                    </p>
                  </div>

                  <div>
                    <label className={labelClass}>SEO Description</label>
                    <textarea
                      className={inputClass}
                      rows={3}
                      maxLength={320}
                      value={form.meta_description}
                      onChange={(event) =>
                        updateField("meta_description", event.target.value)
                      }
                      placeholder="SEO description (defaults to excerpt)"
                    />
                    <p className="mt-1 text-right text-xs text-slate-400">
                      {form.meta_description.length}/320
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!preview && (
            <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-5 dark:border-white/10">
              <button
                type="button"
                disabled={saving || uploading}
                onClick={() => saveArticle("draft")}
                className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/5"
              >
                {saving ? "Saving..." : "Save Draft"}
              </button>

              <button
                type="button"
                disabled={saving || uploading}
                onClick={() => saveArticle("published")}
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Publish Article"}
              </button>
            </div>
          )}

          {editingId && !preview && (
            <p className="mt-4 text-xs text-slate-400">
              Saving a published article as a draft will unpublish it from the website.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}