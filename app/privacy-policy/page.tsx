import type { Metadata } from "next";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import AdvertisingConsent from "../components/AdvertisingConsent";

export const metadata: Metadata = {
  title: "Privacy & Cookie Policy",
  alternates: { canonical: "/privacy-policy" },
  robots: { index: false, follow: false },
};

export default function PrivacyPolicyPage() {
  const heading = "mt-8 text-xl font-bold text-[#0B2F24]";
  return <>
    <Navbar />
    <main className="bg-[#FAF8F2] pt-60 min-[390px]:pt-52 md:pt-44 pb-12">
      <article className="mx-auto max-w-4xl px-6 leading-8 text-gray-700">
        <h1 className="text-3xl font-black text-[#0B2F24] sm:text-4xl">Privacy &amp; Cookie Policy</h1>
        <p className="mt-5">NEWTA Commercial Sales respects your privacy and is committed to protecting your personal information.</p>
        <h2 className={heading}>Personal information</h2>
        <p>Information provided through our website, including contact details, messages and Direct Sales offers, is used to respond to enquiries, assist buyers and sellers, administer offers and facilitate business transactions through Private Treaty, Direct Sales and Online Auctions.</p>
        <p>Information may need to be retained for ongoing enquiries, transactions or applicable legal requirements. Please avoid providing unnecessary sensitive information.</p>
        <h2 className={heading}>Confidentiality and protection</h2>
        <p>Your personal information is treated confidentially. We take reasonable measures to protect it against unauthorised access, misuse and disclosure.</p>
        <p>Information may be shared with relevant parties and service providers where necessary to facilitate business transactions, operate our website or comply with legal obligations.</p>
        <p>We use third-party service providers for website hosting, information storage, image delivery and email notifications. Some providers may process information outside South Africa. External auction platforms apply their own privacy policies.</p>
        <h2 className={heading}>Cookies and advertising</h2>
        <p>Our website uses cookies and similar technologies to support website functionality, measure website performance and improve our marketing.</p>
        <p>Google Analytics measures website usage independently of optional advertising preferences. Declining optional advertising tracking does not disable existing website analytics. See <a className="underline" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">how Google uses information from websites using its services</a>.</p>
        <p>With your consent, Meta advertising technology may receive page-visit activity, browser/device information, IP addresses and online identifiers. This information may be associated with information Meta already holds. We do not send your submitted contact details, enquiry messages or offer information to Meta for advertising tracking.</p>
        <p>You can browse, enquire and make offers without accepting advertising tracking. Use Advertising preferences below or in the footer to change or withdraw your choice. Withdrawal stops further tracking but cannot retract information already sent. Your preference is remembered in this browser until changed, cleared or a fresh choice is required.</p>
        <h2 className={heading}>Your privacy rights</h2>
        <p>In accordance with applicable provisions of the Protection of Personal Information Act (POPIA), you may request access to, correction or deletion of your personal information, subject to applicable legal requirements. You may also withdraw consent where processing relies on it.</p>
        <p>Contact NEWTA using the details below. You may also use the <a className="underline" href="https://inforegulator.org.za/complaints/" target="_blank" rel="noopener noreferrer">Information Regulator’s complaints process</a>.</p>
        <h2 className={heading}>Contact us</h2>
        <p>For privacy-related enquiries, please contact:</p>
        <address className="not-italic">NEWTA Commercial Sales<br />Bloemfontein, South Africa<br />Email: <a className="underline" href="mailto:newtabfn@gmail.com">newtabfn@gmail.com</a><br />Telephone: <a className="underline" href="tel:+27610156516">+27 61 015 6516</a></address>
      </article>
      <div className="mx-auto mt-10 max-w-4xl px-6"><AdvertisingConsent preferences /></div>
    </main>
    <Footer />
  </>;
}
