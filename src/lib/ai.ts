type MarketingDraftInput = {
  contentType: string;
  channel: string;
  brief: string;
  business: {
    name: string;
    industry: string | null;
    category: string | null;
    city: string | null;
    description: string | null;
    positioningStatement: string | null;
    services: string[];
    keywords: string[];
  };
};

export async function generateMarketingDraft(input: MarketingDraftInput) {
  const endpoint = process.env.AI_API_URL?.trim();
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL?.trim();
  if (!endpoint || !apiKey || !model) {
    throw new Error("AI drafting is not configured. Set AI_API_URL, AI_API_KEY and AI_MODEL in the server environment.");
  }

  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error("The configured AI endpoint is invalid.");
  }
  if (url.protocol !== "https:") {
    throw new Error("The AI endpoint must use HTTPS.");
  }

  const system = [
    "You are Ekhaya Elevate, a careful South African small-business marketing assistant.",
    "Write in clear South African English.",
    "Use only the supplied business facts and the user's brief.",
    "Never invent prices, awards, accreditations, guarantees, customer numbers, locations or claims.",
    "If a detail is missing, omit it rather than guessing.",
    "Return only the requested marketing copy, without commentary about your process.",
  ].join(" ");

  const business = [
    "Business: " + input.business.name,
    "Industry: " + (input.business.industry || "Not supplied"),
    "Category: " + (input.business.category || "Not supplied"),
    "Location: " + (input.business.city || "Not supplied"),
    "Description: " + (input.business.description || "Not supplied"),
    "Positioning: " + (input.business.positioningStatement || "Not supplied"),
    "Services/products: " + (input.business.services.join(", ") || "Not supplied"),
    "Search keywords: " + (input.business.keywords.join(", ") || "Not supplied"),
  ].join("\n");

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + apiKey,
    },
    body: JSON.stringify({
      model,
      temperature: 0.65,
      max_tokens: 700,
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: "Create a " + input.contentType.replaceAll("_", " ") +
            " for the " + input.channel.replaceAll("_", " ") + " channel.\n\n" +
            business + "\n\nBrief: " + input.brief +
            "\n\nKeep the copy specific, useful and ready for a human to review.",
        },
      ],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("The configured AI provider returned HTTP " + response.status + ".");
  }

  const payload = await response.json() as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const body = payload.choices?.[0]?.message?.content?.trim();
  if (!body) throw new Error("The AI provider returned an empty draft.");
  return { body, model };
}
