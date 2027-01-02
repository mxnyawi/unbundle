import { catalogue } from "./lib/catalogue";
import { longDate } from "./lib/money";

export const REPO_URL = "https://github.com/mxnyawi/unbundle";

/** The Worker writes some pages itself, and says which catalogue it wrote them from. */
export function Footer({ updatedAt = catalogue.updatedAt }: { updatedAt?: string }) {
  return (
    <footer className="footer">
      <p>
        Not affiliated with any provider. Brand names only identify services. Offers change: check the provider's
        terms before you cancel anything. This is not financial advice.
      </p>
      <p>
        Catalogue last updated {longDate(updatedAt)}. Prices are standard UK monthly rates and the lowest tier is
        used, so savings are a floor.
      </p>
      <p className="footer-links">
        <a href="/plans">All plans</a>
        <a href={REPO_URL}>Open source on GitHub</a>
        <a href={`${REPO_URL}/issues/new?template=wrong-perk.yml`}>Report a wrong perk</a>
        <a href={`${REPO_URL}/issues/new?template=new-perk.yml`}>Suggest a perk</a>
        <a href="/status">Data freshness</a>
        <a href="https://www.facebook.com/profile.php?id=61597924719943" rel="me noopener">Facebook</a>
        <a href="https://www.youtube.com/@MxnyawiApps" rel="me noopener">YouTube</a>
      </p>
    </footer>
  );
}
