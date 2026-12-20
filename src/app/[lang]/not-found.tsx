import Link from "next/link";

export default function NotFound() {
  return (
    <main className="container container--bare" style={{ gap: 16 }}>
      <h1 className="display-xl">404</h1>
      <p className="muted" style={{ margin: 0 }}>
        Η σελίδα δεν βρέθηκε · Page not found
      </p>
      <Link href="/el" className="cta label-m">
        ← footballmania
      </Link>
    </main>
  );
}
