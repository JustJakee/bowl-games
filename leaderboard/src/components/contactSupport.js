export const SUPPORT_CATEGORIES = [
  "Report an Issue",
  "Ask a Question",
  "Suggest an Improvement",
];

export const SUPPORT_EMAIL = "twojakesdigital@gmail.com";
const SUPPORT_ENDPOINT = `https://formsubmit.co/ajax/${SUPPORT_EMAIL}`;

export class SupportDeliveryError extends Error {
  constructor() {
    super("We couldn’t confirm delivery. Your message is still here to copy.");
  }
}

export async function sendSupportRequest({ category, email, message, username = "" }, fetcher = fetch) {
  const replyEmail = email.trim();
  const supportMessage = message.trim();
  if (!SUPPORT_CATEGORIES.includes(category)) throw new Error("Choose a support category.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyEmail)) throw new Error("Enter a valid reply email.");
  if (!supportMessage) throw new Error("Enter a message.");
  if (supportMessage.length > 5000) throw new Error("Keep your message under 5,000 characters.");

  let response;
  let result;
  try {
    response = await fetcher(SUPPORT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        category,
        email: replyEmail,
        _replyto: replyEmail,
        message: supportMessage,
        ...(username.trim() ? { username: username.trim() } : {}),
        _subject: `[Bowl Games App] New Support Request — ${category}`,
      }),
    });
    result = await response.json();
  } catch {
    throw new SupportDeliveryError();
  }
  if (!response.ok || (result?.success !== true && result?.success !== "true")) {
    throw new SupportDeliveryError();
  }
}
