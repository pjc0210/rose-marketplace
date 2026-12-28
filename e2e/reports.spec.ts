import { expect, test, type Browser, type Locator } from "@playwright/test";
import { newEmail, postItem, runSql, signIn, uniqueWord } from "./helpers";

async function newStudent(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  const email = newEmail();
  await signIn(page, email);
  return { page, email };
}

/** A photo that fails to load is still "visible", so this checks its real size. */
async function expectPhotoLoaded(row: Locator) {
  const photo = row.getByRole("img");
  await photo.scrollIntoViewIfNeeded();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
}

test("reports hide a listing until an admin decides", async ({ browser }) => {
  test.setTimeout(60_000);
  const [seller, first, last, admin] = await Promise.all(
    Array.from({ length: 4 }, () => newStudent(browser)),
  );
  const word = uniqueWord();
  const title = `Fridge ${word}`;
  await postItem(seller.page, { title });
  await seller.page.getByRole("link", { name: title }).click();
  await expect(seller.page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(seller.page.getByText("Report this listing")).toHaveCount(0);
  const listing = seller.page.url();

  // Three other students have reported it already, so the last report is the fifth.
  runSql(
    `insert into auth.users (id, email) select gen_random_uuid(), '${word}-' || n || '@rose-hulman.edu' from generate_series(1, 3) n`,
  );
  runSql(
    `insert into public.reports (listing_id, reporter_id, reason) select '${listing.split("/").pop()}', id, 'Looks like a scam' from public.profiles where email like '${word}-%'`,
  );

  for (const { page } of [first, last]) {
    await page.goto(listing);
    await page.getByText("Report this listing").click();
    await page.getByLabel("What's wrong with it?").fill("Looks like a scam");
    await page.getByRole("button", { name: "Send report" }).click();
    await expect(page.getByText("You reported this listing.")).toBeVisible();
    await page.reload();
    const expected =
      page === first.page ? "You reported this listing." : "This page could not be found.";
    await expect(page.getByText(expected)).toBeVisible();
  }
  await seller.page.goto("/my-listings");
  await expect(seller.page.getByText("Hidden while an admin reviews it")).toBeVisible();

  // Students can't open the admin page.
  await seller.page.goto("/admin/reports");
  await expect(seller.page.getByText("This page could not be found.")).toBeVisible();
  await expect(seller.page.getByRole("link", { name: "Reports" })).toHaveCount(0);

  runSql(`update public.profiles set role = 'admin' where email = '${admin.email}'`);
  await admin.page.goto("/");
  await admin.page.getByRole("link", { name: "Reports" }).click();
  const row = admin.page.getByRole("listitem").filter({
    has: admin.page.getByRole("heading", { name: title }),
  });
  await expect(row.getByText("Looks like a scam")).toHaveCount(5);
  await expect(row).toContainText(first.email);
  await expect(row).toContainText(last.email);
  await expectPhotoLoaded(row);

  await row.getByRole("button", { name: "Remove listing" }).click();
  await expect(row).toContainText("Can be restored until");
  await admin.page.reload();
  await expectPhotoLoaded(row);
  await seller.page.goto("/my-listings");
  await expect(seller.page.getByText("Removed by an admin")).toBeVisible();

  await row.getByRole("button", { name: "Restore" }).click();
  await expect(row).toHaveCount(0);
  await first.page.goto(listing);
  await expect(first.page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  await Promise.all([seller, first, last, admin].map(({ page }) => page.context().close()));
});

test("an admin dismisses a report", async ({ browser }) => {
  test.setTimeout(60_000);
  const [seller, buyer, admin] = await Promise.all(
    Array.from({ length: 3 }, () => newStudent(browser)),
  );
  const title = `Lamp ${uniqueWord()}`;
  await postItem(seller.page, { title });
  await buyer.page.goto(`/?keyword=${title.split(" ")[1]}`);
  await buyer.page.getByRole("link", { name: title }).click();
  await buyer.page.getByText("Report this listing").click();
  await buyer.page.getByLabel("What's wrong with it?").fill("Wrong category");
  await buyer.page.getByRole("button", { name: "Send report" }).click();
  await expect(buyer.page.getByText("You reported this listing.")).toBeVisible();

  runSql(`update public.profiles set role = 'admin' where email = '${admin.email}'`);
  await admin.page.goto("/admin/reports");
  const row = admin.page.getByRole("listitem").filter({
    has: admin.page.getByRole("heading", { name: title }),
  });
  await expect(row).toContainText("Wrong category");
  await row.getByRole("button", { name: "Dismiss" }).click();
  await expect(row).toHaveCount(0);
  await seller.page.goto("/my-listings");
  await expect(seller.page.getByText("For sale")).toBeVisible();

  await Promise.all([seller, buyer, admin].map(({ page }) => page.context().close()));
});
