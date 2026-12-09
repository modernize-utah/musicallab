export async function sendSms(_to: string, _body: string): Promise<"sent" | "skipped"> {
  if (!process.env.SMS_PROVIDER_KEY) return "skipped";
  return "sent";
}
