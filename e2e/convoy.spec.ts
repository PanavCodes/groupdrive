import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const REPO_ROOT = fs.existsSync(path.resolve(process.cwd(), "pnpm-workspace.yaml"))
  ? process.cwd()
  : path.resolve(process.cwd(), "..", "..");
const QA_SCREENSHOT_DIR = path.resolve(REPO_ROOT, "references", "captures", "qa");

const AFTER_SCREENSHOT_DIR = path.resolve(
  REPO_ROOT,
  "references",
  "captures",
  "groupify-adoption",
  "after"
);

test.describe("GroupDrive Platform — Design, Accessibility, Buyer, Dealer, Admin & Security E2E", () => {
  test.beforeAll(() => {
    fs.mkdirSync(QA_SCREENSHOT_DIR, { recursive: true });
    fs.mkdirSync(AFTER_SCREENSHOT_DIR, { recursive: true });
  });

  test("public pages pass axe-core WCAG AA, responsive width check, and light visual capture", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    const routes = [
      { path: "/", name: "home" },
      { path: "/cars", name: "cars" },
      { path: "/cars/tata-nexon", name: "car-detail" },
      { path: "/pools", name: "pools" },
      { path: "/pools/mumbai-tata-nexon-dec", name: "pool-detail" },
      { path: "/how-it-works", name: "how-it-works" },
      { path: "/about", name: "about" },
      { path: "/contact", name: "contact" },
      { path: "/login", name: "login" },
      { path: "/nonexistent-route-check", name: "404" },
      { path: "/styleguide", name: "styleguide" },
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

      if (testInfo.project.name === "desktop-1280" || testInfo.project.name === "mobile-360") {
        await page.screenshot({
          path: path.join(AFTER_SCREENSHOT_DIR, `${testInfo.project.name}-${r.name}-light.png`),
          fullPage: false,
        });
      }
    }
  });

  test("dark mode parity passes axe-core WCAG AA and visual capture at 1280px and 360px", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "tablet-768", "Dark mode captured on 1280 and 360");
    test.setTimeout(90_000);

    for (const r of [
      { path: "/", name: "home" },
      { path: "/cars", name: "cars" },
      { path: "/cars/tata-nexon", name: "car-detail" },
      { path: "/how-it-works", name: "how-it-works" },
      { path: "/about", name: "about" },
      { path: "/contact", name: "contact" },
    ]) {
      await page.goto(r.path, { waitUntil: "networkidle" });
      const themeBtn = page.getByRole("button", { name: /Switch to dark theme/i });
      if ((await themeBtn.count()) > 0) {
        await themeBtn.click();
      }
      const darkAttr = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
      expect(darkAttr).toBe("dark");
      await page.waitForTimeout(80);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow, `${r.path} dark overflowed on ${testInfo.project.name}`).toBe(false);

      const darkAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      const darkSerious = darkAxe.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      );
      expect(darkSerious).toEqual([]);

      await page.screenshot({
        path: path.join(AFTER_SCREENSHOT_DIR, `${testInfo.project.name}-${r.name}-dark.png`),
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
    await expect(page.getByText(/Fair price check/i)).toBeVisible();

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

    // Submit persisted /contact ticket & Pune waitlist alert before verifying Ops Admin inbox
    await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Notify me when Pune launches/i }).click();
    const waitlistDialog = page.getByRole("dialog");
    await expect(waitlistDialog.getByRole("heading", { name: "Launch alert for Pune" })).toBeVisible();
    await waitlistDialog.getByLabel("Email Address").fill("anirudh.e2e@example.in");
    await waitlistDialog.getByRole("checkbox").check();
    await waitlistDialog.getByRole("button", { name: /Notify me for Pune/i }).click();
    await expect(waitlistDialog.getByText(/Alert confirmed for Pune/i)).toBeVisible();
    await waitlistDialog.getByRole("button", { name: "Done" }).click();

    await page.goto("/contact", { waitUntil: "networkidle" });
    await page.getByLabel(/Full Name/i).fill("Priya Nair");
    await page.getByLabel(/Email Address/i).fill("priya.nair@example.in");
    await page.getByRole("textbox", { name: /\+91 Mobile/i }).fill("+919820445566");
    await page.getByLabel(/Message/i).fill("Need clarified RTO quote timing for Creta Mumbai pool.");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Send Inquiry" }).click();
    await expect(page.getByText(/Message received — reference/i)).toBeVisible();
    const ticketBanner = await page.locator("h3").filter({ hasText: "CD-INQ-" }).innerText();
    const ticketMatch = ticketBanner.match(/CD-INQ-[A-Z0-9]{6}/);
    expect(ticketMatch).not.toBeNull();
    const ticketCode = ticketMatch![0];
    expect(await page.locator("body").innerText()).not.toContain("9820445566");

    // Check Admin CSV export, Inquiries inbox & triage, and City Waitlist
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Ops Admin/i }).click();
    await expect(page.getByLabel("Indian Mobile Number")).toHaveValue("+919820000001");
    await page.getByRole("button", { name: "Send OTP" }).click();
    await expect(page.getByLabel("6-Digit Verification Code")).toBeVisible();
    await page.getByLabel("6-Digit Verification Code").fill("123456");
    await page.getByRole("button", { name: /Verify & Continue/i }).click();

    await page.waitForURL("**/admin");
    await expect(page.getByRole("heading", { name: /GroupDrive Operations & Trust Control/i })).toBeVisible();

    await page.getByRole("tab", { name: /Inquiries/i }).click();
    await expect(page.getByText(ticketCode)).toBeVisible();
    await expect(page.getByText("Priya Nair")).toBeVisible();
    await page.getByRole("button", { name: "Resolve" }).first().click();

    await page.getByRole("tab", { name: /Waitlist/i }).click();
    await expect(page.getByText("an***@example.in")).toBeVisible();

    const csvResp = await page.evaluate(async () => {
      const res = await fetch("/api/admin/export?entity=pools");
      return { status: res.status, text: await res.text() };
    });
    expect(csvResp.status).toBe(200);
    expect(csvResp.text).toContain("mumbai-tata-nexon-dec");
    expect(csvResp.text).not.toContain("+91");
  });
});
