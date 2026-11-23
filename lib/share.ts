import { formatINR, formatSize, nocApplies } from "./normalize";
import { photoUrl } from "./photos";

export type ShareProperty = {
  property_type: string; listing_type: string; sector: string; size_sqyd: number | null; bhk?: string | null;
  floor: string | null; facing: string | null; park_facing: boolean; price_inr: number | null; photos?: string[] | null;
  noc?: string | null;
};

const label = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

// Client-facing summary — never includes owner details or internal notes.
export function propertyMessage(p: ShareProperty): string {
  const lines = [
    `*${label(p.property_type)} for ${p.listing_type} — ${p.sector}, Faridabad*`,
    `Size: ${formatSize(p.size_sqyd, p.property_type, p.bhk)}`,
    p.floor && `Floor: ${p.floor}`,
    (p.facing || p.park_facing) && `Facing: ${[p.facing && label(p.facing), p.park_facing && "Park facing"].filter(Boolean).join(" · ")}`,
    p.price_inr == null
      ? `${p.listing_type === "rent" ? "Rent" : "Price"}: On request`
      : `${p.listing_type === "rent" ? "Rent" : "Price"}: ${formatINR(p.price_inr)}${p.listing_type === "rent" ? "/month" : ""}`,
    nocApplies(p.property_type, p.listing_type) && p.noc === "yes" ? "NOC: Available" : null,
    p.photos?.length ? `Photos: ${photoUrl(p.photos[0])}` : null,
    "",
    "— Sharma Associates",
  ];
  return lines.filter((l) => l !== null && l !== false && l !== undefined).join("\n");
}

// phone: 10-digit Indian number, or empty to let the user pick a chat.
export function whatsappLink(phone: string | null | undefined, text: string): string {
  const to = phone ? `91${phone}` : "";
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}
