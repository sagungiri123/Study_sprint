import { readFile, writeFile, access } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
for (const [from, to] of [
  ["apps/api/.env.example", "apps/api/.env"],
  ["apps/web/.env.example", "apps/web/.env.local"],
]) {
  const dest = path.join(root, to);
  try {
    await access(dest);
    console.log(`Kept existing ${to}`);
    continue;
  } catch {}
  let text = await readFile(path.join(root, from), "utf8");
  text = text.replace(
    "GENERATE_WITH_NPM_RUN_SETUP",
    randomBytes(48).toString("base64url"),
  );
  await writeFile(dest, text, { mode: 0o600 });
  console.log(`Created ${to}`);
}
console.log(
  "Add your MongoDB, Google and Cloudinary settings to apps/api/.env, then run npm run setup:check. No secret values were printed.",
);
