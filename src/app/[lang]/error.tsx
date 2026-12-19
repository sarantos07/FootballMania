"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";

const TEXT = {
  el: {
    title: "Τα δεδομένα δεν είναι διαθέσιμα προσωρινά",
    body: "Η πηγή των δεδομένων δεν απαντά αυτή τη στιγμή, συνήθως επειδή εξαντλήθηκε το ημερήσιο όριο αιτημάτων. Δοκίμασε ξανά σε λίγο.",
    retry: "Δοκίμασε ξανά",
    back: "Πίσω στην επισκόπηση",
  },
  en: {
    title: "Data is temporarily unavailable",
    body: "The data source isn't responding right now, usually because the daily request limit was reached. Please try again shortly.",
    retry: "Try again",
    back: "Back to overview",
  },
};

/** Shown when a page can't load any data (as opposed to not-found: the page doesn't exist). */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const params = useParams<{ lang?: string }>();
  const lang = params.lang === "en" ? "en" : "el";
  const text = TEXT[lang];

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="container" style={{ paddingTop: 96, gap: 16, display: "flex", flexDirection: "column" }}>
      <h1 className="display-l">{text.title}</h1>
      <p className="muted" style={{ margin: 0, maxWidth: 560 }}>
        {text.body}
      </p>
      <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <button type="button" className="cta label-m" onClick={() => retry()}>
          {text.retry}
        </button>
        <Link href={`/${lang}`} className="label-m muted magnetic">
          {text.back}
        </Link>
      </div>
    </main>
  );
}
