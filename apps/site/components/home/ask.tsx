"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";

/**
 * ASK IT YOURSELF: the reader picks a question, or types one, and the answer writes itself word by word, each line
 * with the channel it comes from. An illustration: the answers are written here (app/page.tsx), about invented people;
 * nothing is sent anywhere. The server draws the first question answered in full, so the picture is whole without
 * script; with less motion asked, an answer appears at once.
 */
type AskLine = { text: string; from?: { id: string; label: string; color: string } };
export type AskItem = { q: string; keys: readonly string[]; lines: readonly AskLine[] };

const WORD_MS = 34;

export function Ask({ items, fallback, placeholder }: { items: readonly AskItem[]; fallback: AskItem; placeholder: string }) {
  const [item, setItem] = useState<AskItem>(items[0]!);
  const [asked, setAsked] = useState(items[0]!.q);
  // How many words of the answer are written; null = all of them.
  const [shown, setShown] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearInterval(timer.current), []);

  const total = (it: AskItem) => it.lines.reduce((n, l) => n + l.text.split(" ").length, 0);
  const ask = (it: AskItem, words: string) => {
    window.clearInterval(timer.current);
    setItem(it);
    setAsked(words);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(null);
    setShown(0);
    const end = total(it);
    timer.current = window.setInterval(() => {
      setShown((n) => {
        if (n === null || n + 1 >= end) {
          window.clearInterval(timer.current);
          return null;
        }
        return n + 1;
      });
    }, WORD_MS);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const words = typed.trim();
    if (!words) return;
    const low = words.toLowerCase();
    ask(items.find((it) => it.keys.some((k) => low.includes(k))) ?? fallback, words);
    setTyped("");
  };

  // One turn of the chat: the question and the first `left` words of its answer.
  const turn = (it: AskItem, q: string, left: number) => (
    <>
      <p className="ask-q">{q}</p>
      <div className="ask-a" data-writing={left === Infinity ? undefined : ""}>
        {it.lines.map((l) => {
          const words = l.text.split(" ");
          const take = Math.max(0, Math.min(words.length, left));
          left -= words.length;
          if (take === 0) return null;
          return (
            <p key={l.text}>
              {words.slice(0, take).join(" ")}
              {take === words.length && l.from ? (
                <span className="ask-from" style={{ "--c": l.from.color } as CSSProperties}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><use href={`/channels.svg#${l.from.id}`} /></svg>
                  {l.from.label}
                </span>
              ) : null}
            </p>
          );
        })}
      </div>
    </>
  );
  return (
    <div className="ask">
      <div className="ask-picks" role="group" aria-label="Questions to try">
        {items.map((it) => (
          <button key={it.q} type="button" className="ask-pick" aria-pressed={asked === it.q} onClick={() => ask(it, it.q)}>
            {it.q}
          </button>
        ))}
      </div>
      <div className="ask-chat">
        {/* Every answer, whole and unseen, in the chat's one cell: they give the box its height (app/globals.css). */}
        {[...items, fallback].map((it) => (
          <div key={it.q} className="ask-turn" aria-hidden="true">{turn(it, it.q || placeholder, Infinity)}</div>
        ))}
        <div className="ask-turn" aria-live="polite">{turn(item, asked, shown ?? Infinity)}</div>
      </div>
      <form className="ask-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="ask-input">Ask about a person</label>
        <input id="ask-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={placeholder} autoComplete="off" enterKeyHint="send" />
        <button type="submit" aria-label="Ask">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>
        </button>
      </form>
    </div>
  );
}
