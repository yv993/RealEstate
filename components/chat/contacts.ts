import { MessageCircle, Send, Phone } from "lucide-react";

// The agency's public contacts, shared by the corner button and the chat panel.
// Agency number: (+374) 10 539 853
const WA = "37410539853";
const TEL = "+37410539853";
const TG = "https://t.me/TnerArmenia";

export const CONTACT_ACTIONS = [
  { label: "WhatsApp", Icon: MessageCircle, href: `https://wa.me/${WA}`, external: true },
  { label: "Telegram", Icon: Send, href: TG, external: true },
  { label: "Call us", Icon: Phone, href: `tel:${TEL}`, external: false },
];
