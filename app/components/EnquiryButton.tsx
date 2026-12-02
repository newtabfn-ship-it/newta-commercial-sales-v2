"use client";

import Link from "next/link";

type Props = {
  equipmentId: string;
  equipmentTitle: string;
};

export default function EnquiryButton({ equipmentId, equipmentTitle }: Props) {
  return (
    <Link
      href={`/contact?id=${equipmentId}`}
      aria-label={`Send enquiry about ${equipmentTitle}`}
      className="mt-6 block w-full rounded-xl bg-[#D4AF37] py-4 text-center text-lg font-bold text-[#0B2F24] shadow-xl transition duration-300 hover:-translate-y-0.5 hover:bg-[#C89B2C] hover:shadow-2xl"
    >
      ✉️ Send Enquiry
    </Link>
  );
}
