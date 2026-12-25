import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { SignupBody } from "@/components/signup/SignupBody";

export const metadata = {
  title: "Sign Up — Tner",
  description:
    "The sample sign-up page of Tner, a concept real-estate website by Vardan Sahakyan. No account is created.",
};

export default function SignupPage() {
  return (
    <>
      <Nav />
      <main style={{ paddingTop: "var(--header-h)" }}>
        <SignupBody />
      </main>
      <Footer />
    </>
  );
}
