import { expect, test } from "@playwright/test";

test.describe("home buyer journey", () => {
  test("shows the promise, a real price example, open pools and plain-language answers", async ({
    page,
  }, testInfo) => {
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeVisible();
    await expect(skipLink).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Tab");
    const homeLink = page.locator('a[href="/"]').first();
    await expect(homeLink).toBeFocused();
    await expect(homeLink).toHaveCSS("outline-style", "solid");

    if (testInfo.project.name === "desktop-1280") {
      // Primary nav on home should not mark Cars as active
      await expect(page.getByRole("link", { name: "Cars", exact: true })).not.toHaveAttribute(
        "aria-current",
        "page"
      );
      await expect(page.getByRole("link", { name: "For dealers", exact: true }).first()).toBeVisible();
      await expect(page.getByRole("link", { name: "Find my car", exact: true }).first()).toBeVisible();
    }

    await expect(page.getByRole("heading", { name: "Buy your car together. Pay less." })).toBeVisible();
    await expect(page.getByRole("link", { name: /Find my car/ }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "How it works", exact: true }).first()).toBeVisible();

    // Hero price tag: real ledger example, honestly labelled, with a loaded photo
    await expect(page.getByText("Pool's winning offer")).toBeVisible();
    await expect(page.getByText(/Example from a reference pool/)).toBeVisible();
    const heroPhoto = page.locator("figure img").first();
    await expect.poll(() => heroPhoto.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);

    // Open pools and the itemised offer example
    await expect(page.getByRole("heading", { name: "Pools you can join today" })).toBeVisible();
    await expect(page.getByRole("link", { name: "See all pools" })).toBeVisible();
    await expect(page.getByText("What an offer looks like")).toBeVisible();
    await expect(page.getByRole("table", { name: /Buying alone, in a WhatsApp group, or with GroupDrive/ })).toBeVisible();

    const firstQuestion = page.getByText("Do I buy the car from GroupDrive?", { exact: true });
    await firstQuestion.click();
    await expect(
      page.getByText(/The invoice, registration and OEM warranty are in your name\./i)
    ).toBeVisible();

    await page.getByRole("link", { name: "Read all FAQs" }).click();
    await expect(page).toHaveURL(/\/faq$/);
    await expect(page.getByRole("heading", { name: "Common Questions About Pooled Buying" })).toBeVisible();
    expect(consoleErrors, "Unexpected console or hydration errors on home flow").toEqual([]);
  });
});
