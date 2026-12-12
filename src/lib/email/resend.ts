export class EmailConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailConfigError";
  }
}

export class EmailDeliveryError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "EmailDeliveryError";
    this.status = status;
  }
}

export interface EmailConfig {
  apiKey: string;
  toEmail: string;
  fromEmail: string;
}

export interface SupportEmailPayload {
  fullName: string;
  email: string;
  subject: string;
  category: string;
  message: string;
  submittedAt?: string;
}

export interface EmailSendResult {
  id: string;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function stripHeaderNewlines(input: string): string {
  return input.replace(/[\r\n]+/g, " ").trim();
}

export function getResendConfig(
  env: NodeJS.ProcessEnv = process.env
): EmailConfig {
  if (typeof window !== "undefined") {
    throw new EmailConfigError("Email service cannot be used in browser code.");
  }

  const apiKey = env.RESEND_API_KEY?.trim() || "";
  const toEmail = env.SUPPORT_TO_EMAIL?.trim() || "";
  const fromEmail = env.SUPPORT_FROM_EMAIL?.trim() || "";

  const missing: string[] = [];
  if (!apiKey) missing.push("RESEND_API_KEY");
  if (!toEmail) missing.push("SUPPORT_TO_EMAIL");
  if (!fromEmail) missing.push("SUPPORT_FROM_EMAIL");

  if (missing.length > 0) {
    throw new EmailConfigError(
      `Support email delivery is not configured yet. Missing: ${missing.join(", ")}.`
    );
  }

  if (!SIMPLE_EMAIL_RE.test(toEmail)) {
    throw new EmailConfigError("SUPPORT_TO_EMAIL is not a valid email address.");
  }

  return { apiKey, toEmail, fromEmail };
}

export function buildSupportEmailContent(payload: SupportEmailPayload): {
  subject: string;
  html: string;
  text: string;
} {
  const safeName = stripHeaderNewlines(payload.fullName);
  const safeEmail = stripHeaderNewlines(payload.email);
  const safeCategory = stripHeaderNewlines(payload.category);
  const safeSubject = stripHeaderNewlines(payload.subject);
  const timestamp = payload.submittedAt || new Date().toISOString();

  const emailSubject = `[Aptivio Support · ${safeCategory}] ${safeSubject}`;

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="background:#172554;padding:18px 24px;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;font-weight:700;">Aptivio AI Support Request</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;line-height:1.5;border-collapse:collapse;">
            <tr>
              <td style="padding:6px 0;color:#64748b;width:120px;vertical-align:top;">From</td>
              <td style="padding:6px 0;font-weight:600;color:#0f172a;">${escapeHtml(safeName)} &lt;${escapeHtml(safeEmail)}&gt;</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#64748b;vertical-align:top;">Category</td>
              <td style="padding:6px 0;color:#0f172a;">${escapeHtml(safeCategory)}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#64748b;vertical-align:top;">Subject</td>
              <td style="padding:6px 0;font-weight:600;color:#0f172a;">${escapeHtml(safeSubject)}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#64748b;vertical-align:top;">Submitted</td>
              <td style="padding:6px 0;color:#475569;">${escapeHtml(timestamp)}</td>
            </tr>
          </table>
          <hr style="margin:18px 0;border:0;border-top:1px solid #e2e8f0;" />
          <p style="margin:0 0 8px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;">Message</p>
          <div style="white-space:pre-wrap;word-wrap:break-word;font-size:14px;line-height:1.6;color:#1e293b;">${escapeHtml(payload.message)}</div>
        </td>
      </tr>
      <tr>
        <td style="background:#f8fafc;padding:12px 24px;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;">
          Reply directly to this email to respond to ${escapeHtml(safeName)}.
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    "Aptivio AI Support Request",
    "==========================",
    `From: ${safeName} <${safeEmail}>`,
    `Category: ${safeCategory}`,
    `Subject: ${safeSubject}`,
    `Submitted: ${timestamp}`,
    "",
    "Message:",
    payload.message,
  ].join("\n");

  return { subject: emailSubject, html, text };
}

/**
 * Sends a support submission via the Resend REST API (server-side only).
 * Replaceable abstraction — callers depend only on `sendSupportEmail`.
 */
export async function sendSupportEmail(
  payload: SupportEmailPayload,
  options: {
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
  } = {}
): Promise<EmailSendResult> {
  const config = getResendConfig(options.env);
  const fetchFn = options.fetchImpl ?? fetch;
  const content = buildSupportEmailContent(payload);

  let response: Response;
  try {
    response = await fetchFn("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.fromEmail,
        to: [config.toEmail],
        reply_to: stripHeaderNewlines(payload.email),
        subject: content.subject,
        html: content.html,
        text: content.text,
      }),
    });
  } catch {
    throw new EmailDeliveryError("Unable to reach the email delivery service.");
  }

  const json = (await response.json().catch(() => null)) as
    | { id?: string; message?: string; name?: string }
    | null;

  if (!response.ok || !json?.id) {
    throw new EmailDeliveryError(
      "The support message could not be delivered. Please try again later.",
      response.status >= 400 && response.status < 600 ? 502 : 500
    );
  }

  return { id: json.id };
}
