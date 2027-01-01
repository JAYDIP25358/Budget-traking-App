import { expect, test } from "@playwright/test";

test("smoke: register, log entry by text, edit, delete with undo, export CSV, and log out", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const uniqueEmail = `e2e-${Date.now()}@gmail.com`;

  await page.goto("/login");

  // Switch desktop sliding container to Sign Up panel
  await page.locator("#signUp").click();

  const signUpContainer = page.locator(".auth-sign-up-container");
  await signUpContainer.getByLabel("Full Name").fill("Smoke Tester");

  const emailInput = signUpContainer.getByLabel("Email");
  await emailInput.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData("text/plain", "other@yahoo.com");
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: dt,
        bubbles: true,
        cancelable: true,
      })
    );
  });
  await expect(emailInput).toHaveValue("");
  await expect(signUpContainer.getByRole("alert")).toContainText("@gmail.com");

  await emailInput.fill(uniqueEmail);
  await signUpContainer.getByLabel("Password").fill("SmokeTest123!");
  await signUpContainer.getByRole("button", { name: "Sign Up" }).click();

  // Redirects to authenticated overview dashboard
  await page.waitForURL(/\/overview$/);
  await expect(page.getByText("Auto-Sorted Ledger")).toBeVisible();

  // Log an entry using natural language command bar
  const commandInput = page.getByPlaceholder(/Click here to send a message/i);
  await commandInput.fill("Spent 250 on lunch");
  await page.getByRole("button", { name: "Send Message" }).click();

  // Review parsed draft card appears and Confirm & Save logs it into the ledger
  await expect(page.getByText(/Review Parsed Entries/i)).toBeVisible();
  await page.getByRole("button", { name: /Confirm & Save/i }).click();

  const ledgerTable = page.locator("table");
  await expect(ledgerTable.getByText("Lunch")).toBeVisible();

  // Edit the entry
  await page.getByRole("button", { name: "Edit Lunch" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Description").fill("Team Lunch");
  await page.getByLabel(/Amount/i).fill("320");
  await page.getByRole("button", { name: "Save Changes" }).click();

  await expect(ledgerTable.getByText("Team Lunch")).toBeVisible();

  // Delete the entry and restore via Undo toast
  await page.getByRole("button", { name: "Delete Team Lunch" }).click();
  await expect(ledgerTable.getByText("Team Lunch")).toBeHidden();

  const undoBanner = page.getByRole("status").filter({ hasText: /Deleted/i });
  await expect(undoBanner).toBeVisible();
  await undoBanner.getByRole("button", { name: "Undo" }).click();

  await expect(ledgerTable.getByText("Team Lunch")).toBeVisible();

  // Reloading when idle/saved logs the user out and requires fresh sign-in
  await page.reload();
  await expect(page.locator("#signIn")).toBeVisible();

  const signInContainer = page.locator(".auth-sign-in-container");
  await signInContainer.getByLabel("Email").fill(uniqueEmail);
  await signInContainer.getByLabel("Password").fill("SmokeTest123!");
  await signInContainer.getByRole("button", { name: "Sign In" }).click();

  await page.waitForURL(/\/overview$/);
  await expect(ledgerTable.getByText("Team Lunch")).toBeVisible();

  // Export CSV and verify a .csv download is triggered
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^pulseledger-.*\.csv$/);

  // Log out cleanly
  await page
    .getByTestId("desktop-sidebar")
    .getByRole("button", { name: "Sign Out" })
    .click();

  await expect(page.locator("#signIn")).toBeVisible();
});
