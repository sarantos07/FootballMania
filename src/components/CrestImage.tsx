"use client";

import { useEffect, useRef, useState } from "react";

/** Crest image from the data API; shows the initials if the image fails to load. */
export function CrestImage({ src, initials, className }: { src: string; initials: string; className: string }) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // The image may have failed before hydration, when onError was not yet attached.
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) {
    return (
      <span className={className} aria-hidden="true">
        {initials}
      </span>
    );
  }
  return (
    <span className={`${className} crest--logo`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny external crests, no optimisation needed */}
      <img ref={img} src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
    </span>
  );
}
