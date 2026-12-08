"use client";

import { Button } from "@/components/ui/button";

/** A page that failed to draw: what happened in a person's words, and the one thing to press. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col items-start justify-center px-6 py-16">
      <h1 className="headline text-[34px] leading-[38px] sm:text-[44px] sm:leading-[48px]">Something broke <em>on our side.</em></h1>
      <p className="mt-3 text-[16px] leading-6 text-ink-2">Your people are safe. Try again; if it happens twice, tell us and we fix it.</p>
      <Button onClick={reset} className="mt-6">Try again</Button>
    </main>
  );
}
