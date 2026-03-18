import type { GetServerSideProps } from "next";

const getBasePath = () => (process.env.NODE_ENV === "production" ? "/next-formation-ez" : "");

const getSiteUrl = () => {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured && configured.trim().length > 0) return configured.replace(/\/$/, "");
  return "https://holiday526.github.io";
};

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const siteUrl = getSiteUrl();
  const basePath = getBasePath();

  const body = [
    "User-agent: *",
    "Allow: /",
    `Sitemap: ${siteUrl}${basePath}/sitemap.xml`,
  ].join("\n");

  res.setHeader("Content-Type", "text/plain");
  res.write(body);
  res.end();

  return { props: {} };
};

export default function RobotsTxt() {
  return null;
}
