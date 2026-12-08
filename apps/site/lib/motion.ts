/**
 * WHETHER A PIECE MAY HIDE ITSELF TO ARRIVE ON SCROLL: the one answer every scroll reveal reads
 * (components/home/scroll-reveal.tsx). Every piece draws its final state on the server and only hides once this says
 * yes, so a page without script, a reader who asked for less motion, or a crawler reads every word at once. A crawler
 * that runs script never scrolls the way a reader does, so for one the motion never starts.
 */
const CRAWLER = /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|embedly|lighthouse/i;

export function isCrawler(userAgent: string): boolean {
  return CRAWLER.test(userAgent);
}

export function motionWelcome(): boolean {
  return (
    typeof window !== "undefined" &&
    "IntersectionObserver" in window &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !isCrawler(navigator.userAgent)
  );
}
