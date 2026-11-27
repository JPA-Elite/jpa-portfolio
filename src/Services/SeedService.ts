export class SeedService {
  static async ensure_seeded(
    count_fn: () => Promise<number>,
    seed_fn: () => Promise<number>,
  ): Promise<number> {
    if ((await count_fn()) > 0) {
      return 0;
    }
    return seed_fn();
  }
}
