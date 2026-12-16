import { Geist, Geist_Mono } from "next/font/google";
import TeamSquadCollapse from "@/components/collapse/TeamSquadCollapse";
import moment from "moment";
import { useCallback, useState } from "react";
import { clsx } from "clsx";
import DartsliveFormation from "@/components/formation/DartsliveFormation";
import PhoenixFormation from "@/components/formation/PhoenixFormation";
import Head from "next/head";
import LeagueFormationEditor from "@/components/formation/LeagueFormationEditor";
import IosInstallGuide from "@/components/IosInstallGuide";
import IphoneSafariNotice from "@/components/IphoneSafariNotice";
import FormationSharingPanel from "@/components/formation/FormationSharingPanel";
import { ITeamMember, TLeague } from "@/types/team.type";
import { IFormationShareBundle } from "@/services/formation-sharing.service";
import OpponentFormationView from "@/components/formation/OpponentFormationView";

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
  const [isEditingFormation, setIsEditingFormation] = useState(false);
  const [lineupsByLeague, setLineupsByLeague] = useState<
    Partial<Record<TLeague, (ITeamMember | null)[][]>>
  >({});
  const [receivedFormation, setReceivedFormation] = useState<IFormationShareBundle | null>(null);

  const handleMemberUpdated = () => {
    // Handle member update logic here
    setRefreshKey(prevKey => prevKey + 1);
  };

  const handleDartsliveLineupsChange = useCallback((lineups: (ITeamMember | null)[][]) => {
    setLineupsByLeague((previous) => ({ ...previous, DARTSLIVE: lineups }));
  }, []);
  const handlePhoenixLineupsChange = useCallback((lineups: (ITeamMember | null)[][]) => {
    setLineupsByLeague((previous) => ({ ...previous, PHOENIX: lineups }));
  }, []);

  return (
    <div
      className={`${geistSans.className} ${geistMono.className} w-full bg-slate-950`}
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
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>
      <div className="flex w-full flex-col min-h-dvh">
        <IphoneSafariNotice />
        <header className="border-b border-slate-800 px-4 py-2 sm:px-6 lg:px-10">
          <div className="flex items-center justify-center">
            <h1 className="text-lg font-bold text-slate-200">
              Next Formation EZ
            </h1>
          </div>
          <div className="flex justify-center">
            <IosInstallGuide />
          </div>
          <div className="grid grid-cols-2 items-center justify-items-center mt-2 text-xs text-slate-500">
            <div className={clsx(currentLeague === 'DARTSLIVE' ? 'font-bold text-slate-200 underline' : '', 'cursor-pointer')} onClick={() => { setCurrentLeague('DARTSLIVE') }}>Dartslive</div>
            <div className={clsx(currentLeague === 'PHOENIX' ? 'font-bold text-slate-200 underline' : '', 'cursor-pointer')} onClick={() => { setCurrentLeague('PHOENIX') }}>Phoenix Darts</div>
          </div>
        </header>

        <main className="px-4 py-4 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
          <div className="mx-auto w-full max-w-7xl space-y-2">
            <TeamSquadCollapse league={currentLeague} onMemberUpdated={handleMemberUpdated} />
            {isEditingFormation ? (
              <LeagueFormationEditor
                league={currentLeague}
                onCancel={() => setIsEditingFormation(false)}
                onSaved={() => {
                  setIsEditingFormation(false);
                  setRefreshKey((key) => key + 1);
                }}
              />
            ) : (
              <>
                <FormationSharingPanel
                  league={currentLeague}
                  lineups={lineupsByLeague[currentLeague]}
                  onReceivedFormationChange={setReceivedFormation}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsEditingFormation(true)}
                    className="rounded border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    Edit formation
                  </button>
                </div>
                {receivedFormation?.league === currentLeague ? (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <section className="min-w-0">
                      <h2 className="mb-2 font-semibold text-slate-200">My formation</h2>
                      {currentLeague === 'DARTSLIVE' ? (
                        <DartsliveFormation
                          league="DARTSLIVE"
                          refreshKey={refreshKey}
                          onLineupsChange={handleDartsliveLineupsChange}
                        />
                      ) : (
                        <PhoenixFormation
                          league="PHOENIX"
                          refreshKey={refreshKey}
                          onLineupsChange={handlePhoenixLineupsChange}
                        />
                      )}
                    </section>
                    <OpponentFormationView formation={receivedFormation} />
                  </div>
                ) : currentLeague === 'DARTSLIVE' ? (
                  <DartsliveFormation
                    league="DARTSLIVE"
                    refreshKey={refreshKey}
                    onLineupsChange={handleDartsliveLineupsChange}
                  />
                ) : (
                  <PhoenixFormation
                    league="PHOENIX"
                    refreshKey={refreshKey}
                    onLineupsChange={handlePhoenixLineupsChange}
                  />
                )}
              </>
            )}
          </div>
        </main>

        <footer className="border-t border-slate-800 bg-slate-900 px-4 py-3 sm:px-6 lg:px-10 text-center mt-auto">
          Powered by Holiday @ {moment().year()}
        </footer>
      </div>
    </div>
  );
}
