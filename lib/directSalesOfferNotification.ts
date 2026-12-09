import { Resend } from "resend";
import type { OfferRow } from "@/lib/directSalesOfferStore";

type NotificationOffer = Pick<OfferRow, "_id" | "assetTitle" | "assetReference" |
  "askingPriceCents" | "amountCents" | "buyerName" | "phone" | "email" | "createdAt">;

const timeoutMs = 5000;
const validRecipient = /^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;
const money = (cents: number) => `ZAR ${(cents / 100).toFixed(2)}`;

// Best-effort notification only: a delivery failure must never undo a receipt.
export async function notifyDirectSaleOffer(offer: NotificationOffer): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const controller = new AbortController();
  let timedOut = false;
  const warn = (reason: string) => console.warn("Direct Sales offer saved; notification unconfirmed.", { reason });
  try {
    const recipient = process.env.NEWTA_ENQUIRY_ADMIN_EMAIL?.trim();
    const key = process.env.RESEND_API_KEY;
    if (!recipient || recipient.length > 254 || !validRecipient.test(recipient) || !key?.trim()) {
      warn("configuration");
      return;
    }
    const submitted = new Intl.DateTimeFormat("en-ZA", {
      timeZone: "Africa/Johannesburg", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).format(offer.createdAt);
    const resend = new Resend(key);
    // Resend 6.17.2 forwards request options (including signal) to fetch.
    const options = { idempotencyKey: `direct-sale-offer/${String(offer._id)}`, signal: controller.signal };
    const send = resend.emails.send({
      from: "NEWTA <enquiries@newtacommercialsales.com>",
      to: recipient,
      subject: "NEWTA - New Direct Sales Offer",
      text: [
        "A new Direct Sales offer has been received.", "",
        `Asset title: ${offer.assetTitle}`,
        `Asset reference: ${offer.assetReference}`,
        `Asking price: ${offer.askingPriceCents == null ? "POA" : money(offer.askingPriceCents)}`,
        `Offer amount: ${money(offer.amountCents)}`,
        `Buyer name: ${offer.buyerName}`,
        `Buyer telephone: ${offer.phone}`,
        `Buyer email: ${offer.email}`,
        `Submitted: ${submitted} SAST (UTC+02:00)`, "",
        "Direct Sales Admin offers:",
        "https://newtacommercialsales.com/admin/direct-sales/offers",
      ].join("\n"),
    }, options);
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new Error("NOTIFICATION_TIMEOUT"));
      }, timeoutMs);
    });
    const result = await Promise.race([send, deadline]);
    if (result.error || !result.data?.id) warn("provider_response");
  } catch {
    warn(timedOut ? "timeout" : "send_failure");
  } finally {
    if (timer) clearTimeout(timer);
  }
}
