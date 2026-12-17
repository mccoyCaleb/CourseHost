import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { hasSmtpConfiguration, sendVerificationEmail } from "./email";
import { prisma } from "./prisma";

const secret = process.env.BETTER_AUTH_SECRET;

if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
  throw new Error(
    "BETTER_AUTH_SECRET must be set to a random secret of at least 32 bytes. See README.md.",
  );
}

function getOAuthCredentials(
  provider: string,
  clientId: string | undefined,
  clientSecret: string | undefined,
) {
  if (Boolean(clientId) !== Boolean(clientSecret)) {
    throw new Error(
      `${provider} OAuth requires both its client ID and client secret. See README.md.`,
    );
  }

  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

const googleCredentials = getOAuthCredentials(
  "Google",
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
);
const baseURL = (
  process.env.BETTER_AUTH_URL ??
  process.env.PUBLIC_SITE_URL ??
  "http://localhost:3000"
).replace(/\/+$/, "");

export const auth = betterAuth({
  appName: "MyWebHoster",
  baseURL,
  secret,
  trustedOrigins: [baseURL],
  database: prismaAdapter(prisma, {
    provider: "sqlite",
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: !hasSmtpConfiguration(),
    minPasswordLength: 12,
    maxPasswordLength: 128,
    requireEmailVerification: true,
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationEmail(user, url);
    },
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60,
  },
  socialProviders: {
    ...(googleCredentials ? { google: googleCredentials } : {}),
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": {
        window: 60,
        max: 5,
      },
      "/sign-up/email": {
        window: 60,
        max: 3,
      },
      "/send-verification-email": {
        window: 300,
        max: 3,
      },
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },
});
