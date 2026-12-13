import { expect, test } from "@playwright/test";

test.describe("home buyer journey", () => {
  test("shows local car choices, a real pool, interactive workflow, and plain-language answers", async ({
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
      // Primary nav on home should NOT wrongly mark Explore Cars as active
      await expect(page.getByRole("link", { name: "Explore Cars", exact: true })).not.toHaveAttribute(
        "aria-current",
        "page"
      );
    }

    await expect(
      page.getByRole("heading", { name: "Choose your next car. Compare sealed bids." })
    ).toBeVisible();
    await expect(page.getByText("Mumbai Metropolitan Region", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore cars", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "How GroupDrive works", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "View pool", exact: true })).toBeVisible();

    const heroPhotos = page.locator("figure img");
    await expect(heroPhotos).toHaveCount(3);
    await expect(heroPhotos.nth(1)).toHaveAttribute("alt", "Hyundai Creta");
    await expect(heroPhotos.nth(2)).toHaveAttribute("alt", "Tata Motors Curvv.ev");
    for (const image of await heroPhotos.all()) {
      await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
    }

    // Verify BrandShowcase opens Hyundai quick-view modal with full model list
    await page.getByRole("button", { name: /Hyundai/i }).first().click();
    const brandDialog = page.getByRole("dialog");
    await expect(brandDialog).toBeVisible();
    await expect(brandDialog.getByRole("heading", { name: "Hyundai", exact: true })).toBeVisible();
    await expect(brandDialog.getByRole("link", { name: "Ioniq 5", exact: true })).toBeVisible();
    await brandDialog.getByRole("button", { name: "Close dialog" }).click();
    await expect(brandDialog).toHaveCount(0);

    // Verify interactive 4-step switcher updates preview content
    const step2Tab = page.getByRole("tab", { name: /Step 02/i });
    await step2Tab.click();
    await expect(step2Tab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Buyer #4801 · Mumbai")).toBeVisible();

    // Verify startup overview & embedded OTP login section on landing page
    await expect(
      page.getByRole("heading", { name: /Why we built GroupDrive, how we make money/i })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Sign in free/i })).toBeVisible();
    await expect(page.getByLabel("Indian Mobile Number")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send OTP" })).toBeVisible();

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
