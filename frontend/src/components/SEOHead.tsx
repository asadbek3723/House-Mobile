import { Helmet } from "react-helmet-async";

interface SEOHeadProps {
    title: string;
    description: string;
    canonical?: string;
    ogImage?: string;
    ogType?: "website" | "product" | "article";
    noindex?: boolean;
    structuredData?: object;
}

export function SEOHead({
    title,
    description,
    canonical,
    ogImage,
    ogType = "website",
    noindex = false,
    structuredData,
}: SEOHeadProps) {
    const fullTitle = `${title} | House Mobile`;
    const siteUrl = "https://housemobile.uz";
    const defaultImage = `${siteUrl}/og-image.png`;

    return (
        <Helmet>
            <title>{fullTitle}</title>
            <meta name="description" content={description} />
            {noindex && <meta name="robots" content="noindex, nofollow" />}
            {canonical && <link rel="canonical" href={`${siteUrl}${canonical}`} />}

            {/* Open Graph */}
            <meta property="og:title" content={fullTitle} />
            <meta property="og:description" content={description} />
            <meta property="og:type" content={ogType} />
            {canonical && <meta property="og:url" content={`${siteUrl}${canonical}`} />}
            <meta property="og:image" content={ogImage ?? defaultImage} />
            <meta property="og:site_name" content="House Mobile" />
            <meta property="og:locale" content="uz_UZ" />
            <meta property="og:locale:alternate" content="ru_RU" />

            {/* Twitter */}
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={fullTitle} />
            <meta name="twitter:description" content={description} />
            <meta name="twitter:image" content={ogImage ?? defaultImage} />

            {/* hreflang */}
            {canonical && (
                <>
                    <link rel="alternate" hrefLang="uz" href={`${siteUrl}${canonical}`} />
                    <link rel="alternate" hrefLang="ru" href={`${siteUrl}/ru${canonical}`} />
                    <link rel="alternate" hrefLang="x-default" href={`${siteUrl}${canonical}`} />
                </>
            )}

            {/* Structured Data */}
            {structuredData && (
                <script type="application/ld+json">
                    {JSON.stringify(structuredData)}
                </script>
            )}
        </Helmet>
    );
}
