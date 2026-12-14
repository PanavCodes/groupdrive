import { expect, test } from "@playwright/test";

test.describe("catalog discovery and image credits", () => {
  test("searches models, sorts, loads catalog imagery, and opens model details", async ({ page }) => {
    await page.goto("/cars", { waitUntil: "networkidle" });

    await expect(page.getByRole("heading", { name: "Find your car" })).toBeVisible();
    await expect(page.getByText(/46 cars from 12 brands/)).toBeVisible();
    await expect(page.getByText(/Mumbai.*Navi Mumbai.*Thane.*nearby suburbs/).first()).toBeVisible();
    await expect(page.getByText(/Start a pool/i).first()).toBeVisible();

    const carSearch = page.getByLabel("Search car model or brand");
    await expect(carSearch).toHaveAttribute("placeholder", "Search brand, model, or segment");
    await carSearch.fill("Honda City");
    await expect(page.getByRole("heading", { name: "Honda City" })).toBeVisible();
    const cityImage = page.locator('img[alt="Honda City"]');
    await expect(cityImage).toBeVisible();
    await expect.poll(() => cityImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

    await page.getByRole("link", { name: "Honda City", exact: true }).click();
    await expect(page).toHaveURL(/\/cars\/honda-city$/);
    await expect(page.getByRole("heading", { name: "Honda City", exact: true })).toBeVisible();
    await expect(page.locator('img[alt="Honda City vehicle photo"]')).toBeVisible();
    await expect(page.getByRole("heading", { name: /Compare Similar Cars/i })).toBeVisible();
  });

  test("combines brand, body, MPV, multi-select fuel, sort, and open-pool filters with reset", async ({ page }, testInfo) => {
    await page.goto("/cars", { waitUntil: "networkidle" });

    // Expand all cards and confirm zero corrupted Rs 0 or 0-trim cards across all 46 models
    await page.getByRole("button", { name: /Show all 46 cars in this budget/i }).click();
    const allCardTexts = await page.locator("article").allInnerTexts();
    expect(allCardTexts.length).toBe(46);
    for (const cardText of allCardTexts) {
      expect(cardText).not.toMatch(/\b0\s*(?:variants?|trims?)\b/i);
      expect(cardText).not.toMatch(/(?:₹|Rs\.?)\s*0(?:\D|$)/i);
    }

    if (testInfo.project.name === "mobile-360") {
      // On mobile viewport, verify sticky bottom filter Sheet handles Fuel, Sort, Brand & Open Pools
      await page.getByRole("button", { name: /Fuel & Sort/i }).click();
      const filterSheet = page.getByRole("dialog");
      await expect(filterSheet.getByText(/Filter & Sort Mumbai Cars/i)).toBeVisible();
      await filterSheet.getByRole("button", { name: /^EV \(\d+\)$/i }).click();
      await filterSheet.getByRole("button", { name: /Show \d+ cars/i }).click();
      await expect(page.getByRole("heading", { name: "Tata Motors Curvv.ev" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Hyundai Ioniq 5" })).toBeVisible();
      return;
    }

    await page.getByRole("combobox", { name: "Filter by brand" }).click();
    await page.getByRole("option", { name: "Kia", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Kia Sonet" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kia Seltos" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Honda City" })).toHaveCount(0);

    await page.getByRole("button", { name: "SEDAN" }).click();
    await expect(page.getByRole("heading", { name: "Kia Sonet" })).toHaveCount(0);
    await expect(page.getByText("No cars match this combination")).toBeVisible();
    await page.getByRole("button", { name: "Reset all filters" }).click();

    await expect(page.getByRole("heading", { name: "Tata Motors Nexon" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Show all 46 cars in this budget/i })).toBeVisible();

    // MPV filter works across new 3-row MPVs
    await page.getByRole("button", { name: "MPV", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Toyota Innova Hycross" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Maruti Suzuki Ertiga" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Honda City" })).toHaveCount(0);
    await page.getByRole("button", { name: "Clear" }).click();

    // Multi-select EV chip with count
    await page.getByRole("button", { name: /^EV \(\d+\)$/i }).click();
    await expect(page.getByRole("heading", { name: "Tata Motors Curvv.ev" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Hyundai Ioniq 5" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "MG Motor Comet EV" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kia Sonet" })).toHaveCount(0);

    await page.getByRole("button", { name: "Only with open pools" }).click();
    await expect(page.getByRole("heading", { name: "Tata Motors Curvv.ev" })).toHaveCount(0);

    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await page.getByRole("combobox", { name: "Sort matching cars" }).click();
    await page.getByRole("option", { name: "Price: High to Low" }).click();
    await expect(page.locator("article h2").first()).toContainText("Hyundai Ioniq 5");

    await page.getByRole("combobox", { name: "Filter by brand" }).click();
    await page.getByRole("option", { name: "Renault", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Renault Kiger" })).toBeVisible();
    const kigerImage = page.locator('img[alt="Renault Kiger"]');
    await expect.poll(() => kigerImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

    await page.getByRole("link", { name: "Renault Kiger", exact: true }).click();
    await expect(page).toHaveURL(/\/cars\/renault-kiger$/);
    await expect(page.getByRole("cell", { name: "Authentic 1.0 Petrol MT", exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Evolution+ 1.0 Petrol MT", exact: true })).toBeVisible();
  });

  test("shows studio renders and Wikimedia source/license details for catalog imagery", async ({ page }) => {
    await page.goto("/cars", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Image credits", exact: true }).click();
    await expect(page).toHaveURL(/\/image-credits$/);

    await expect(page.getByRole("heading", { name: "Vehicle Studio Renders & Photo Credits" })).toBeVisible();
    for (const model of [
      "Tata Nexon",
      "Maruti Suzuki Dzire",
      "Hyundai Ioniq 5",
      "Mahindra Thar Roxx",
      "Toyota Fortuner",
      "Kia Carens",
      "Škoda Slavia",
      "Honda Amaze",
      "Renault Kiger",
      "Volkswagen Taigun",
      "Nissan Magnite",
      "MG Hector Plus",
    ]) {
      await expect(page.getByRole("heading", { name: model, exact: true })).toBeVisible();
    }
    await expect(page.getByText("GroupDrive Catalog Studio Asset")).toHaveCount(23);
    await expect(page.getByRole("link", { name: "Source" })).toHaveCount(22);
    await expect(page.getByRole("link", { name: "License details" })).toHaveCount(22);
    const creditedPhotos = page.locator("article img");
    await expect(creditedPhotos).toHaveCount(45);
    for (const photo of await creditedPhotos.all()) {
      await photo.scrollIntoViewIfNeeded();
      await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    }
  });
});
