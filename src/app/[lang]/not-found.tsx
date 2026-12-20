import Link from "next/link";
import { Goal } from "@/components/pitch/Goal";
import { PitchLines } from "@/components/pitch/Lines";

export default function NotFound() {
  return (
    // The pitch (lines, bottom goal) like every other page: see SiteFooter.
    <div className="page">
      <main className="container container--bare" style={{ gap: 16 }}>
        <h1 className="display-xl">404</h1>
        <p className="muted" style={{ margin: 0 }}>
          Η σελίδα δεν βρέθηκε · Page not found
        </p>
        <Link href="/el" className="cta label-m">
          ← footballmania
        </Link>
      </main>
      <PitchLines />
      <Goal side="bottom" />
      <footer className="site-footer body-s muted">footballmania © 2026</footer>
    </div>
  );
}
