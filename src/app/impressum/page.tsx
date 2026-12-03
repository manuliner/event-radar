import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Impressum — Event Radar",
  description:
    "Impressum und Haftungsausschluss für Event Radar, einschließlich Inhalte fremder Websites.",
};

export default function ImpressumPage() {
  return (
    <div className="relative flex flex-1 flex-col">
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        aria-hidden
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(20,90,100,0.18),_transparent_55%),linear-gradient(180deg,#f3efe6_0%,#e7eef0_48%,#d9e4e6_100%)]" />
        <div className="absolute inset-0 opacity-[0.35] [background-image:repeating-linear-gradient(105deg,transparent_0_2px,rgba(20,40,45,0.03)_2px_3px)]" />
      </div>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:px-8 sm:py-16">
        <p className="text-sm tracking-[0.2em] text-[var(--ink-muted)] uppercase">
          Rechtliches
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl leading-[0.95] tracking-tight text-[var(--ink)] sm:text-5xl">
          Impressum
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--ink-muted)]">
          Angaben zum Diensteanbieter und Haftungsausschluss — insbesondere für
          Inhalte fremder Websites, die Event Radar nur zusammenfasst und
          verlinkt.
        </p>

        <div className="mt-10 space-y-10 text-base leading-relaxed text-[var(--ink)]">
          <section aria-labelledby="anbieter">
            <h2
              id="anbieter"
              className="font-[family-name:var(--font-display)] text-2xl tracking-tight"
            >
              Angaben gemäß § 5 DDG
            </h2>
            <div className="mt-4 space-y-1 text-[var(--ink-muted)]">
              <p className="text-[var(--ink)]">Manuel Hüttel</p>
              <p>
                E-Mail:{" "}
                <a
                  className="text-[var(--signal)] underline-offset-2 hover:underline"
                  href="mailto:huettel.m@gmail.com"
                >
                  huettel.m@gmail.com
                </a>
              </p>
              <p>
                Website:{" "}
                <a
                  className="text-[var(--signal)] underline-offset-2 hover:underline"
                  href="https://radar.loco.vision"
                  rel="noopener noreferrer"
                >
                  radar.loco.vision
                </a>
              </p>
            </div>
            <p className="mt-4 text-[var(--ink-muted)]">
              Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV: Manuel Hüttel.
            </p>
          </section>

          <section aria-labelledby="fremde-inhalte">
            <h2
              id="fremde-inhalte"
              className="font-[family-name:var(--font-display)] text-2xl tracking-tight"
            >
              Haftungsausschluss für Inhalte fremder Websites
            </h2>
            <div className="mt-4 space-y-4 text-[var(--ink-muted)]">
              <p>
                Event Radar ist eine persönliche Übersicht. Die angezeigten
                Termine, Titel, Orte, Zeiten und Beschreibungen stammen aus
                öffentlich erreichbaren Programm- und Aggregator-Seiten Dritter
                (unter anderem Venue-Websites sowie Aggregatoren wie Keep
                Karlsruhe Boring und Karlsruher Kind). Event Radar erstellt diese
                fremden Inhalte nicht selbst und hat keinen Einfluss darauf, ob
                sie vollständig, aktuell oder zutreffend sind.
              </p>
              <p>
                Für die Inhalte der jeweiligen Ausgangsseiten sind ausschließlich
                deren Anbieter oder Betreiber verantwortlich. Das gilt auch für
                alle von Event Radar gesetzten Links zu diesen Seiten. Eine
                Haftung für illegale, fehlerhafte oder unvollständige fremde
                Inhalte sowie für Schäden aus der Nutzung oder Nichtnutzung
                solcher Informationen ist ausgeschlossen — es haftet allein der
                jeweilige Seitenbetreiber.
              </p>
              <p>
                Eine dauerhafte inhaltliche Kontrolle der eingebundenen oder
                verlinkten Fremdseiten ist ohne konkrete Hinweise auf eine
                Rechtsverletzung nicht zumutbar. Werden Rechtsverletzungen
                bekannt, entfernen wir betroffene Einträge oder Links umgehend.
              </p>
            </div>
          </section>

          <section aria-labelledby="eigene-inhalte">
            <h2
              id="eigene-inhalte"
              className="font-[family-name:var(--font-display)] text-2xl tracking-tight"
            >
              Haftung für eigene Inhalte
            </h2>
            <div className="mt-4 space-y-4 text-[var(--ink-muted)]">
              <p>
                Die eigenen Inhalte dieser Website wurden mit größtmöglicher
                Sorgfalt zusammengestellt. Für Richtigkeit, Vollständigkeit und
                Aktualität — insbesondere der aus Fremdquellen übernommenen
                Event-Daten — wird dennoch keine Gewähr übernommen.
              </p>
              <p>
                Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene
                Inhalte nach den allgemeinen Gesetzen verantwortlich. Nach
                §§ 8 bis 10 DDG sind wir nicht verpflichtet, übermittelte oder
                gespeicherte fremde Informationen zu überwachen oder nach
                Umständen zu forschen, die auf eine rechtswidrige Tätigkeit
                hinweisen. Verpflichtungen zur Entfernung oder Sperrung nach den
                allgemeinen Gesetzen bleiben unberührt. Eine Haftung hierfür ist
                erst ab Kenntnis einer konkreten Rechtsverletzung möglich.
              </p>
            </div>
          </section>

          <section aria-labelledby="urheberrecht">
            <h2
              id="urheberrecht"
              className="font-[family-name:var(--font-display)] text-2xl tracking-tight"
            >
              Urheberrecht
            </h2>
            <div className="mt-4 space-y-4 text-[var(--ink-muted)]">
              <p>
                Die durch den Seitenbetreiber erstellten eigenen Inhalte und
                Werke auf diesen Seiten unterliegen dem deutschen Urheberrecht.
                Soweit Inhalte nicht vom Betreiber stammen, werden die Rechte
                Dritter beachtet; fremde Event-Angaben sind als aus
                Drittquellen stammend erkennbar und mit Quell-Links versehen.
              </p>
              <p>
                Werden Rechtsverletzungen bekannt, bitten wir um Hinweis und
                entfernen die betroffenen Inhalte umgehend.
              </p>
            </div>
          </section>

          <p className="pt-2">
            <Link
              href="/"
              className="text-[var(--signal)] underline-offset-2 hover:underline"
            >
              ← Zurück zum Feed
            </Link>
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
