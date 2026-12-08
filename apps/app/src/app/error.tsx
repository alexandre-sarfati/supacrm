"use client";

import { Button } from "@/components/ui/button";

/** A page that failed to draw: what happened in a person's words, and the one thing to press. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col items-start justify-center px-6 py-16">
      <h1 className="text-[26px] leading-8 font-semibold tracking-[-0.02em] text-ink">Something broke on our side.</h1>
      <p className="mt-3 text-[16px] leading-6 text-ink-2">Your people are safe. Try again; if it happens twice, tell us and we fix it.</p>
      <Button onClick={reset} className="mt-6">Try again</Button>
    </main>
  );
}
