"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADVERTISING_EVENT, ADVERTISING_KEY, readAdvertisingChoice, saveAdvertisingChoice, type AdvertisingChoice } from "@/lib/metaPixel";

export default function AdvertisingConsent({ preferences = false }: { preferences?: boolean }) {
  const pathname = usePathname();
  const [choice, setChoice] = useState<AdvertisingChoice | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const sync = () => { setChoice(readAdvertisingChoice(window)); setLoaded(true); };
    const storage = (event: StorageEvent) => { if (event.key === ADVERTISING_KEY || event.key === null) sync(); };
    sync();
    window.addEventListener(ADVERTISING_EVENT, sync);
    window.addEventListener("storage", storage);
    return () => { window.removeEventListener(ADVERTISING_EVENT, sync); window.removeEventListener("storage", storage); };
  }, []);
  if (!preferences && (!loaded || choice || pathname.startsWith("/admin") || pathname === "/privacy-policy")) return null;
  const choose = (value: AdvertisingChoice) => {
    const saved = saveAdvertisingChoice(window, value);
    setFailed(!saved);
    setChoice(saved ? value : null);
  };
  const button = "min-h-11 rounded-lg bg-[#D4AF37] px-5 py-3 font-bold text-[#0B2F24] hover:bg-[#C89B2C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B2F24]";
  return (
    <aside id={preferences ? "advertising-preferences" : undefined} aria-labelledby={preferences ? "advertising-preferences-heading" : "advertising-notice-heading"}
      className="scroll-mt-64 border-y border-[#D4AF37]/60 bg-[#FAF8F2] px-5 py-5 text-[#0B2F24]">
      <div className="mx-auto max-w-5xl">
        <h2 id={preferences ? "advertising-preferences-heading" : "advertising-notice-heading"} className="text-lg font-bold">{preferences ? "Your advertising preference" : "Optional advertising"}</h2>
        <p className="mt-2 text-sm leading-6">With your permission, we use optional advertising tracking to measure visits and improve NEWTA’s marketing. Advertising partners may receive website activity and browser identifiers.</p>
        <p className="mt-2 text-sm leading-6">You can browse, enquire and make offers without accepting. Declining optional advertising tracking does not disable existing website analytics.</p>
        <p className="mt-2 text-sm">Change your choice anytime through Advertising preferences in the footer. <Link href="/privacy-policy" className="font-semibold underline">Privacy &amp; Cookie Policy</Link></p>
        {preferences && <p role="status" className="mt-3 text-sm">{!loaded ? "Checking your preference…" : choice ? `Advertising tracking is currently ${choice}.` : "Optional advertising tracking is off. No current preference is saved."}</p>}
        {failed && <p role="alert" className="mt-3 text-sm font-semibold">We couldn’t save your preference. Optional advertising tracking remains off. You can continue using the website.</p>}
        <div className="mt-4 grid gap-3 sm:flex">
          <button type="button" className={button} onClick={() => choose("accepted")}>Accept</button>
          <button type="button" className={button} onClick={() => choose("declined")}>Decline</button>
        </div>
      </div>
    </aside>
  );
}
