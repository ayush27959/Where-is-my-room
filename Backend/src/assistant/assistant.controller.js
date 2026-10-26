import PropertyModel from "../property/property.model.js";

const stopWords = new Set([
  "a", "an", "and", "are", "at", "for", "i", "in", "is", "it", "me",
  "my", "near", "of", "on", "or", "place", "please", "room", "the",
  "to", "want", "with",
]);

const tokenise = (text) =>
  text.toLowerCase().match(/[a-z]{3,}|\d{4,6}/g)?.filter((word) => !stopWords.has(word)) || [];

export const askRoomAssistant = async (req, res) => {
  const { message: userMessage } = req.body;
  if (typeof userMessage !== "string" || !userMessage.trim()) {
    return res.status(400).json({ message: "Tell me what kind of place you are looking for" });
  }
  if (userMessage.length > 500) {
    return res.status(400).json({ message: "Keep your message under 500 characters" });
  }

  try {
    const message = userMessage.trim();
    const normalized = message.toLowerCase();
    const requestedType = /\b(pg|paying guest)\b/.test(normalized)
      ? "PG"
      : /\b(flat|apartment)\b/.test(normalized)
        ? "Flat"
        : /\b(room|private room)\b/.test(normalized)
          ? "Room"
          : null;
    const pinCode = normalized.match(/\b(?:pin|pincode|postal code)\s*[:#-]?\s*(\d{6})\b/)?.[1] || null;
    const budgetMatch = normalized.match(/\b(?:under|below|less than|up to|upto|within|max|maximum|budget(?: of)?)\s*₹?\s*([\d,]+)/i)
      || normalized.match(/₹\s*([\d,]+)/)
      || (!pinCode ? normalized.match(/\b(\d{4,5})\b/) : null);
    const maxRent = budgetMatch ? Number(budgetMatch[1].replaceAll(",", "")) : null;
    const words = tokenise(message);
    const supportQuestion = /\b(verified|safe|trust|fee|free|contact|how does|how do|owner)\b/.test(normalized);

    const candidates = await PropertyModel.find({ status: "Available" })
      .populate("ownerId", "fullname")
      .sort({ createdAt: -1 })
      .limit(250)
      .lean();
    const knownLocationTerms = new Set(
      candidates.flatMap((property) =>
        tokenise(`${property.city} ${property.locality} ${property.postalCode}`)
      )
    );
    const requestedLocationTerms = words.filter((word) => knownLocationTerms.has(word));
    const matching = candidates
      .map((property) => {
        const searchable = [
          property.title,
          property.city,
          property.locality,
          property.postalCode,
          property.description,
          ...(property.amenities || []),
        ].join(" ").toLowerCase();
        const matchingWords = words.filter((word) => searchable.includes(word));
        const locationText = `${property.city} ${property.locality} ${property.postalCode}`.toLowerCase();
        const typeMatch = !requestedType || property.propertyType === requestedType;
        const budgetMatch = maxRent === null || property.monthlyRent <= maxRent;
        const pinMatch = !pinCode || property.postalCode === pinCode;
        const locationMatch = !requestedLocationTerms.length ||
          requestedLocationTerms.some((word) => locationText.includes(word));
        return {
          property,
          score: matchingWords.length,
          matches: typeMatch && budgetMatch && pinMatch && locationMatch,
        };
      })
      .filter((result) => result.matches)
      .sort((left, right) => right.score - left.score || left.property.monthlyRent - right.property.monthlyRent)
      .slice(0, 4)
      .map(({ property }) => {
        const publicProperty = { ...property };
        delete publicProperty.location;
        delete publicProperty.isVerified;
        return publicProperty;
      });

    let reply;
    if (matching.length) {
      reply = `I found ${matching.length} available ${matching.length === 1 ? "place" : "places"} that fit. Tap a place to see its details and contact the owner.`;
    } else if (supportQuestion) {
      reply = "Administrators review owner profiles when requested; this does not independently verify a room or listing. You can contact an owner from a listing page, save places to compare later, and enquiries are free. Tell me your city, preferred PG/room/flat, and monthly budget and I’ll look for matches.";
    } else {
      reply = "I couldn’t find a matching available listing yet. Try a broader budget, another nearby locality, or ask for a PG, room, or flat in a city.";
    }

    return res.json({
      reply,
      properties: matching,
      filters: { propertyType: requestedType, maxRent, postalCode: pinCode },
      assistantMode: "free-listing-recommendations",
    });
  } catch (error) {
    console.error("Room assistant request failed:", error);
    return res.status(500).json({ message: "The room assistant is temporarily unavailable" });
  }
};
