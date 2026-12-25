import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PageHero } from "@/components/PageHero";
import { AboutStory, Values, AboutStats, Team } from "@/components/about/AboutSections";

export const metadata = {
  title: "About Us — Tner",
  description:
    "About Tner, a concept real-estate website by Vardan Sahakyan. The agency, its team and its homes are made up.",
};

export default function AboutPage() {
  return (
    <>
      <Nav active="About Us" />
      <PageHero
        eyebrow="About Tner"
        title="Curated living, calmly delivered"
        sub="A boutique real-estate agency for people who value quality over quantity."
        img="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1900&q=80"
      />
      <AboutStory />
      <Values />
      <AboutStats />
      <Team />
      <Footer />
    </>
  );
}
