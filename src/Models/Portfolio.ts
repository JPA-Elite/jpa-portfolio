export class Portfolio {
  name: string;
  email: string;

  constructor(params: { name?: string; email?: string } = {}) {
    this.name = params.name ?? "";
    this.email = params.email ?? "";
  }

  to_dict(): Record<string, unknown> {
    return {
      name: this.name,
      email: this.email,
    };
  }

  static from_dict(data: Record<string, any> | null | undefined): Portfolio {
    const source = data ?? {};
    return new Portfolio({
      name: source.name ?? "",
      email: source.email ?? "",
    });
  }
}
