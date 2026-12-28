import { expect, test, type Page } from "@playwright/test";
import { newEmail, signIn } from "./helpers";

const LOCATION = "39.4826N 87.3239W";

/** A large, detailed photo with a location hidden in it, like a phone takes. */
async function phonePhoto(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 4000;
    canvas.height = 3000;
    const context = canvas.getContext("2d")!;
    for (let i = 0; i < 20_000; i++) {
      context.fillStyle = `hsl(${Math.random() * 360} 80% 50%)`;
      context.fillRect(Math.random() * 4000, Math.random() * 3000, 60, 60);
    }
    return canvas.toDataURL("image/jpeg", 0.95).split(",")[1];
  });
  const jpeg = Buffer.from(base64, "base64");

  // Phones store details in an EXIF block right after the first two bytes.
  const details = Buffer.from(`Exif\0\0${LOCATION}`);
  const header = Buffer.from([0xff, 0xe1, 0, details.length + 2]);
  return {
    name: "phone.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.concat([jpeg.subarray(0, 2), header, details, jpeg.subarray(2)]),
  };
}

async function postItem(page: Page, title: string, photoCount = 1) {
  await page.goto("/listings/new");
  const photo = await phonePhoto(page);
  await page.getByLabel("Add photos").setInputFiles(Array(photoCount).fill(photo));
  // Posting has to wait until every photo is ready.
  await expect(page.getByRole("button", { name: "Post item" })).toBeDisabled();
  await expect(page.getByAltText(`Photo ${photoCount}`)).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Description").fill("Works well. Pick up at Speed Hall.");
  await page.getByLabel("Price").fill("12.50");
  await page.getByLabel("Category").selectOption("Appliances");
  await page.getByLabel("Condition").selectOption("Like new");
  await page.getByLabel("Tags").fill("Dorm, mini  fridge, dorm");
  await page.getByRole("button", { name: "Post item" }).click();
  await expect(page).toHaveURL("/my-listings");
}

test("a seller posts, edits, sells and deletes an item", async ({ page }) => {
  await signIn(page, newEmail());
  await postItem(page, "Mini fridge", 5);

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
  await postItem(page, "Lamp");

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
  await postItem(page, "Bike");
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
