// Stand-in for the "cloudflare:workers" module when unit tests run in Node.
export class DurableObject {
  constructor(
    public ctx: unknown,
    public env: unknown,
  ) {}
}
