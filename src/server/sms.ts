export async function sendSms(_to: string, _body: string): Promise<"sent" | "skipped"> {
  // No SMS provider is wired yet, so nothing is ever delivered.
  return "skipped";
}
