"use client";

import { useState } from "react";
import { assetCategoryLabel } from "@/lib/assetTerminology";
import {
  enquiryDefaults,
  enquiryIntents,
  preferredSalesChannels,
  type EnquiryClassification,
} from "@/lib/enquiryClassification";

type Equipment = {
  _id: string;
  title: string;
  referenceNumber: string;
  status: string;
  category?: string;
};

type Props = {
  equipment: Equipment | null;
  defaults?: Required<EnquiryClassification>;
};

export default function EnquiryForm({ equipment, defaults }: Props) {
  const [loading, setLoading] = useState(false);
  const initialClassification = defaults ?? enquiryDefaults(Boolean(equipment));

  const [form, setForm] = useState({
    name: "",
    company: "",
    phone: "",
    email: "",
    province: "",
    message: "",
    ...initialClassification,
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setLoading(true);

    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          equipmentId: equipment?._id,
          equipmentTitle: equipment?.title,
          referenceNumber: equipment?.referenceNumber,
          ...form,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to submit enquiry.");
      }

      window.location.href = "/contact/success";
    
      setForm({
        name: "",
        company: "",
        phone: "",
        email: "",
        province: "",
        message: "",
        ...initialClassification,
      });

    } catch (error) {
      console.error(error);
      alert("Unable to submit your enquiry.");
    }

    setLoading(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6"
    >
      <div className="grid min-w-0 gap-6 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="enquiry-intent" className="mb-2 block font-semibold">
            Enquiry intent
          </label>
          <select
            id="enquiry-intent"
            name="intent"
            value={form.intent}
            onChange={handleChange}
            className="block w-full min-w-0 max-w-full rounded-lg border p-3"
          >
            {enquiryIntents.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor="enquiry-channel" className="mb-2 block font-semibold">
            Preferred sales channel
          </label>
          <select
            id="enquiry-channel"
            name="preferredSalesChannel"
            value={form.preferredSalesChannel}
            onChange={handleChange}
            className="block w-full min-w-0 max-w-full rounded-lg border p-3"
          >
            {preferredSalesChannels.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Full Name */}

      <div>
        <label htmlFor="enquiry-name" className="mb-2 block font-semibold">
          Full Name *
        </label>

        <input
          id="enquiry-name"
          name="name"
          value={form.name}
          onChange={handleChange}
          className="w-full rounded-lg border p-3"
          required
        />
      </div>

      {/* Company */}

      <div>
        <label htmlFor="enquiry-company" className="mb-2 block font-semibold">
          Company
        </label>

        <input
          id="enquiry-company"
          name="company"
          value={form.company}
          onChange={handleChange}
          className="w-full rounded-lg border p-3"
        />
      </div>

      {/* Phone */}

      <div>
        <label htmlFor="enquiry-phone" className="mb-2 block font-semibold">
          Cell Number *
        </label>

        <input
          id="enquiry-phone"
          name="phone"
          value={form.phone}
          onChange={handleChange}
          className="w-full rounded-lg border p-3"
          required
        />
      </div>

      {/* Email */}

      <div>
        <label htmlFor="enquiry-email" className="mb-2 block font-semibold">
          Email Address *
        </label>

        <input
          type="email"
          id="enquiry-email"
          name="email"
          value={form.email}
          onChange={handleChange}
          className="w-full rounded-lg border p-3"
          required
        />
      </div>

      {/* Province */}

      <div>
        <label htmlFor="enquiry-province" className="mb-2 block font-semibold">
          Province
        </label>

        <input
          id="enquiry-province"
          name="province"
          value={form.province}
          onChange={handleChange}
          className="w-full rounded-lg border p-3"
        />
      </div>

      {/* Equipment */}

      <div>
        <label className="mb-2 block font-semibold">
          {equipment ? assetCategoryLabel(equipment.category) : "Asset"}
        </label>

        <div className="rounded-xl border bg-[#FAF8F2] p-5">
          {equipment ? (
            <>
              <h3 className="text-xl font-bold text-[#0B2F24]">
                {equipment.title}
              </h3>

              <p className="mt-2 text-gray-600">
                Reference: {equipment.referenceNumber}
              </p>

              <span
                className={`mt-4 inline-block rounded-full px-3 py-1 text-xs font-bold text-white ${
                  equipment.status === "Available"
                    ? "bg-green-600"
                    : "bg-red-600"
                }`}
              >
                {equipment.status}
              </span>
            </>
          ) : (
            <p className="text-gray-500">
              No specific asset selected.
            </p>
          )}
        </div>
      </div>

      {/* Message */}

      <div>
        <label htmlFor="enquiry-message" className="mb-2 block font-semibold">
          Message
        </label>

        {form.intent === "seller" && (
          <p id="seller-guidance" className="mb-2 text-sm text-gray-600">
            Please tell us the asset type, location and relevant details. We can advise
            you on Private Treaty, Direct Sales or Online Auctions.
          </p>
        )}
        <textarea
          id="enquiry-message"
          name="message"
          aria-describedby={form.intent === "seller" ? "seller-guidance" : undefined}
          rows={6}
          value={form.message}
          onChange={handleChange}
          className="w-full rounded-lg border p-3"
        />
      </div>

      <p className="rounded-lg border border-[#D4AF37]/50 bg-[#FAF8F2] p-4 text-sm leading-6 text-[#0B2F24]">
        <strong>Your privacy matters to NEWTA.</strong><br />
        Your personal information is treated confidentially and used to assist you with your enquiry, offer or business transaction. We take reasonable measures to protect your information.
        {" "}<a href="/privacy-policy" className="font-semibold underline">Privacy &amp; Cookie Policy</a>
      </p>

      <button
        disabled={loading}
        className="w-full rounded-xl bg-[#D4AF37] py-4 text-lg font-bold text-[#0B2F24] hover:opacity-90 disabled:opacity-50"
      >
        {loading ? "Sending..." : "Send Enquiry"}
      </button>
    </form>
  );
}
