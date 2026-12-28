import { expect, test } from "@playwright/test";
import { LOCATION, newEmail, phonePhoto, postItem, signIn } from "./helpers";

test("a seller posts, edits, sells and deletes an item", async ({ page }) => {
  await signIn(page, newEmail());
  await postItem(page, { title: "Mini fridge", photos: 5 });

  const row = page.getByRole("listitem").filter({ hasText: "Mini fridge" });
  await expect(row).toContainText("$12.50");
  await expect(row).toContainText("For sale");

  await row.getByRole("button", { name: "Enlarge Photo of Mini fridge" }).click();
  const enlarged = page.getByRole("dialog");
  await expect(enlarged.getByRole("img")).toBeVisible();
  expect((await enlarged.boundingBox())!.width).toBe(page.viewportSize()!.width);
  await enlarged.getByRole("button", { name: "Close" }).click();
  await expect(enlarged).toBeHidden();

  await row.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByLabel("Tags")).toHaveValue(/^(dorm, mini fridge|mini fridge, dorm)$/);
  await expect(page.getByAltText("Photo 5")).toBeVisible();
  await expect(page.getByLabel("Add photos")).toHaveCount(0);
  await page.getByRole("button", { name: "Enlarge Photo 5" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  const removedPhoto = await page.getByAltText("Photo 1").getAttribute("src");
  await page.getByRole("button", { name: "Remove photo 1" }).click();
  await page.getByLabel("Title").fill("Small fridge");
  await page.getByLabel("Price").fill("0");
  await page.getByRole("button", { name: "Save changes" }).click();

  const edited = page.getByRole("listitem").filter({ hasText: "Small fridge" });
  await expect(edited).toContainText("Free");
  await expect(page.getByText("Mini fridge")).toHaveCount(0);
  expect((await page.request.get(removedPhoto!)).ok()).toBe(false);

  await edited.getByRole("button", { name: "Mark as pending" }).click();
  await expect(edited).toContainText("Sale pending");
  await edited.getByRole("button", { name: "Mark as sold" }).click();
  await expect(edited).toContainText("Sold");
  await edited.getByRole("button", { name: "Mark as available" }).click();
  await expect(edited).toContainText("For sale");

  const cover = await edited.locator("img").getAttribute("src");
  expect((await page.request.get(cover!)).ok()).toBe(true);
  page.once("dialog", (dialog) => dialog.dismiss());
  await edited.getByRole("button", { name: "Delete" }).click();
  await expect(edited).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await edited.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("You haven't posted anything yet.")).toBeVisible();
  expect((await page.request.get(cover!)).ok()).toBe(false);
});

test("photos are shrunk and lose their location", async ({ page }) => {
  await signIn(page, newEmail());
  expect((await phonePhoto(page)).buffer.includes(LOCATION)).toBe(true);
  await postItem(page, { title: "Lamp" });

  const cover = page.getByRole("listitem").filter({ hasText: "Lamp" }).locator("img");
  const response = await page.request.get((await cover.getAttribute("src"))!);
  const stored = await response.body();
  expect(stored.includes(LOCATION)).toBe(false);
  expect(stored.length).toBeLessThan(750_000);
  await expect
    .poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeLessThanOrEqual(1600);
});

test("a mistake shows an error and keeps what was typed", async ({ page }) => {
  await signIn(page, newEmail());
  await page.goto("/listings/new");
  await page.getByLabel("Title").fill("Desk");
  await page.getByLabel("Description").fill("Solid");
  await page.getByLabel("Price").fill("lots");
  await page.getByLabel("Category").selectOption("Furniture");
  await page.getByLabel("Condition").selectOption("Good");
  await page.getByLabel("Tags").fill("desk");
  await page.getByRole("button", { name: "Post item" }).click();
  await expect(page.getByText("Enter a price from 0")).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Desk");

  await page.getByLabel("Price").fill("20");
  await page.getByRole("button", { name: "Post item" }).click();
  await expect(page.getByText("Add 1 to 5 photos.", { exact: true })).toBeVisible();
});

test("other students can't open someone's edit page", async ({ page, browser }) => {
  await signIn(page, newEmail());
  await postItem(page, { title: "Bike" });
  const editPage = await page.getByRole("link", { name: "Edit" }).getAttribute("href");

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, newEmail());
  await otherPage.goto(editPage!);
  await expect(otherPage.getByText("This page could not be found.")).toBeVisible();
  await otherPage.goto("/my-listings");
  await expect(otherPage.getByText("Bike")).toHaveCount(0);
  await other.close();
});
