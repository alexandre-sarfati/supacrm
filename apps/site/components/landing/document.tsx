"use client";

import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

// THE <html> AND ITS LANGUAGE. One root layout draws every page, so the language is read from the address: what stands
// under /fr is French. Read while the page is built, so the served HTML already says it.
export function Document({ lang, children, ...html }: ComponentProps<"html">) {
  const path = usePathname();
  const own = lang ?? (path === "/fr" || path?.startsWith("/fr/") ? "fr" : "en");
  return (
    <html lang={own} {...html}>
      <body>
        <a href="#main" className="skip-link">{own === "fr" ? "Aller au contenu" : "Skip to content"}</a>
        {children}
      </body>
    </html>
  );
}
