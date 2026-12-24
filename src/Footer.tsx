import { catalogue } from "./lib/catalogue";
import { longDate } from "./lib/money";

export const REPO_URL = "https://github.com/mxnyawi/unbundle";

export function Footer() {
  return (
    <footer className="footer">
      <p>
        Not affiliated with any provider. Brand names only identify services. Offers change: check the provider's
        terms before you cancel anything. This is not financial advice.
      </p>
      <p>
        Catalogue last updated {longDate(catalogue.updatedAt)}. Prices are standard UK monthly rates and the lowest tier is
        used, so savings are a floor.
      </p>
      <p className="footer-links">
        <a href={REPO_URL}>Open source on GitHub</a>
        <a href={`${REPO_URL}/issues/new?template=wrong-perk.yml`}>Report a wrong perk</a>
        <a href={`${REPO_URL}/issues/new?template=new-perk.yml`}>Suggest a perk</a>
        <a href="/status">Data freshness</a>
      </p>
    </footer>
  );
}
