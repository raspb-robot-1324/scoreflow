import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6 py-16">
      <BrandMark tone="dark" />
      <h1 className="mt-8 font-display text-3xl font-bold text-sky-950">
        Page not found
      </h1>
      <p className="mt-3 text-sky-900/70">
        That route doesn&apos;t exist. Head back to the projects list or home.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/"
          className="rounded-full bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
        >
          Home
        </Link>
        <Link
          href="/dashboard"
          className="rounded-full border border-sky-300 bg-white px-5 py-2.5 text-sm font-semibold text-sky-800 hover:bg-sky-50"
        >
          Projects
        </Link>
      </div>
    </main>
  );
}
