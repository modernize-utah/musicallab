import "server-only";
import { Resend } from "resend";

export async function sendAppEmail(message: { to: string; subject: string; text: string }) {
  const apiKey = process.env.AUTH_RESEND_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    return;
  }
  const resend = new Resend(apiKey);
  await resend.emails.send({
    from,
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
}
