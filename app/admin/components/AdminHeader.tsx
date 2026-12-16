import Link from "next/link";

type AdminHeaderProps = {
  email: string;
};

export default function AdminHeader({
  email,
}: AdminHeaderProps) {
  return (
    <header className="flex h-[90px] shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-white/10 dark:bg-[#0b0f17] sm:px-6 lg:px-8">
      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Internal Control Center
        </p>

        <h1 className="mt-1 text-xl font-semibold text-slate-950 dark:text-white">
          Business Intelligence
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <p className="text-xs text-slate-400">
            Administrator
          </p>

          <p className="max-w-[220px] truncate text-sm font-medium text-slate-700 dark:text-slate-200">
            {email}
          </p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
          A
        </div>

        <Link
          href="/admin/login"
          className="hidden rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5 sm:block"
        >
          Admin Login
        </Link>
      </div>
    </header>
  );
}