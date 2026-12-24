import { CONTACT, CONTACT_LABEL, FOUNDER, FOUNDER_PROFILES, FOUNDER_URL, LICENSE, PRODUCT_NAME, SITE_URL } from "@/lib/site";
import { HOME, pageUrl, shareImageUrl, type SitePage } from "@/lib/pages";
import { FR_HOME } from "@/lib/fr";

// THE SITE'S STRUCTURED DATA: the organisation, the site as an entity (the name Google shows above a result) and the
// product, free (an offer at 0: the hosted app costs nothing today), and the home's questions as a FAQPage, word for
// word what the page shows (app/page.tsx FAQ).
const DESCRIPTION =
  `${PRODUCT_NAME} is an open-source CRM (${LICENSE}) built for AI assistants, which run it through MCP: it keeps one page per person with every email address, number and profile they use, and fills itself from anything with an MCP or a webhook: mail, chat, calls, bookings, forms, payments, support. Any assistant reads it and writes to it: who is who, what was said, what was promised.`;

export function StructuredData({ faq }: { faq: readonly { q: string; a: string }[] }) {
  const json = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: PRODUCT_NAME,
        url: SITE_URL,
        logo: `${SITE_URL}/icon.svg`,
        contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: CONTACT_LABEL, url: CONTACT },
        description: DESCRIPTION,
        founder: { "@id": `${SITE_URL}/#founder` },
      },
      {
        "@type": "Person",
        "@id": `${SITE_URL}/#founder`,
        name: FOUNDER,
        url: FOUNDER_URL,
        image: `${SITE_URL}/brand/founder.jpg`,
        jobTitle: "Founder",
        worksFor: { "@id": `${SITE_URL}/#organization` },
        sameAs: FOUNDER_PROFILES,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: PRODUCT_NAME,
        url: SITE_URL,
        inLanguage: "en",
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        url: SITE_URL,
        name: HOME.title,
        description: HOME.description,
        inLanguage: "en",
        datePublished: HOME.published,
        dateModified: HOME.updated,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#software` },
        primaryImageOfPage: { "@type": "ImageObject", url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630 },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#software`,
        name: PRODUCT_NAME,
        url: SITE_URL,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        isAccessibleForFree: true,
        license: `https://spdx.org/licenses/${LICENSE}.html`,
        offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
        description: DESCRIPTION,
        image: `${SITE_URL}/opengraph-image`,
        author: { "@id": `${SITE_URL}/#founder` },
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#faq`,
        mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
  // eslint-disable-next-line react/no-danger -- JSON-LD is a script body; `<` is escaped so no text can close the tag
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, "\\u003c") }} />;
}

// A PAGE BELOW THE HOME (a BreadcrumbList and a WebPage per page): the page as part of the site, its breadcrumb
// home > page, or home > parent > page when it has one (a channel page under /channels). `article`: the page is a
// guide, a TechArticle with its H1 as the headline, its share card as the image and the founder as its author.
// `howTo`: the steps the page shows, in order, word for word. `collection`: the pages a hub lists, as an ItemList.
// `faq`: the questions the page shows, word for word.
export type HowTo = { name: string; steps: readonly { name: string; text: string }[] };

export function PageStructuredData({ page, parent, faq, article, howTo, collection }: { page: SitePage; parent?: SitePage; faq?: readonly { q: string; a: string }[]; article?: string; howTo?: HowTo; collection?: readonly SitePage[] }) {
  const url = pageUrl(page);
  const home = page.lang ? FR_HOME : HOME;
  const trail = [...(page.path === home.path ? [] : [home]), ...(parent ? [parent] : []), page];
  const inLanguage = page.lang ?? "en";
  const image = { "@type": "ImageObject", url: shareImageUrl(page), width: 1200, height: 630, caption: page.card.alt };
  const json = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": collection ? "CollectionPage" : "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: page.title,
        description: page.description,
        inLanguage,
        datePublished: page.published,
        dateModified: page.updated,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#software` },
        publisher: { "@id": `${SITE_URL}/#organization` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        primaryImageOfPage: image,
        ...(collection
          ? { mainEntity: { "@type": "ItemList", numberOfItems: collection.length, itemListElement: collection.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, url: pageUrl(c) })) } }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: pageUrl(t) })),
      },
      ...(article
        ? [{
            "@type": "TechArticle",
            "@id": `${url}#article`,
            headline: article,
            description: page.description,
            inLanguage,
            datePublished: page.published,
            dateModified: page.updated,
            image,
            mainEntityOfPage: { "@id": `${url}#webpage` },
            author: { "@id": `${SITE_URL}/#founder` },
            publisher: { "@id": `${SITE_URL}/#organization` },
          }]
        : []),
      ...(howTo
        ? [{
            "@type": "HowTo",
            "@id": `${url}#howto`,
            name: howTo.name,
            inLanguage,
            mainEntityOfPage: { "@id": `${url}#webpage` },
            step: howTo.steps.map((st, i) => ({ "@type": "HowToStep", position: i + 1, name: st.name, text: st.text })),
          }]
        : []),
      ...(faq?.length
        ? [{
            "@type": "FAQPage",
            "@id": `${url}#faq`,
            mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }]
        : []),
    ],
  };
  // eslint-disable-next-line react/no-danger -- JSON-LD is a script body; `<` is escaped so no text can close the tag
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, "\\u003c") }} />;
}
