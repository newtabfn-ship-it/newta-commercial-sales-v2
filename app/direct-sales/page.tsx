import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import { directSaleCategories } from "@/lib/directSales";
import { eligiblePublicPortfolios, portfolioPath } from "@/lib/directSalesPublicPortfolios";
import connectDB from "@/lib/mongodb";
import DirectSaleAsset from "@/models/DirectSaleAsset";
import AssetCard from "./AssetCard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Direct Asset Sales — Expressions of Interest (EOI)",
  description: "Browse NEWTA’s Direct Asset Sales — Expressions of Interest (EOI) listings and submit a private offer on commercial assets in South Africa.",
  alternates: { canonical: "/direct-sales" },
};

export default async function DirectSalesPage({ searchParams }: {
  searchParams: Promise<{ category?: string; subcategory?: string; page?: string }>;
}) {
  const params = await searchParams;
  const portfoliosPromise = eligiblePublicPortfolios().catch(() => []);
  const category = directSaleCategories.find(({ slug }) => slug === params.category);
  const subcategory = category?.subcategories.find(value => value.slug === params.subcategory);
  const page = Math.max(1, Math.min(1000, Math.trunc(Number(params.page) || 1)));
  const pageSize = 24;
  const pageUrl = (number: number) => {
    const query = new URLSearchParams();
    if (category) query.set("category", category.slug);
    if (subcategory) query.set("subcategory", subcategory.slug);
    if (number > 1) query.set("page", String(number));
    return query.size ? `/direct-sales?${query}` : "/direct-sales";
  };
  await connectDB();
  const assets = await DirectSaleAsset.find({
    status: "Published",
    $or: [{ closesAt: null }, { closesAt: { $gt: new Date() } }],
    ...(category ? { category: category.slug } : {}),
    ...(subcategory ? { subcategory: subcategory.slug } : {}),
  })
    .select("slug title location status closesAt askingPriceCents images")
    .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize + 1).lean();
  const portfolios = await portfoliosPromise;
  // Discovery is ordered by createdAt, then _id; editing never changes this order.
  const [featuredPortfolio, ...remainingPortfolios] = portfolios;
  const DirectSalesHeading = featuredPortfolio ? "h2" : "h1";
  return (
    <>
      <Navbar />
      <main className={featuredPortfolio ? "bg-[#FAF8F2] pt-44" : "bg-[#FAF8F2]"}>
        {featuredPortfolio && <section className="bg-[#0B2F24] px-6 py-7 text-white" aria-labelledby="featured-sales-portfolio">
          <div className="mx-auto max-w-7xl">
            <p className="text-sm font-bold tracking-wider text-[#D4AF37]">NEWTA COMMERCIAL SALES | SALES PORTFOLIO</p>
            {featuredPortfolio.sharingImageUrl && <Link href={portfolioPath(featuredPortfolio.slug)} aria-label={`View ${featuredPortfolio.title}`}>
              {/* Match the dedicated portfolio cover without cropping or a server-side image fetch. */}
              <img src={featuredPortfolio.sharingImageUrl} alt={featuredPortfolio.title + " — Sales Portfolio cover"} width={1200} height={800}
                referrerPolicy="no-referrer" decoding="async" className="mt-4 max-h-80 w-full rounded-xl object-contain" />
            </Link>}
            <h1 id="featured-sales-portfolio" className="mt-3 break-words text-3xl font-extrabold sm:text-4xl"><Link href={portfolioPath(featuredPortfolio.slug)}>{featuredPortfolio.title}</Link></h1>
            {featuredPortfolio.description && <p className="mt-4 max-w-4xl whitespace-pre-wrap break-words">{featuredPortfolio.description}</p>}
            <Link href={portfolioPath(featuredPortfolio.slug)} className="mt-5 inline-block rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-bold text-[#0B2F24] hover:bg-[#C89B2C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D4AF37]">VIEW SALES PORTFOLIO</Link>
          </div>
        </section>}
        <header className={featuredPortfolio ? "bg-[#0B2F24] py-7 text-left text-white" : "bg-[#0B2F24] pb-7 pt-48 text-left text-white sm:pt-44"}>
          <div className="mx-auto max-w-7xl px-6">
            <p className="text-sm font-bold tracking-wider text-[#D4AF37]">NEWTA COMMERCIAL SALES | DIRECT SALES — EXPRESSIONS OF INTEREST (EOI)</p>
            <DirectSalesHeading className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl xl:text-5xl">
              SEE THE PRICE. MAKE YOUR OFFER.
            </DirectSalesHeading>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-gray-100">
              Every asset has an advertised price. Submit your offer online. NEWTA discusses it with the seller and gets back to you.
            </p>
            <a href="#direct-assets" className="mt-5 inline-block rounded-lg bg-[#D4AF37] px-5 py-3 text-sm font-bold text-[#0B2F24] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D4AF37]">
              VIEW ASSETS &amp; MAKE AN OFFER
            </a>
            <ol aria-label="How Direct Sales works" className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/20 pt-4 text-sm font-semibold sm:flex sm:flex-wrap sm:gap-5">
              {["Find Asset", "See Price", "Make Offer", "Get Feedback"].map((step, index) => (
                <li key={step} className="flex items-center gap-3">
                  <span>{step}</span>
                  {index < 3 && <span aria-hidden="true" className="text-[#D4AF37]">→</span>}
                </li>
              ))}
            </ol>
          </div>
        </header>
        <section className="mx-auto max-w-7xl px-6 py-7" aria-labelledby="direct-assets">
          <h2 id="direct-assets" className="scroll-mt-52 text-2xl font-bold text-[#0B2F24]">Available Direct Sales Assets</h2>
          <nav aria-label="Direct Sales categories" className="my-6 flex flex-wrap gap-2">
            {[{ slug: "", name: "All categories" }, ...directSaleCategories].map(({ slug, name }) => (
              <Link key={slug} href={slug ? `/direct-sales?category=${slug}` : "/direct-sales"}
                aria-current={(category?.slug ?? "") === slug ? "page" : undefined}
                className="rounded-lg border border-[#0B2F24] px-4 py-2 text-[#0B2F24] aria-[current=page]:bg-[#0B2F24] aria-[current=page]:text-white">
                {name}
              </Link>
            ))}
          </nav>
          {category && category.subcategories.length > 0 && <nav aria-label="Direct Sales subcategories" className="my-6 flex flex-wrap gap-2">
            {[{ slug: "", name: "All subcategories" }, ...category.subcategories].map(({ slug, name }) => (
              <Link key={slug} href={`/direct-sales?${new URLSearchParams({ category: category.slug, ...(slug ? { subcategory: slug } : {}) })}`}
                aria-current={(subcategory?.slug ?? "") === slug ? "page" : undefined}
                className="rounded-lg border border-[#0B2F24] px-4 py-2 text-[#0B2F24] aria-[current=page]:bg-[#0B2F24] aria-[current=page]:text-white">
                {name}
              </Link>
            ))}
          </nav>}
          {!assets.length && <p>No assets are open for offers in this selection. Please check back soon.</p>}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {assets.slice(0, pageSize).map(asset => <AssetCard key={String(asset._id)} asset={asset} />)}
          </div>
          <nav aria-label="Asset pages" className="mt-8 flex gap-5">
            {page > 1 && <Link className="underline" href={pageUrl(page - 1)}>Previous page</Link>}
            {assets.length > pageSize && page < 1000 && <Link className="underline" href={pageUrl(page + 1)}>Next page</Link>}
          </nav>
        </section>
        {remainingPortfolios.length > 0 && <section className="mx-auto max-w-7xl px-6 py-8" aria-labelledby="sales-portfolios">
          <h2 id="sales-portfolios" className="text-2xl font-bold text-[#0B2F24]">More Sales Portfolios</h2>
          <p className="mt-2">Browse Sales Portfolios with assets currently open for offers.</p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {remainingPortfolios.map(portfolio => <article key={portfolio.id} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#D4AF37]/50 bg-white">
              <Link href={portfolioPath(portfolio.slug)} aria-label={`View ${portfolio.title}`} className="block h-72 bg-[#FAF8F2] p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D4AF37]">
                {/* Native image preserves the approved URL without a server-side image fetch. */}
                {portfolio.sharingImageUrl ? <img src={portfolio.sharingImageUrl} alt={portfolio.title + " — Sales Portfolio cover"}
                  width={1200} height={800} loading="lazy" decoding="async" referrerPolicy="no-referrer"
                  className="h-full w-full object-contain" /> :
                  <span className="flex h-full items-center justify-center text-center text-xl font-bold text-[#0B2F24]">Sales Portfolio</span>}
              </Link>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="break-words text-xl font-bold text-[#0B2F24]"><Link href={portfolioPath(portfolio.slug)} className="underline">{portfolio.title}</Link></h3>
                {portfolio.description && <p className="mt-3 break-words">{portfolio.description.slice(0, 180)}{portfolio.description.length > 180 ? "…" : ""}</p>}
                <div className="mt-auto pt-5">
                  <Link href={portfolioPath(portfolio.slug)} className="inline-block w-full rounded-lg bg-[#D4AF37] px-5 py-3 text-center text-sm font-bold text-[#0B2F24] hover:bg-[#C89B2C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B2F24]">VIEW SALES PORTFOLIO</Link>
                </div>
              </div>
            </article>)}
          </div>
        </section>}
      </main>
      <Footer contactChannel="direct_sales" />
    </>
  );
}
