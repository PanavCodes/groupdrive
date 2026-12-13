import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const REPO_ROOT = fs.existsSync(path.resolve(process.cwd(), "pnpm-workspace.yaml"))
  ? process.cwd()
  : path.resolve(process.cwd(), "..", "..");
const QA_SCREENSHOT_DIR = path.resolve(REPO_ROOT, "references", "captures", "qa");

test.describe("GroupDrive Platform — Design, Accessibility, Buyer, Dealer, Admin & Security E2E", () => {
  test.beforeAll(() => {
    fs.mkdirSync(QA_SCREENSHOT_DIR, { recursive: true });
  });

  test("public pages pass axe-core WCAG AA, responsive width check, and visual capture", async ({
    page,
  }, testInfo) => {
    const routes = [
      { path: "/", name: "home" },
      { path: "/cars", name: "cars" },
      { path: "/cars/tata-nexon", name: "car-detail" },
      { path: "/pools", name: "pools" },
      { path: "/pools/mumbai-tata-nexon-dec", name: "pool-detail" },
      { path: "/styleguide", name: "styleguide" },
      { path: "/about", name: "about" },
      { path: "/faq", name: "faq" },
      { path: "/trust", name: "trust" },
    ];

    for (const r of routes) {
      await page.goto(r.path, { waitUntil: "networkidle" });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow, `${r.path} overflowed horizontally on ${testInfo.project.name}`).toBe(false);

      const axeResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();

      const seriousOrCritical = axeResults.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      );
      expect(
        seriousOrCritical,
        `${r.path} serious/critical axe violations: ${JSON.stringify(seriousOrCritical.map((v) => v.id))}`
      ).toEqual([]);

      await page.screenshot({
        path: path.join(QA_SCREENSHOT_DIR, `${testInfo.project.name}-${r.name}.png`),
        fullPage: false,
      });
    }

    // Verify dark theme tokens work cleanly on home & styleguide on desktop-1280
    if (testInfo.project.name === "desktop-1280") {
      await page.goto("/", { waitUntil: "networkidle" });
      await page.getByRole("button", { name: /Switch to dark theme/i }).click();
      const darkAttr = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
      expect(darkAttr).toBe("dark");
      await page.waitForTimeout(100);
      await page.screenshot({
        path: path.join(QA_SCREENSHOT_DIR, `desktop-1280-home-dark.png`),
        fullPage: false,
      });
    }
  });

  test("buyer OTP login -> budget explorer -> awarded pool BidCompare -> Q&A phone rejection", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-1280", "End-to-end stateful journey runs once on desktop");

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Buyer \(Aarav/i }).click();
    await expect(page.getByLabel("Indian Mobile Number")).toHaveValue("+919820001001");
    await page.getByRole("button", { name: "Send OTP" }).click();
    await expect(page.getByLabel("6-Digit Verification Code")).toBeVisible();
    await page.getByLabel("6-Digit Verification Code").fill("123456");
    await page.getByRole("button", { name: /Verify & Continue/i }).click();

    await page.waitForURL("**/dashboard");
    await expect(page.getByRole("heading", { name: "Buyer Dashboard" })).toBeVisible();

    // Visit awarded pool where Buyer Aarav is a member
    await page.goto("/pools/mumbai-brezza-awarded");
    await expect(page.getByRole("heading", { name: "Side-by-Side Bid Comparison" })).toBeVisible();
    await expect(page.getByText(/GroupDrive Fair Price Meter/i)).toBeVisible();

    // Ensure raw seeded phone never leaks in rendered text
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toContain("9820001001");
    expect(bodyText).not.toContain("9820001002");

    // Verify Q&A blocks phone numbers per privacy playbook (FR-080/086)
    await page.goto("/pools/mumbai-tata-nexon-dec", { waitUntil: "networkidle" });
    await page.getByLabel(/Ask a question or post dealer clarification/i).fill("Call me at 9820012345");
    await page.getByRole("button", { name: "Post Question" }).click();
    await expect(page.getByText(/Do not share phone numbers here/i)).toBeVisible();
  });

  test("dealer sealed portal isolation, 422 non-monotonic rejection, and admin export", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-1280", "Stateful role checks run once on desktop");

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Verified Dealer \(Westline/i }).click();
    await expect(page.getByLabel("Indian Mobile Number")).toHaveValue("+919820000101");
    await page.getByRole("button", { name: "Send OTP" }).click();
    await expect(page.getByLabel("6-Digit Verification Code")).toBeVisible();
    await page.getByLabel("6-Digit Verification Code").fill("123456");
    await page.getByRole("button", { name: /Verify & Continue/i }).click();

    await page.waitForURL("**/dealer");
    await expect(page.getByRole("heading", { name: /Westline Motors/i })).toBeVisible();

    // Non-monotonic bid via API must fail 422 (FR-032 acceptance example)
    const badBidStatus = await page.evaluate(async () => {
      const res = await fetch("/api/dealer/bids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poolId: "50000000-0000-4000-8000-000000000003",
          variantId: "50000000-0000-4000-8000-000000000003",
          deliveryDays: 14,
          validUntil: "2026-12-31",
          terms: "Valid on cash and bank finance bookings.",
          noHiddenChargesAttested: true,
          exShowroomRupees: 1796544,
          rtoRupees: 215585,
          insuranceRupees: 54000,
          tcsRupees: 17965,
          handlingRupees: 0,
          fastagRupees: 600,
          freebiesValueRupees: 0,
          tiers: [
            { minBuyers: 5, discountRupees: 40000 },
            { minBuyers: 10, discountRupees: 30000 },
          ],
        }),
      });
      return res.status;
    });
    expect(badBidStatus).toBe(422);

    // Dealer attempting admin route must see 403 UI
    await page.goto("/admin");
    await expect(page.getByText("403 Forbidden")).toBeVisible();

    // Sign out and check Admin CSV export & console
    await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Ops Admin/i }).click();
    await expect(page.getByLabel("Indian Mobile Number")).toHaveValue("+919820000001");
    await page.getByRole("button", { name: "Send OTP" }).click();
    await expect(page.getByLabel("6-Digit Verification Code")).toBeVisible();
    await page.getByLabel("6-Digit Verification Code").fill("123456");
    await page.getByRole("button", { name: /Verify & Continue/i }).click();

    await page.waitForURL("**/admin");
    await expect(page.getByRole("heading", { name: /GroupDrive Operations & Trust Control/i })).toBeVisible();

    const csvResp = await page.evaluate(async () => {
      const res = await fetch("/api/admin/export?entity=pools");
      return { status: res.status, text: await res.text() };
    });
    expect(csvResp.status).toBe(200);
    expect(csvResp.text).toContain("mumbai-tata-nexon-dec");
    expect(csvResp.text).not.toContain("+91");
  });
});
