export const enquiryIntents = [
  { value: "buyer", label: "Buyer" },
  { value: "seller", label: "Seller" },
  { value: "general", label: "General" },
] as const;

export const preferredSalesChannels = [
  { value: "private_treaty", label: "Private Treaty" },
  { value: "direct_sales", label: "Direct Sales" },
  { value: "online_auctions", label: "Online Auctions" },
  { value: "not_sure", label: "Not sure — please advise me" },
] as const;

export type EnquiryIntent = typeof enquiryIntents[number]["value"];
export type PreferredSalesChannel = typeof preferredSalesChannels[number]["value"];
export type EnquiryClassification = {
  intent?: EnquiryIntent;
  preferredSalesChannel?: PreferredSalesChannel;
};

export function isEnquiryIntent(value: unknown): value is EnquiryIntent {
  return enquiryIntents.some(option => option.value === value);
}

export function isPreferredSalesChannel(value: unknown): value is PreferredSalesChannel {
  return preferredSalesChannels.some(option => option.value === value);
}

export function enquiryDefaults(
  hasEquipment: boolean,
  intent?: unknown,
  channel?: unknown,
): Required<EnquiryClassification> {
  return {
    intent: isEnquiryIntent(intent) ? intent : hasEquipment ? "buyer" : "general",
    preferredSalesChannel: isPreferredSalesChannel(channel)
      ? channel : hasEquipment ? "private_treaty" : "not_sure",
  };
}

// Omitted fields stay omitted for older clients; never infer historical classifications.
export function parseEnquiryClassification(
  input: unknown,
): { ok: true; value: EnquiryClassification } | { ok: false } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false };
  const fields = input as Record<string, unknown>;
  if (fields.intent !== undefined && !isEnquiryIntent(fields.intent)) return { ok: false };
  if (fields.preferredSalesChannel !== undefined &&
      !isPreferredSalesChannel(fields.preferredSalesChannel)) return { ok: false };
  return {
    ok: true,
    value: {
      ...(fields.intent !== undefined ? { intent: fields.intent as EnquiryIntent } : {}),
      ...(fields.preferredSalesChannel !== undefined
        ? { preferredSalesChannel: fields.preferredSalesChannel as PreferredSalesChannel } : {}),
    },
  };
}

export function enquiryIntentLabel(value: unknown): string {
  return enquiryIntents.find(option => option.value === value)?.label ?? "Not recorded";
}

export function preferredSalesChannelLabel(value: unknown): string {
  return preferredSalesChannels.find(option => option.value === value)?.label ?? "Not recorded";
}
