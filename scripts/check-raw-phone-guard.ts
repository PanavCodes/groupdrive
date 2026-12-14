import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");
const SCAN_DIRS = [path.join(ROOT, "apps/web")];

const ALLOWED_PATH_FRAGMENTS = [
  `${path.sep}lib${path.sep}privacy${path.sep}`,
  `${path.sep}lib${path.sep}auth${path.sep}`,
  `${path.sep}lib${path.sep}validators${path.sep}`,
  `${path.sep}node_modules${path.sep}`,
  `${path.sep}.next${path.sep}`,
  ".test.",
];

const FORBIDDEN_PATTERNS = [
  /\bdecryptPhoneCiphertext\s*\(/,
  /\busers\.phone\b(?!Encrypted|Hmac)/,
  /\.select\([^)]*\bphone\b\s*:/,
  /\bpasswordHash\b/,
  /\bauthCredentials\b/,
];

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function main(): void {
  const violations: string[] = [];
  for (const scanDir of SCAN_DIRS) {
    for (const file of walkFiles(scanDir)) {
      if (ALLOWED_PATH_FRAGMENTS.some((frag) => file.includes(frag))) continue;
      const isSchemaFile = file.endsWith(`${path.sep}lib${path.sep}db${path.sep}schema.ts`);
      const content = fs.readFileSync(file, "utf8");
      for (const pattern of FORBIDDEN_PATTERNS) {
        if (pattern.test(content)) {
          const isCredential =
            pattern.source.includes("passwordHash") || pattern.source.includes("authCredentials");
          if (isSchemaFile && isCredential) continue;
          const kind = isCredential ? "protected credential pattern" : "forbidden raw phone pattern";
          violations.push(`${path.relative(ROOT, file)} matched ${kind} ${pattern.source}`);
        }
      }
    }
  }

  if (violations.length > 0) {
    console.error("Raw phone privacy guard failed:\n" + violations.join("\n"));
    process.exit(1);
  }
  console.log("Raw phone privacy guard passed (no direct phone decryption/queries outside privacy boundary).");
}

main();
