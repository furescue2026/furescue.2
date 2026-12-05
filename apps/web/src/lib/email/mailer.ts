import nodemailer, { type Transporter } from "nodemailer";

let transporter: Transporter | null = null;

function smtpConfig() {
  const user = process.env.GMAIL_ACCOUNT?.trim();
  // Google shows App Passwords grouped in fours; SMTP expects them unspaced.
  const pass = process.env.APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) {
    throw new Error(
      "Email is not configured. Set GMAIL_ACCOUNT and APP_PASSWORD in .env.",
    );
  }
  return { user, pass };
}

function getTransporter(): Transporter {
  if (transporter) return transporter;
  const { user, pass } = smtpConfig();
  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT ?? 587);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === "true"
      : port === 465;

  transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    // Gmail on 587 upgrades with STARTTLS; 465 is implicit TLS.
    requireTLS: !secure,
    auth: { user, pass },
    // Force IPv4; some IPv6 routes to Gmail time out on local networks.
    // Nodemailer supports this at runtime but omits it from its types.
    // @ts-expect-error family is a valid net.connect option
    family: 4,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
  return transporter;
}

export async function sendPasswordResetCodeEmail(input: {
  to: string;
  firstName: string;
  code: string;
}): Promise<void> {
  const { user } = smtpConfig();
  const from = process.env.MAIL_FROM?.trim() || `FurRescue <${user}>`;

  await getTransporter().sendMail({
    from,
    to: input.to,
    subject: `${input.code} is your FurRescue password reset code`,
    text: `Hi ${input.firstName},\n\nYour FurRescue password reset code is ${input.code}. It expires in 10 minutes.\n\nIf you didn't ask to reset your password, you can ignore this email.\n\n— FurRescue`,
    html: `
      <div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;max-width:480px;margin:0 auto;padding:32px;color:#1a2b22">
        <h1 style="font-size:20px;margin:0 0 12px">Reset your password</h1>
        <p style="font-size:15px;line-height:1.6;margin:0 0 24px">
          Hi ${input.firstName}, use this code to choose a new FurRescue password.
        </p>
        <p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:0 0 24px">${input.code}</p>
        <p style="font-size:13px;line-height:1.6;color:#5b6b62;margin:0">
          The code expires in 10 minutes. If you didn't ask to reset your password, you can ignore this email.
        </p>
      </div>
    `,
  });
}

export async function sendVerificationCodeEmail(input: {
  to: string;
  firstName: string;
  code: string;
}): Promise<void> {
  const { user } = smtpConfig();
  const from = process.env.MAIL_FROM?.trim() || `FurRescue <${user}>`;

  await getTransporter().sendMail({
    from,
    to: input.to,
    subject: `${input.code} is your FurRescue verification code`,
    text: `Hi ${input.firstName},\n\nYour FurRescue verification code is ${input.code}. It expires in 10 minutes.\n\nIf you didn't create an account, you can ignore this email.\n\n— FurRescue`,
    html: `
      <div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;max-width:480px;margin:0 auto;padding:32px;color:#1a2b22">
        <h1 style="font-size:20px;margin:0 0 12px">Verify your email</h1>
        <p style="font-size:15px;line-height:1.6;margin:0 0 24px">
          Hi ${input.firstName}, use this code to finish creating your FurRescue account.
        </p>
        <p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:0 0 24px">${input.code}</p>
        <p style="font-size:13px;line-height:1.6;color:#5b6b62;margin:0">
          The code expires in 10 minutes. If you didn't create an account, you can ignore this email.
        </p>
      </div>
    `,
  });
}
