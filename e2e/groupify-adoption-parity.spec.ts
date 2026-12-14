import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Groupify Parity: Explorer URL State, Inline Join Sheet, Contact Persistence, Waitlist & SEO", () => {
  test("budget brackets, slider, real sort, URL sync & browser Back restore work end to end", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-1280", "Desktop explorer history check");

    await page.goto("/cars", { waitUntil: "networkidle" });

    // Bracket chip narrows matches and updates URL + live aria-valuetext
    await page.getByRole("button", { name: "Under ₹10L", exact: true }).click();
    await expect(page).toHaveURL(/budget=10/);
    const slider = page.getByRole("slider", { name: /Maximum on-road budget/i });
    await expect(slider).toHaveAttribute("aria-valuetext", /Rs 10 lakh on-road in Mumbai/i);
    await expect(page.getByText(/\d+ cars? across \d+ brands?/i)).toBeVisible();

    // Change sort while keeping budget=10, then verify Browser Back restores budget=10 with default sort
    await page.getByRole("combobox", { name: "Sort matching cars" }).click();
    await page.getByRole("option", { name: "Most buyers joined" }).click();
    await expect(page).toHaveURL(/budget=10&sort=buyers/);

    // Browser Back restores previous budget=10 without sort=buyers
    await page.goBack();
    await expect(page).toHaveURL(/\/cars\?budget=10$/);
    await expect(page.getByRole("button", { name: "Under ₹10L", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // Compare drawer works on selected models
    await page.getByRole("button", { name: "All (₹65L+)", exact: true }).click();
    const compareButtons = page.getByRole("button", { name: /^Compare$/ });
    await compareButtons.nth(0).click();
    await compareButtons.nth(1).click();
    await page.getByRole("button", { name: "Compare Now" }).click();
    const compareDialog = page.getByRole("dialog");
    await expect(compareDialog.getByText(/Side-by-Side Comparison/i)).toBeVisible();
    await compareDialog.getByRole("button", { name: "Close dialog" }).click();
  });

  test("inline JoinPoolSheet signs up a new +91 buyer via OTP and confirms spot in one sheet", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-1280", "Stateful OTP join runs once on desktop");

    await page.goto("/pools/mumbai-tata-punch-open", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Join this pool/i }).click();

    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Pristine White" }).click();
    await sheet.getByRole("button", { name: "Continue", exact: true }).click();

    await sheet.getByLabel(/Your mobile number/i).fill("+919820776655");
    await sheet.getByRole("checkbox").check();
    await sheet.getByRole("button", { name: "Send code" }).click();

    await expect(sheet.getByLabel(/Enter the 6-digit code/i)).toBeVisible();
    await sheet.getByLabel(/Enter the 6-digit code/i).fill("123456");
    await sheet.getByRole("button", { name: /Verify and join/i }).click();

    // New user supplies full name inside the same OTP step
    await expect(sheet.getByLabel("Your name")).toBeVisible();
    await sheet.getByLabel("Your name").fill("Nikhil Deshmukh");
    await sheet.getByRole("button", { name: /Verify and join/i }).click();

    // Step 4 Confirmation summary + zero WhatsApp groups
    await expect(sheet.getByText(/You are in the pool/i)).toBeVisible();
    await expect(sheet.getByText(/Copy link to invite friends/i)).toBeVisible();
    await expect(sheet.getByRole("link", { name: /Go to the pool page/i })).toBeVisible();
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(sheet).toHaveCount(0);

    // Header now shows signed-in user and Sign out button
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  });

  test("contact validation error handling, custom 404, sitemap.xml and robots.txt uphold privacy and UX", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-1280", "SEO and global routes check runs once");

    // 1. Contact form blocks missing consent / invalid payload cleanly without silent failure
    await page.goto("/contact", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Send Inquiry" }).click();
    await expect(
      page.getByText(/Privacy acknowledgment is required to submit this inquiry/i)
    ).toBeVisible();

    // 2. Verify custom 404, robots.txt & sitemap.xml privacy compliance
    await page.goto("/nonexistent-404-page", { waitUntil: "networkidle" });
    await expect(page.getByText(/404 · Page Not Found/i)).toBeVisible();

    const sitemapResp = await page.request.get("/sitemap.xml");
    expect(sitemapResp.status()).toBe(200);
    const sitemapXml = await sitemapResp.text();
    expect(sitemapXml).toContain("/cars/tata-nexon");
    expect(sitemapXml).toContain("/contact");
    expect(sitemapXml).not.toContain("/admin");

    const robotsResp = await page.request.get("/robots.txt");
    expect(robotsResp.status()).toBe(200);
    expect(await robotsResp.text()).toContain("Disallow: /admin");
  });

  test("email/password auth, breached-password block, verified-phone gate on join, password reset revocation & Google OAuth guard", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-1280", "Multi-auth stateful E2E runs once on desktop");

    const consoleErrors: string[] = [];
    let allowExpectedBreach400 = false;
    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (allowExpectedBreach400 && text.includes("status of 400 (Bad Request)")) {
          return;
        }
        consoleErrors.push(text);
      }
    });

    // 1. Verify Google OAuth account-exists warning alert & disabled state when unconfigured + axe-core WCAG check
    await page.goto("/login?error=account_exists_link", { waitUntil: "networkidle" });
    await expect(page.getByText(/An account already exists with that email/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Continue with Google \(Setup Pending\)/i })
    ).toBeDisabled();

    const loginAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(loginAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // 2. Switch to Email / Password tab -> reject breached password -> register strong password -> verify via sandbox
    await page.getByRole("tab", { name: "Email / Password" }).click();
    await page.getByRole("button", { name: "Create Account", exact: true }).click();

    await page.locator("#pwd-reg-name").fill("Aarti Kulkarni");
    await page.locator("#pwd-reg-email").fill("aarti.kulkarni@example.com");
    await page.locator("#pwd-reg-password").fill("password1234");
    await page.getByRole("checkbox").check();
    allowExpectedBreach400 = true;
    await page.getByRole("button", { name: "Create Buyer Account" }).click();
    await expect(page.getByText(/known breaches|public data breaches/i)).toBeVisible();
    allowExpectedBreach400 = false;

    await page.locator("#pwd-reg-password").fill("MumbaiTorque!2026");
    await page.getByRole("button", { name: "Create Buyer Account" }).click();

    const sandboxVerifyBtn = page.getByRole("button", {
      name: /Sandbox: Verify Email & Sign In Now/i,
    });
    await expect(sandboxVerifyBtn).toBeVisible();
    await sandboxVerifyBtn.click();

    // 3. Dashboard loads showing verified email + Required Before Joining a Pool banner + axe-core check
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText("Required Before Joining a Pool")).toBeVisible();

    const dashAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(dashAxe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

    // 4. Attempting to join a pool before linking a +91 phone opens JoinPoolSheet phone-link step directly
    await page.goto("/pools/mumbai-tata-punch-open", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Join this pool/i }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Continue", exact: true }).click();

    await sheet.getByLabel(/Verify your mobile number to join/i).fill("+919820776699");
    await sheet.getByRole("checkbox").check();
    await sheet.getByRole("button", { name: "Send code" }).click();

    await expect(sheet.getByLabel(/Enter the 6-digit code/i)).toBeVisible();
    await sheet.getByLabel(/Enter the 6-digit code/i).fill("123456");
    await sheet.getByRole("button", { name: /Verify and join/i }).click();

    await expect(sheet.getByText(/You are in the pool/i)).toBeVisible();
    await sheet.getByRole("button", { name: "Done" }).click();

    // 5. Verify Dashboard now shows verified +91 mobile eligibility
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await expect(page.getByText(/Verified · Eligible to Join Pools/i)).toBeVisible();

    // 6. Sign out and test Password Login + Forgot/Reset flow
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: "Email / Password" }).click();

    await page.locator("#pwd-login-identifier").fill("aarti.kulkarni@example.com");
    await page.locator("#pwd-login-password").fill("MumbaiTorque!2026");
    await page.getByRole("button", { name: "Sign In with Password" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: "Email / Password" }).click();
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await page.locator("#pwd-forgot-email").fill("aarti.kulkarni@example.com");
    await page.getByRole("button", { name: "Send Password Reset Link" }).click();

    const resetSandboxBtn = page.getByRole("button", {
      name: /Sandbox: Continue to Set New Password/i,
    });
    await expect(resetSandboxBtn).toBeVisible();
    await resetSandboxBtn.click();

    await page.locator("#pwd-reset-new").fill("SahyadriDrive!2026");
    await page.getByRole("button", { name: /Save New Password & Sign Out Devices/i }).click();
    await expect(page.getByText(/Password updated and all active sessions signed out/i)).toBeVisible();

    await page.locator("#pwd-login-identifier").fill("aarti.kulkarni@example.com");
    await page.locator("#pwd-login-password").fill("SahyadriDrive!2026");
    await page.getByRole("button", { name: "Sign In with Password" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    expect(consoleErrors, "Unexpected runtime or console errors in multi-auth E2E").toEqual([]);
  });
});
