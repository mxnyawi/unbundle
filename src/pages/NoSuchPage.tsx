import { Shell } from "./Shell";

/** Any address with nothing at it. */
export function NoSuchPage({ updatedAt }: { updatedAt: string }) {
  return (
    <Shell updatedAt={updatedAt}>
      <main className="pp-main">
        <div className="pp-intro">
          <h1>There's nothing here.</h1>
          <p className="pp-answer">
            The address may be mistyped. <a href="/">Check what you pay twice</a>, or <a href="/plans">see every plan</a>.
          </p>
        </div>
      </main>
    </Shell>
  );
}
