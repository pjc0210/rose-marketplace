import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { newEmail, postItem, signIn } from "./helpers";

/** A word no other listing contains, so tests don't see each other's items. */
const uniqueWord = () => `item${crypto.randomUUID().slice(0, 8)}`;

async function expectResults(page: Page, address: string, titles: string[]) {
  await page.goto(address);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(titles);
}

test("a buyer finds an item and contacts the seller", async ({ page, browser, baseURL }) => {
  const word = uniqueWord();
  const title = `Desk & chair ${word}`;
  const sellerEmail = newEmail();
  await signIn(page, sellerEmail);
  await postItem(page, { title, photos: 2, price: "20", category: "Furniture", tags: "study" });

  const buyer = await (await browser.newContext()).newPage();
  await signIn(buyer, newEmail());
  await buyer.getByLabel("Search").fill(`${word} desk`);
  await buyer.getByRole("button", { name: "Search" }).click();
  await expect(buyer.getByRole("heading", { level: 2 })).toHaveText([title]);
  await buyer.getByRole("link", { name: title }).click();

  await expect(buyer.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(buyer.getByText("$20")).toBeVisible();
  await expect(buyer.getByText(sellerEmail)).toBeVisible();
  await buyer.getByRole("button", { name: `Enlarge Photo 2 of ${title}` }).click();
  await expect(buyer.getByRole("dialog").getByRole("img")).toBeVisible();
  await buyer.keyboard.press("Escape");

  await buyer.getByText("I'm interested", { exact: true }).click();
  const listingUrl = baseURL + new URL(buyer.url()).pathname;
  const email = new URL(
    (await buyer.getByRole("link", { name: "Open in email" }).getAttribute("href"))!,
  );
  expect(email.protocol + email.pathname).toBe(`mailto:${sellerEmail}`);
  expect(email.searchParams.get("subject")).toBe(`Rose Marketplace: ${title}`);
  expect(email.searchParams.get("body")).toContain(`"${title}" ($20)`);
  expect(email.searchParams.get("body")).toContain(listingUrl);
  const teams = new URL(
    (await buyer.getByRole("link", { name: "Open in Teams" }).getAttribute("href"))!,
  );
  expect(teams.origin + teams.pathname).toBe("https://teams.microsoft.com/l/chat/0/0");
  expect(teams.searchParams.get("users")).toBe(sellerEmail);
  expect(teams.searchParams.get("message")).toContain(listingUrl);

  // The seller sees the same page without the contact button.
  await page.goto(buyer.url());
  await expect(page.getByText("This is your listing.")).toBeVisible();
  await expect(page.getByText("I'm interested", { exact: true })).toHaveCount(0);
  await buyer.context().close();
});

test("filters narrow the results", async ({ page }) => {
  const word = uniqueWord();
  const [lamp, sofa] = [`Lamp ${word}`, `Sofa ${word}`];
  await signIn(page, newEmail());
  await postItem(page, { title: lamp, price: "0", category: "Decor", tags: `${word}a, both` });
  await postItem(page, { title: sofa, price: "80.50", category: "Furniture", tags: `${word}b` });

  const search = `/?keyword=${word}`;
  await expectResults(page, search, [sofa, lamp]);
  await expectResults(page, `/?keyword=${word.slice(0, -1)}`, [sofa, lamp]);
  await expectResults(page, `${search}+speed+hall`, [sofa, lamp]);
  await expectResults(page, `${search}+missing`, []);
  await expectResults(page, `${search}&category=decor`, [lamp]);
  await expectResults(page, `${search}&tags=${word}b`, [sofa]);
  await expectResults(page, `/?tags=${word}a,${word}b`, [sofa, lamp]);
  await expectResults(page, `${search}&max=0`, [lamp]);
  await expectResults(page, `${search}&min=80.50`, [sofa]);
  await expectResults(page, `${search}&min=1&max=80`, []);
  // Nonsense in the address is ignored instead of breaking the page.
  await expectResults(page, `${search}%25,)("&category=x&min=x&page=x`, [sofa, lamp]);

  // The form itself.
  await page.goto(search);
  await page.getByText("Filters", { exact: true }).click();
  await page.getByLabel("Category").selectOption("Furniture");
  await page.getByLabel("Highest price").fill("100");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([sofa]);
  await expect(page.getByText("Filters (2 on)")).toBeVisible();
  await expect(page.getByLabel("Category")).toHaveValue("furniture");
});

test("sold and expired items stay out of the feed", async ({ page }) => {
  const word = uniqueWord();
  const title = `Rug ${word}`;
  await signIn(page, newEmail());
  await postItem(page, { title });
  const search = `/?keyword=${word}`;

  await page.getByRole("button", { name: "Mark as pending" }).click();
  await expect(page.getByText("Sale pending")).toBeVisible();
  await expectResults(page, search, [title]);
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();

  await page.goto("/my-listings");
  await page.getByRole("button", { name: "Mark as sold" }).click();
  await expect(page.getByText("Sold", { exact: true })).toBeVisible();
  await expectResults(page, search, []);
  await expectResults(page, `${search}&sold=yes`, [title]);

  // Only the database can make a listing old. This changes the local one.
  execFileSync("npx", [
    "supabase",
    "db",
    "query",
    `update public.listings set expires_at = now() where title = '${title}'`,
  ]);
  await expectResults(page, `${search}&sold=yes`, []);
});
