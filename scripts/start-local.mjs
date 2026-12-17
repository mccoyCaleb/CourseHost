import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";

const projectDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envFiles = [
  ".env.development.local",
  ".env.local",
  ".env.development",
  ".env",
];
const inheritedEnvKeys = new Set(Object.keys(process.env));

for (const file of [...envFiles].reverse()) {
  const filePath = resolve(projectDirectory, file);
  if (!existsSync(filePath)) continue;

  const values = parse(readFileSync(filePath));
  for (const [key, value] of Object.entries(values)) {
    if (!inheritedEnvKeys.has(key)) process.env[key] = value;
  }
}

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("PORT must be a number between 1 and 65535.");
  process.exit(1);
}

if (!process.env.BETTER_AUTH_SECRET) {
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("base64url");
  const envFile = existsSync(resolve(projectDirectory, ".env.development.local"))
    ? ".env.development.local"
    : ".env.local";
  const envPath = resolve(projectDirectory, envFile);
  const currentContents = existsSync(envPath)
    ? readFileSync(envPath, "utf8")
    : "";
  const needsNewline = currentContents.length > 0 && !currentContents.endsWith("\n");

  appendFileSync(
    envPath,
    `${needsNewline ? "\n" : ""}BETTER_AUTH_SECRET=${process.env.BETTER_AUTH_SECRET}\n`,
    { mode: 0o600 },
  );
  console.log(`Created a private local auth secret in ${envFile}.`);
}

if (Buffer.byteLength(process.env.BETTER_AUTH_SECRET, "utf8") < 32) {
  console.error(
    "BETTER_AUTH_SECRET must be at least 32 bytes. Update it in your local environment file and restart.",
  );
  process.exit(1);
}

const isConfigured = (...values) => values.every((value) => Boolean(value?.trim()));
const smtpReady =
  isConfigured(process.env.SMTP_HOST, process.env.SMTP_PORT, process.env.SMTP_FROM) &&
  Number.isInteger(Number(process.env.SMTP_PORT)) &&
  Number(process.env.SMTP_PORT) >= 1 &&
  Number(process.env.SMTP_PORT) <= 65535 &&
  Boolean(process.env.SMTP_USER) === Boolean(process.env.SMTP_PASSWORD);
const googleReady = isConfigured(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
);
if (!smtpReady) {
  console.warn(
    "Email/password signup is disabled until SMTP is configured. Add SMTP_HOST, SMTP_PORT, and SMTP_FROM to .env.local (or .env).",
  );
}
if (!googleReady) {
  console.warn(
    "Google sign-in is disabled until an OAuth app is registered and its client ID and secret are added to .env.local.",
  );
}

const tsxCli = resolve(projectDirectory, "node_modules/tsx/dist/cli.mjs");
const prismaCli = resolve(projectDirectory, "node_modules/prisma/build/index.js");
let child;

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill(signal);
    }
  });
}

function runLocalServer() {
  child = spawn(
    process.execPath,
    [tsxCli, "server.ts"],
    {
      cwd: projectDirectory,
      env: process.env,
      stdio: "inherit",
      windowsHide: true,
    },
  );
  child.on("error", (error) => {
    console.error("Could not start the local Express server.", error);
    process.exitCode = 1;
  });
  child.on("close", (code, signal) => {
    process.exitCode = signal ? 1 : (code ?? 1);
  });
}

function runPrismaCommand(args, errorMessage, onSuccess) {
  child = spawn(process.execPath, [prismaCli, ...args], {
    cwd: projectDirectory,
    env: process.env,
    stdio: "inherit",
    windowsHide: true,
  });
  child.on("error", (error) => {
    console.error(errorMessage, error);
    process.exitCode = 1;
  });
  child.on("close", (code, signal) => {
    if (signal || code !== 0) {
      process.exitCode = signal ? 1 : (code ?? 1);
      return;
    }
    onSuccess();
  });
}

console.log("Generating the Prisma client...");
runPrismaCommand(
  ["generate"],
  "Could not generate the Prisma client.",
  () => {
    console.log("Checking the local database migrations...");
    runPrismaCommand(
      ["migrate", "deploy"],
      "Could not apply local database migrations.",
      runLocalServer,
    );
  },
);
