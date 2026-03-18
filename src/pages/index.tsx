import { Geist, Geist_Mono } from "next/font/google";
import TeamSquadCollapse from "@/components/collapse/TeamSquadCollapse";
import moment from "moment";
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import DartsliveFormation from "@/components/formation/DartsliveFormation";
import PhoenixFormation from "@/components/formation/PhoenixFormation";
import { initGames } from "@/services/league-game.service";
import Head from "next/head";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export default function Home() {
  const basePath = process.env.NODE_ENV === "production" ? "/next-formation-ez" : "";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://holiday526.github.io";
  const canonicalUrl = `${siteUrl}${basePath}/`;

  const [currentLeague, setCurrentLeague] = useState<'DARTSLIVE' | 'PHOENIX'>('DARTSLIVE');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    void Promise.all([
      initGames({ league: 'DARTSLIVE' }),
      initGames({ league: 'PHOENIX' }),
    ]).catch((error) => {
      console.error('Failed to initialize league games', error);
    });
  }, []);

  const handleMemberUpdated = () => {
    // Handle member update logic here
    setRefreshKey(prevKey => prevKey + 1);
  };

  return (
    <div
      className={`${geistSans.className} ${geistMono.className} min-h-dvh w-full bg-slate-950`}
    >
      <Head>
        <title>Next Formation EZ | Darts Team Formation Planner</title>
        <meta
          name="description"
          content="Plan DARTSLIVE and Phoenix team formations, manage team squads, and optimize game lineups quickly."
        />
        <meta name="robots" content="index,follow" />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content="Next Formation EZ" />
        <meta
          property="og:description"
          content="Darts team formation planner for DARTSLIVE and Phoenix leagues."
        />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonicalUrl} />
      </Head>
      <div className="flex min-h-dvh w-full flex-col">
        <header className="border-b border-slate-800 px-4 py-2 sm:px-6 lg:px-10">
          <div className="flex items-center justify-center">
            <h1 className="text-lg font-bold text-slate-200">
              Next Formation EZ
            </h1>
          </div>
          <div className="grid grid-cols-2 items-center justify-items-center mt-2 text-xs text-slate-500">
            <div className={clsx(currentLeague === 'DARTSLIVE' ? 'font-bold text-slate-200 underline' : '', 'cursor-pointer')} onClick={() => { setCurrentLeague('DARTSLIVE') }}>Dartslive</div>
            <div className={clsx(currentLeague === 'PHOENIX' ? 'font-bold text-slate-200 underline' : '', 'cursor-pointer')} onClick={() => { setCurrentLeague('PHOENIX') }}>Phoenix Darts</div>
          </div>
        </header>

        <main className="flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
          <div className="mx-auto w-full max-w-7xl space-y-2">
            <TeamSquadCollapse league={currentLeague} onMemberUpdated={handleMemberUpdated} />
            <div className={currentLeague === 'DARTSLIVE' ? '' : 'hidden'}>
              <DartsliveFormation league="DARTSLIVE" refreshKey={refreshKey} />
            </div>
            <div className={currentLeague === 'PHOENIX' ? '' : 'hidden'}>
              <PhoenixFormation league="PHOENIX" refreshKey={refreshKey} />
            </div>
          </div>
        </main>

        <footer className="border-t border-slate-800 bg-slate-900 px-4 py-3 sm:px-6 lg:px-10 text-center">
          Powered by Holiday @ {moment().year()}
        </footer>
      </div>
    </div>
  );
}
