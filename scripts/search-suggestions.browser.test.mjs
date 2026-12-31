// Start the app locally (`npm run dev`) and install Playwright without changing
// the project's dependencies: npm install --no-save --package-lock=false playwright
// Then `npx playwright install chromium` and `node --test scripts/search-suggestions.browser.test.mjs`.
// Optional environment variables: APP_URL, PLAYWRIGHT_MODULE, CHROME_BIN.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const appUrl = process.env.APP_URL || "http://localhost:3000";
let browser;

before(async () => {
  browser = await chromium.launch({
    ...(process.env.CHROME_BIN
      ? { executablePath: process.env.CHROME_BIN }
      : {}),
    args: ["--disable-dev-shm-usage"],
  });
});
after(async () => browser?.close());

async function scenario(run) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const pending = new Map();
  await page.route("**/*", async (route) => {
    if (new URL(route.request().url()).origin !== new URL(appUrl).origin) {
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({ json: {} }),
  );
  await page.route("**/api/search/suggestions?**", (route) => {
    const query = new URL(route.request().url()).searchParams.get("q");
    pending.set(query, route);
  });

  async function request(query) {
    const deadline = Date.now() + 5000;
    while (!pending.has(query) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    assert.ok(pending.has(query), `Expected a request for ${query}`);
    const route = pending.get(query);
    pending.delete(query);
    return route;
  }

  try {
    // A normal public page with the real navbar, not a mock of the hook.
    await page.goto(`${appUrl}/forgot-password`);
    const input = page.getByRole("combobox", { name: "Search products" });
    await input.waitFor();
    const option = (name) =>
      page.getByRole("listbox").getByRole("option", { name, exact: true });
    const searching = page.getByText("Searching…", { exact: true });
    const respond = (route, term, status = 200) =>
      route.fulfill({
        status,
        json: { products: [], queries: term ? [term] : [] },
      });
    async function result(query, term) {
      await input.fill(query);
      await respond(await request(query), term);
      await option(term).waitFor();
    }
    await run({ page, input, option, searching, request, respond, result });
  } finally {
    await page.close();
  }
}

describe("Navbar search suggestions", () => {
  it("hides previous matches immediately when the query changes", () =>
    scenario(async ({ page, input, option, request, respond, result }) => {
      await result("alpha", "alpha product");
      await input.fill("beta");
      if (process.env.SUGGESTION_SCREENSHOT)
        await page.screenshot({ path: process.env.SUGGESTION_SCREENSHOT });
      assert.equal(await option("alpha product").count(), 0);
      await input.press("ArrowDown");
      assert.equal(
        await page
          .getByRole("listbox")
          .getByRole("option", { selected: true })
          .count(),
        0,
      );
      await respond(await request("beta"), "beta product");
      await option("beta product").waitFor();
    }));

  it("keeps the new request loading when an older one is superseded", () =>
    scenario(async ({ input, request, respond, searching, option, page }) => {
      await input.fill("old");
      const old = await request("old");
      await input.fill("new");
      const current = await request("new");
      await old
        .fulfill({ json: { products: [], queries: ["old product"] } })
        .catch(() => {});
      await page.waitForTimeout(70);
      assert.equal(await searching.isVisible(), true);
      assert.equal(await option("old product").count(), 0);
      await respond(current, "new product");
      await option("new product").waitFor();
      assert.equal(await searching.count(), 0);
    }));

  it("does not show an old response arriving during replacement debounce", () =>
    scenario(async ({ input, request, respond, option }) => {
      await input.fill("old");
      const old = await request("old");
      await input.fill("new");
      await respond(old, "old result").catch(() => {});
      const current = await request("new");
      assert.equal(await option("old result").count(), 0);
      await respond(current, "new result");
      await option("new result").waitFor();
    }));

  it("clears earlier matches on failed responses and supports retry by typing", () =>
    scenario(async ({ input, request, respond, option, searching, result }) => {
      await result("alpha", "alpha product");
      await input.fill("beta");
      await respond(await request("beta"), "beta error payload", 503);
      await searching.waitFor({ state: "hidden" });
      assert.equal(await option("alpha product").count(), 0);
      assert.equal(await option("beta error payload").count(), 0);
      await input.fill("gamma");
      await (await request("gamma")).abort("failed");
      await searching.waitFor({ state: "hidden" });
      assert.equal(await option("alpha product").count(), 0);
      await result("delta", "delta product");
    }));

  it("resets pending and completed suggestions when cleared or closed", () =>
    scenario(
      async ({ input, request, respond, option, searching, result, page }) => {
        await input.fill("old");
        const old = await request("old");
        await input.fill("");
        await respond(old, "old product").catch(() => {});
        assert.equal(await searching.count(), 0);
        assert.equal(await option("old product").count(), 0);
        await result("new", "new product");
        await input.press("Escape");
        await input.blur();
        await input.focus();
        assert.equal(await option("new product").count(), 0);
        await respond(await request("new"), "new result");
        await option("new result").waitFor();
        await input.fill("empty");
        await respond(await request("empty"), null);
        await searching.waitFor({ state: "hidden" });
        assert.equal(
          await page.getByRole("listbox").getByRole("option").count(),
          0,
        );
      },
    ));
});
