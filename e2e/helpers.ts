import { expect } from "@playwright/test";

const MAILPIT = "http://127.0.0.1:54324";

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
