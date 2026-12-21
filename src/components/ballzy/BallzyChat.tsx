"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { readRecords } from "@/lib/games/records";
import { t, type Lang } from "@/lib/i18n";

interface Message {
  role: "user" | "model";
  text: string;
  /** The answer used general knowledge, not only the site's data. */
  general?: boolean;
  /** A notice (limit, error), not part of the conversation sent to Gemini. */
  notice?: boolean;
}

/** A piece of an answer: plain text, bold, or a link to a page of the site. */
type Token = { text: string; href?: string; bold?: boolean; italic?: boolean };

/** The little markdown Ballzy writes: [label](/el/...) links, **bold** and *italic*. */
function tokenize(text: string): Token[] {
  const out: Token[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\n]+)\*/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    if (m[1] !== undefined) {
      // Only the site's own pages: anything else stays plain text.
      out.push(/^\/(el|en)(\/[\w/-]*)?$/.test(m[2]) ? { text: m[1], href: m[2] } : { text: m[1] });
    } else if (m[3] !== undefined) out.push({ text: m[3], bold: true });
    else out.push({ text: m[4], italic: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** The first `shown` characters of the answer, keeping its links and bold. */
function Rich({ text, shown }: { text: string; shown: number }) {
  let left = shown;
  return tokenize(text).map((tok, i) => {
    if (left <= 0) return null;
    const part = tok.text.slice(0, left);
    left -= tok.text.length;
    if (tok.href)
      return (
        <Link key={i} href={tok.href} prefetch={false}>
          {part}
        </Link>
      );
    if (tok.bold) return <strong key={i}>{part}</strong>;
    return tok.italic ? <em key={i}>{part}</em> : <span key={i}>{part}</span>;
  });
}

const plainLength = (text: string) => tokenize(text).reduce((n, tok) => n + tok.text.length, 0);

/** Ballzy's chat panel. Messages live until the page is reloaded. */
export function BallzyChat({ lang, open, onClose, onTalk }: { lang: Lang; open: boolean; onClose: () => void; onTalk: (talking: boolean) => void }) {
  const dict = t(lang).ai;
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [shown, setShown] = useState(Infinity); // typewriter progress of the last answer
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  const last = messages.at(-1);
  const typing = last?.role === "model" && shown < plainLength(last.text);

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  // Typewriter for the newest answer; Ballzy's mouth moves while it types.
  useEffect(() => {
    onTalk(typing);
    if (!typing) return;
    const id = setInterval(() => setShown((n) => n + 2), 22);
    return () => clearInterval(id);
  }, [typing, onTalk]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [messages, shown, pending]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || pending) return;
    const history = [...messages.filter((m) => !m.notice), { role: "user" as const, text: question }];
    setMessages((ms) => [...ms, { role: "user", text: question }]);
    setInput("");
    setPending(true);
    let reply: Message;
    try {
      const res = await fetch("/api/ballzy/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang, messages: history.map(({ role, text }) => ({ role, text })), records: readRecords() }),
      });
      const json = (await res.json()) as { text?: string; general?: boolean; error?: string };
      reply = json.text
        ? { role: "model", text: json.text, general: json.general }
        : { role: "model", text: json.error === "limit" ? dict.limit : dict.unavailable, notice: true };
    } catch {
      reply = { role: "model", text: dict.unavailable, notice: true };
    }
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setShown(instant ? Infinity : 0);
    setMessages((ms) => [...ms, reply]);
    setPending(false);
  }

  return (
    <div className="ballzy__bubble ballzy-chat" hidden={!open} role="dialog" aria-label="Ballzy">
      <div className="ballzy-chat__head">
        <span className="ballzy__name">Ballzy</span>
        <button type="button" className="ballzy__close" aria-label={t(lang).ballzy.close} onClick={onClose}>
          ×
        </button>
      </div>
      <div ref={list} className="ballzy-chat__list" aria-live="polite">
        <p className="ballzy-chat__msg">{dict.hello}</p>
        {messages.map((m, i) => (
          <div key={i} className={`ballzy-chat__msg ballzy-chat__msg--${m.role}${m.notice ? " is-notice" : ""}`}>
            {m.role === "user" ? (
              <>
                <span className="visually-hidden">{dict.you}: </span>
                {m.text}
              </>
            ) : (
              <>
                <p onClick={() => i === messages.length - 1 && setShown(Infinity)}>
                  <Rich text={m.text} shown={i === messages.length - 1 ? shown : Infinity} />
                </p>
                {m.general && !(i === messages.length - 1 && typing) && <p className="ballzy-chat__note">{dict.general}</p>}
              </>
            )}
          </div>
        ))}
        {pending && (
          <p className="ballzy-chat__msg ballzy-chat__dots" role="status">
            <span className="visually-hidden">{dict.thinking}</span>
            <i />
            <i />
            <i />
          </p>
        )}
      </div>
      <form className="ballzy-chat__form" onSubmit={send}>
        <input
          ref={field}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={dict.placeholder}
          aria-label={dict.placeholder}
          maxLength={500}
          enterKeyHint="send"
        />
        <button type="submit" className="ballzy__more" disabled={pending || !input.trim()}>
          {dict.send}
        </button>
      </form>
    </div>
  );
}
