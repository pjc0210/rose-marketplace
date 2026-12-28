import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";

const MAILPIT = "http://127.0.0.1:54324";

/** A word no other listing contains, so tests don't see each other's items. */
export const uniqueWord = () => `item${crypto.randomUUID().slice(0, 8)}`;

/** For changes the website doesn't allow. This runs on the local database. */
export function runSql(sql: string) {
  execFileSync("npx", ["supabase", "db", "query", sql], { stdio: "pipe" });
}

export const newEmail = () => `test-${crypto.randomUUID()}@rose-hulman.edu`;

/** Local emails are never sent. Mailpit catches them. */
export async function readCode(email: string) {
  let code: string | undefined;
  await expect(async () => {
    const search = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
    ).then((r) => r.json());
    const message = await fetch(
      `${MAILPIT}/api/v1/message/${search.messages[0].ID}`,
    ).then((r) => r.json());
    code = message.Text.match(/\b\d{6}\b/)?.[0];
    expect(code).toBeTruthy();
  }).toPass({ timeout: 10_000 });
  return code!;
}

export async function requestCode(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Rose-Hulman email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
}

export async function signIn(page: Page, email: string) {
  await requestCode(page, email);
  await page.getByLabel("Code").fill(await readCode(email));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Listings" })).toBeVisible();
}

export const LOCATION = "39.4826N 87.3239W";

/** A large, detailed photo with a location hidden in it, like a phone takes. */
export async function phonePhoto(page: Page) {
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

type Item = {
  title: string;
  photos?: number;
  price?: string;
  category?: string;
  tags?: string;
};

export async function postItem(page: Page, item: Item) {
  const { title, photos = 1, price = "12.50" } = item;
  await page.goto("/listings/new");
  const photo = await phonePhoto(page);
  await page.getByLabel("Add photos").setInputFiles(Array(photos).fill(photo));
  // Posting has to wait until every photo is ready.
  await expect(page.getByRole("button", { name: "Post item" })).toBeDisabled();
  await expect(page.getByAltText(`Photo ${photos}`)).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Description").fill("Works well. Pick up at Speed Hall.");
  await page.getByLabel("Price").fill(price);
  await page.getByLabel("Category").selectOption(item.category ?? "Appliances");
  await page.getByLabel("Condition").selectOption("Like new");
  await page.getByLabel("Tags").fill(item.tags ?? "Dorm, mini  fridge, dorm");
  await page.getByRole("button", { name: "Post item" }).click();
  await expect(page).toHaveURL("/my-listings");
}
