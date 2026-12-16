This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/pages/api-reference/create-next-app).

## Project Notes

- The home experience is mobile-first (`viewport-fit=cover`) and optimized for phone screens first, with larger breakpoints layered on top.
- Formation components are rendered only for the selected league to avoid unnecessary first-load background work.
- Use **Edit formation** to add, remove, reorder, rename, and resize games, configure female-only games and games that require at least one female player, and assign Dartslive games to Parts 1–3. Saved formations are stored locally in the browser with IndexedDB and remain available after closing the app.
- **Securely share formation** exchanges public keys and encrypts the selected league's rules, roster, and current lineup as copyable text. Dartslive shares one selected part at a time; all positions in that part must be assigned. Phoenix shares require every position across all games to be assigned. It uses browser Web Crypto (ECDH P-256 + AES-GCM); private keys remain on-device, and no server is used. Importing an opponent's encrypted formation keeps it separate from your own. Renewing your key makes previously received shares unreadable, so exchange public keys again after renewal.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### Security check

Run:

```bash
npm audit --omit=dev
```

to verify production dependency vulnerabilities.

You can start editing the page by modifying `pages/index.tsx`. The page auto-updates as you edit the file.

[API routes](https://nextjs.org/docs/pages/building-your-application/routing/api-routes) can be accessed on [http://localhost:3000/api/hello](http://localhost:3000/api/hello). This endpoint can be edited in `pages/api/hello.ts`.

The `pages/api` directory is mapped to `/api/*`. Files in this directory are treated as [API routes](https://nextjs.org/docs/pages/building-your-application/routing/api-routes) instead of React pages.

This project uses [`next/font`](https://nextjs.org/docs/pages/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn-pages-router) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/pages/building-your-application/deploying) for more details.
