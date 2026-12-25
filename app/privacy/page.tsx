import { LegalPage } from "@/components/LegalPage";

export const metadata = {
  title: "Privacy Policy — Tner",
  description: "What this concept website does with what you type and what stays in your browser.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="December 2026"
      intro="Tner is a concept project, so it needs nothing from you. This page says in plain words what happens when you use it."
      sections={[
        {
          heading: "What you type in a form",
          body: [
            "The forms are here to try. Please do not type real personal details. After you send a form, the site tells you whether your message was kept. On the public demo it is checked for mistakes and then dropped: it is not saved and not sent to anyone.",
          ],
        },
        {
          heading: "What stays in your browser",
          body: [
            "The site remembers your currency, light or dark theme, saved, compared and recently viewed homes, and your answer to the storage notice. This stays on your device. You can clear it at any time in your browser settings.",
          ],
        },
        {
          heading: "Visit counts and hosting",
          body: [
            "The site is hosted on Vercel and uses Vercel Web Analytics and Speed Insights to count visits and measure loading speed. Like any host, Vercel handles technical data such as your IP address to deliver the pages. Photos come from Unsplash and map pictures from OpenStreetMap, so your browser also contacts those services.",
          ],
        },
      ]}
    />
  );
}
