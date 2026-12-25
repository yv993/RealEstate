import { Mail } from "lucide-react";

// How to reach the agency, shared by the corner button and the chat panel.
// Tner is an invented agency, so there is no phone, WhatsApp or Telegram here: such a
// button would open a stranger's account. A real agency adds its own numbers to this list
// (external links need target and rel, see the git history of this file).
export const CONTACT_ACTIONS = [{ label: "Contact form", Icon: Mail, href: "/contact" }];
