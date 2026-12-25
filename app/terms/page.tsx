import { LegalPage } from "@/components/LegalPage";

export const metadata = {
  title: "Terms & Conditions — Tner",
  description: "What this concept website is, and what it is not.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      updated="December 2026"
      intro="Tner is a concept project. It shows how a real-estate agency's website can look and work. It is not a business, and nothing here is an offer."
      sections={[
        {
          heading: "About Tner",
          body: [
            "Tner is an invented agency, designed and built by Vardan Sahakyan as an example of his work. It is not a registered company and it does not buy, sell, rent or advise on property.",
          ],
        },
        {
          heading: "Homes, prices and people",
          body: [
            "The homes, their prices, sizes and descriptions are made up. So are the names in the team. The photos are stock photos from Unsplash and do not show the homes or places described. Any likeness to a real listing, person or company is by chance.",
            "Prices in Armenian drams are worked out from US dollars at a fixed sample rate, for display only.",
          ],
        },
        {
          heading: "Forms and viewings",
          body: [
            "You can try the contact form, the viewing request and the sign-up form. No agent will answer, no viewing will be booked and no account will be made.",
          ],
        },
        {
          heading: "Calculator and articles",
          body: [
            "The mortgage calculator and the articles are samples. Please do not use them to make a financial or legal decision.",
          ],
        },
      ]}
    />
  );
}
