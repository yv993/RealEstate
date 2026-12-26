import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PageHero } from "@/components/PageHero";
import { ContactBody } from "@/components/contact/ContactBody";

export const metadata = {
  title: "Contact Us — Tner",
  description:
    "The contact page of Tner, a concept real-estate website by Vardan Sahakyan. You can try the form; no agent will answer.",
};

export default function ContactPage() {
  return (
    <>
      <Nav active="Contact Us" />
      <PageHero
        eyebrow="Contact"
        title="Get a Consultation"
        sub="Tell us about the home you are looking for."
        img="https://images.unsplash.com/photo-1723639906393-21b1c747c6ad?auto=format&fit=crop&w=1900&q=80"
      />
      <ContactBody />
      <Footer />
    </>
  );
}
