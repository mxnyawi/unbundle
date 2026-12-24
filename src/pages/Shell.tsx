import type { ReactNode } from "react";
import { Footer } from "../Footer";

/** The frame round every plan page: the front page's header bar, the page, the footer. */
export function Shell({ updatedAt, children }: { updatedAt: string; children: ReactNode }) {
  return (
    <div className="pp">
      <header className="home-bar">
        <a className="home-mark" href="/">
          unbundle
        </a>
        <nav className="home-nav" aria-label="Main">
          <a href="/plans">All plans</a>
          <a href="/mix">Cheapest mix</a>
          <a className="home-btn" href="/check">
            Check my plans
          </a>
        </nav>
      </header>
      {children}
      <Footer updatedAt={updatedAt} />
    </div>
  );
}
