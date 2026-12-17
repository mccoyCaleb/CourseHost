import { createTransport } from "nodemailer";

type SmtpConfig = {
  host: string;
  port: number;
  secure: boolean;
  from: string;
  user?: string;
  password?: string;
};

type SmtpConfigResult = { config: SmtpConfig } | { error: string };

function readSmtpConfig(): SmtpConfigResult {
  const { SMTP_HOST, SMTP_PORT, SMTP_FROM, SMTP_USER, SMTP_PASSWORD, SMTP_SECURE } =
    process.env;

  if (!SMTP_HOST?.trim() || !SMTP_PORT || !SMTP_FROM?.trim()) {
    return {
      error: "SMTP_HOST, SMTP_PORT, and SMTP_FROM must be configured to send verification emails.",
    };
  }

  const port = Number(SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { error: "SMTP_PORT must be a valid port number between 1 and 65535." };
  }
  if (Boolean(SMTP_USER) !== Boolean(SMTP_PASSWORD)) {
    return {
      error: "SMTP_USER and SMTP_PASSWORD must either both be set or both be empty.",
    };
  }

  const secureValue = SMTP_SECURE?.toLowerCase();
  if (secureValue && secureValue !== "true" && secureValue !== "false") {
    return { error: "SMTP_SECURE must be either true or false." };
  }

  return {
    config: {
      host: SMTP_HOST.trim(),
      port,
      secure: secureValue ? secureValue === "true" : port === 465,
      from: SMTP_FROM.trim(),
      ...(SMTP_USER && SMTP_PASSWORD
        ? { user: SMTP_USER, password: SMTP_PASSWORD }
        : {}),
    },
  };
}

export function hasSmtpConfiguration() {
  return "config" in readSmtpConfig();
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

export async function sendVerificationEmail(
  user: { name: string; email: string },
  url: string,
) {
  const result = readSmtpConfig();
  if ("error" in result) {
    throw new Error(result.error);
  }

  const { config } = result;
  const verificationUrl = new URL(url);
  const name = user.name || "there";
  const transport = createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    ...(config.user && config.password
      ? { auth: { user: config.user, pass: config.password } }
      : {}),
  });

  await transport.sendMail({
    from: config.from,
    to: user.email,
    subject: "Verify your MyWebHoster email",
    text: `Hi ${name},\n\nVerify your email address to finish creating your MyWebHoster account:\n${verificationUrl.href}\n\nThis link expires in one hour. If you did not create an account, you can ignore this message.`,
    html: `<p>Hi ${escapeHtml(name)},</p><p>Verify your email address to finish creating your MyWebHoster account:</p><p><a href="${escapeHtml(verificationUrl.href)}">Verify email address</a></p><p>This link expires in one hour. If you did not create an account, you can ignore this message.</p>`,
  });
}
