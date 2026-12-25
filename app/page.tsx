import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/home/Hero";
import { ValueSection } from "@/components/home/ValueSection";
import { StatsBand } from "@/components/home/StatsBand";
import { MapBand } from "@/components/home/MapBand";
import { PremierHouses } from "@/components/home/PremierHouses";
import { Faq } from "@/components/home/Faq";
import { CtaBanner } from "@/components/home/CtaBanner";
import { Newsletter } from "@/components/home/Newsletter";

export const metadata = {
  title: "Tner — Build Your Future, One Property at a Time",
  description:
    "Concept website for a real-estate agency in Armenia, by Vardan Sahakyan. Search sample homes to buy or rent in Yerevan, Dilijan, Sevan and Gyumri.",
};

export default function HomePage() {
  return (
    <>
      <Nav active="Home" />
      <Hero />
      <ValueSection />
      <StatsBand />
      <MapBand />
      <PremierHouses />
      <Faq />
      <Newsletter />
      <CtaBanner />
      <Footer />
    </>
  );
}
