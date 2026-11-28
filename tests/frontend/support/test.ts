import { expect, test as base } from "@playwright/test";

export type ConsoleProblem = { type: string; text: string };

export const test = base.extend<{ console_problems: ConsoleProblem[] }>({
  console_problems: async ({ page }, use) => {
    const problems: ConsoleProblem[] = [];
    page.on("pageerror", (error) => problems.push({ type: "pageerror", text: error.message }));
    page.on("console", (message) => {
      if (message.type() !== "error") {
        return;
      }
      const text = message.text();
      if (is_ignorable_console_noise(text)) {
        return;
      }
      problems.push({ type: "console", text });
    });
    await use(problems);
  },
});

export const expect_no_hydration_errors = (problems: ConsoleProblem[]): void => {
  const hydration = problems.filter((problem) => /hydration|react error #418|Minified React error #418/i.test(problem.text));
  expect(hydration).toEqual([]);
};

export const is_ignorable_console_noise = (text: string): boolean => {
  return [
    "Failed to load resource",
    "_vercel/speed-insights",
    "Vercel Speed Insights",
    "localhost detected",
    "Please use a valid host",
    "hcaptcha",
  ].some((needle) => text.toLowerCase().includes(needle.toLowerCase()));
};

export { expect };
