import type { Metadata } from "next";
import Link from "next/link";

import connectDB from "@/lib/mongodb";
import Equipment from "@/models/Equipment";
import { equipmentCategories } from "@/app/data/categories";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import EquipmentCard from "../../components/EquipmentCard";

export const metadata: Metadata = {
  title:
    "Construction Equipment for Sale South Africa",

  description:
    "Browse construction equipment for sale in South Africa through NEWTA Commercial Sales. View available construction machinery, specifications, images, pricing and enquiry information.",

  alternates: {
    canonical:
      "https://newtacommercialsales.com/equipment/construction-equipment-for-sale-south-africa",
  },

  openGraph: {
    title:
      "Construction Equipment for Sale South Africa",
    description:
      "Browse construction equipment currently available through NEWTA Commercial Sales across South Africa.",
    url:
      "https://newtacommercialsales.com/equipment/construction-equipment-for-sale-south-africa",
    type: "website",
    siteName: "NEWTA Commercial Sales",
    locale: "en_ZA",
  },

  twitter: {
    card: "summary_large_image",
    title:
      "Construction Equipment for Sale South Africa",
    description:
      "Browse available construction equipment through NEWTA Commercial Sales.",
  },
};

export default async function ConstructionEquipmentForSalePage() {
  await connectDB();

  const plantMachinery = equipmentCategories.find(
    (category) => category.slug === "plant-machinery"
  );

  const constructionEquipment = plantMachinery?.subcategories.find(
    (subcategory) => subcategory.slug === "construction-equipment"
  );

  const equipment = await Equipment.find({
    category: plantMachinery?.name,
    subcategory: constructionEquipment?.name,
    status: "Available",
  })
    .sort({ createdAt: -1 })
    .lean();

  const excavators = equipment.filter(
    (item) => item.slug && /\bexcavators?\b/i.test(item.title)
  );

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",

    name: "Construction Equipment for Sale South Africa",

    description:
      "Construction equipment for sale through NEWTA Commercial Sales.",

    url:
      "https://newtacommercialsales.com/equipment/construction-equipment-for-sale-south-africa",

    isPartOf: {
      "@type": "WebSite",
      name: "NEWTA Commercial Sales",
      url: "https://newtacommercialsales.com",
    },

    mainEntity: {
      "@type": "ItemList",

      numberOfItems: equipment.length,

      itemListElement: equipment.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.title,
        url: `https://newtacommercialsales.com/equipment/${item.slug}`,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData),
        }}
      />

      <Navbar />

      <main className="min-h-screen bg-[#FAF8F2]">

        <section className="bg-gradient-to-r from-green-950 via-green-900 to-green-800 text-white">
          <div className="mx-auto max-w-7xl px-6 py-20">

            <nav
              aria-label="Breadcrumb"
              className="mb-8 text-sm text-gray-300"
            >
              <Link href="/" className="hover:text-[#D4AF37]">
                Home
              </Link>

              <span className="mx-2">/</span>

              <Link
                href="/equipment"
                className="hover:text-[#D4AF37]"
              >
                Commercial Assets
              </Link>

              <span className="mx-2">/</span>

              <Link
                href="/equipment/plant-machinery-for-sale-south-africa"
                className="hover:text-[#D4AF37]"
              >
                Plant & Machinery
              </Link>

              <span className="mx-2">/</span>

              <span className="text-[#D4AF37]">
                Construction Equipment for Sale South Africa
              </span>
            </nav>

            <span className="inline-block rounded-full bg-[#D4AF37] px-5 py-2 text-sm font-bold uppercase tracking-wider text-[#0B2F24]">
              Private Treaty Sales
            </span>

            <h1 className="mt-6 max-w-5xl text-4xl font-extrabold leading-tight md:text-6xl">
              Construction Equipment for Sale South Africa
            </h1>

            <p className="mt-6 max-w-4xl text-lg leading-8 text-gray-200 md:text-xl">
              Browse construction equipment currently available
              through NEWTA Commercial Sales. View construction
              machinery, specifications, photographs, pricing and
              enquiry information for assets available across
              South Africa.
            </p>

          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-16">

          <div className="max-w-4xl">

            <h2 className="text-3xl font-bold text-[#0B2F24] md:text-4xl">
              Construction Equipment for Sale
            </h2>

            <p className="mt-4 text-lg text-gray-600">
              Compare current listings by machine type, recorded hours and location.
              Browse <Link className="underline" href="/equipment/plant-machinery-for-sale-south-africa">plant and machinery</Link>
              {" "}and <Link className="underline" href="/equipment/cranes-for-sale-south-africa">cranes for sale</Link> for related categories.
            </p>

            {excavators.length > 0 && (
              <section className="mt-6">
                <h3 className="text-xl font-bold text-[#0B2F24]">Excavators for Sale</h3>
                <p className="mt-2 text-gray-600">
                  Confirm operating weight, recorded hours, undercarriage condition
                  and included attachments before arranging transport.
                </p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-green-800">
                  {excavators.map((item) => (
                    <li key={item._id.toString()}>
                      <Link href={"/equipment/" + item.slug} className="underline">
                        {item.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside aria-label="Related Direct Sales listings" className="mt-6 rounded-2xl border border-[#D4AF37] bg-white p-6">
            <h3 className="text-xl font-bold text-[#0B2F24]">Also explore Direct Sales</h3>
            <p className="mt-3 max-w-3xl leading-7 text-gray-600">
              The listings on this page are offered through Private Treaty. You can also
              browse NEWTA’s Direct Sales catalogue, where eligible assets have asking
              prices and an online offer process. Availability varies.
            </p>
            <Link href="/direct-sales?category=plant-machinery&subcategory=construction-equipment#direct-assets"
              className="mt-4 inline-block max-w-full rounded-xl bg-[#D4AF37] px-6 py-3 font-bold text-[#0B2F24] transition hover:bg-[#C89B2C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B2F24]">
              Browse Direct Sales construction equipment
            </Link>
          </aside>

          {equipment.length > 0 ? (

            <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">

              {equipment.map((item) => (

                <EquipmentCard
                  key={item._id.toString()}
                  id={item.slug}
                  slug={item.slug}
                  image={
                    item.images?.length
                      ? item.images.find(
                          (img: any) => img.cover
                        )?.url ??
                        item.images[0].url
                      : "/placeholder-equipment.jpg"
                  }
                  title={item.title}
                  year={item.year}
                  status={item.status}
                  price={`${item.currency ?? "ZAR"} ${item.price}`}
                  hours={item.kmHours}
                  usageUnit={item.usageUnit}
                  location={item.province}
                />

              ))}

            </div>

          ) : (

            <div className="mt-12 rounded-2xl border bg-white p-10 text-center shadow-sm">

              <h2 className="text-2xl font-bold text-[#0B2F24]">
                No construction equipment currently available through Private Treaty
              </h2>

              <p className="mt-3 text-gray-600">
                Please check back soon for new construction equipment
                listings.
              </p>

              <Link
                href="/equipment"
                className="mt-6 inline-block rounded-xl bg-[#D4AF37] px-6 py-3 font-bold text-[#0B2F24]"
              >
                View All Equipment
              </Link>

            </div>

          )}

        </section>

        <section className="border-t bg-white">

          <div className="mx-auto max-w-7xl px-6 py-16">

            <h2 className="text-3xl font-bold text-[#0B2F24] md:text-4xl">
              Construction Machinery Applications
            </h2>

            <p className="mt-5 max-w-4xl text-lg leading-8 text-gray-600">
              Construction machinery is used across a wide range of
              projects and industries. Equipment requirements depend
              on the type of work, operating conditions, machine
              capacity and application.
            </p>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">

              <div className="rounded-2xl border bg-[#FAF8F2] p-6 shadow-sm">
                <h3 className="text-xl font-bold text-[#0B2F24]">
                  Building & Construction
                </h3>

                <p className="mt-3 leading-7 text-gray-600">
                  Machinery used for building projects, site
                  preparation, material handling and general
                  construction work.
                </p>
              </div>

              <div className="rounded-2xl border bg-[#FAF8F2] p-6 shadow-sm">
                <h3 className="text-xl font-bold text-[#0B2F24]">
                  Civil Engineering
                </h3>

                <p className="mt-3 leading-7 text-gray-600">
                  Equipment suitable for infrastructure, roadwork,
                  earthworks and other civil engineering applications.
                </p>
              </div>

              <div className="rounded-2xl border bg-[#FAF8F2] p-6 shadow-sm">
                <h3 className="text-xl font-bold text-[#0B2F24]">
                  Earthmoving
                </h3>

                <p className="mt-3 leading-7 text-gray-600">
                  Construction machinery used for excavation,
                  loading, grading, site preparation and material
                  movement.
                </p>
              </div>

              <div className="rounded-2xl border bg-[#FAF8F2] p-6 shadow-sm">
                <h3 className="text-xl font-bold text-[#0B2F24]">
                  Infrastructure Projects
                </h3>

                <p className="mt-3 leading-7 text-gray-600">
                  Machinery for infrastructure development,
                  maintenance and large-scale construction projects.
                </p>
              </div>

              <div className="rounded-2xl border bg-[#FAF8F2] p-6 shadow-sm">
                <h3 className="text-xl font-bold text-[#0B2F24]">
                  Industrial Applications
                </h3>

                <p className="mt-3 leading-7 text-gray-600">
                  Equipment used for industrial sites, material
                  handling, maintenance and general commercial work.
                </p>
              </div>

              <div className="rounded-2xl border bg-[#FAF8F2] p-6 shadow-sm">
                <h3 className="text-xl font-bold text-[#0B2F24]">
                  Agricultural & General Use
                </h3>

                <p className="mt-3 leading-7 text-gray-600">
                  Selected construction machines may also be suited
                  to agricultural, property development and general
                  contracting applications.
                </p>
              </div>

            </div>

          </div>

        </section>

        <section className="bg-[#FAF8F2]">

          <div className="mx-auto max-w-7xl px-6 py-16">

            <h2 className="text-3xl font-bold text-[#0B2F24]">
              Construction Equipment Available Across South Africa
            </h2>

            <p className="mt-5 max-w-4xl text-lg leading-8 text-gray-600">
              NEWTA Commercial Sales connects buyers with
              construction machinery and commercial assets available
              from sellers across South Africa. Availability changes
              as machines are sold and new assets are added.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">

              <Link
                href="/equipment/plant-machinery-for-sale-south-africa"
                className="rounded-xl bg-[#0B2F24] px-6 py-3 font-bold text-white transition hover:bg-green-900"
              >
                Plant & Machinery
              </Link>

              <Link
                href="/equipment/cranes-for-sale-south-africa"
                className="rounded-xl bg-[#0B2F24] px-6 py-3 font-bold text-white transition hover:bg-green-900"
              >
                Cranes
              </Link>

              <Link
                href="/equipment/agricultural-equipment-for-sale-south-africa"
                className="rounded-xl bg-[#0B2F24] px-6 py-3 font-bold text-white transition hover:bg-green-900"
              >
                Agricultural Equipment
              </Link>

            </div>

          </div>

        </section>

        <section className="bg-[#0B2F24] text-white">

          <div className="mx-auto max-w-7xl px-6 py-16 text-center">

            <h2 className="text-3xl font-bold md:text-4xl">
              Looking for Construction Equipment?
            </h2>

            <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-gray-300">
              Contact NEWTA Commercial Sales if you are looking for
              a particular machine or want more information about an
              available construction asset.
            </p>

            <Link
              href="/contact"
              className="mt-8 inline-block rounded-xl bg-[#D4AF37] px-8 py-4 font-bold text-[#0B2F24] shadow-lg transition hover:bg-[#C89B2C]"
            >
              Contact NEWTA
            </Link>

          </div>

        </section>

      </main>

      <Footer />
    </>
  );
}