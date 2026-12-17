import { Link } from "react-router-dom";
import { Logo } from "./Logo";

const REGULAMENT =
  "Regulament Baza Sportivă USV:\n1. Rezervările se fac cu maxim 14 zile în avans.\n2. Studenții au limita de 3 rezervări pe lună calendaristică.\n3. Anularea gratuită se poate face cu minim 2 ore înainte de ora de începere.\n4. La 2 neprezentări, contul este blocat automat până la deblocarea de către administrator.";

export function AppFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto bg-ink text-paper">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 pt-14 pb-8 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-5 space-y-3">
          <Logo tone="paper" />
          <p className="max-w-sm text-sm leading-relaxed text-paper/60">
            Baza sportivă a Universității „Ștefan cel Mare” din Suceava. Terenuri și bazin, deschise zilnic între
            08:00 și 22:00.
          </p>
        </div>

        <nav className="md:col-span-3 md:col-start-7" aria-label="Linkuri subsol">
          <p className="mb-3 text-xs font-semibold text-paper/70">Platformă</p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/facilitati" className="link-draw pb-0.5 text-paper/85 hover:text-paper">
                Facilități
              </Link>
            </li>
            <li>
              <Link to="/rezerva" className="link-draw pb-0.5 text-paper/85 hover:text-paper">
                Rezervă un interval
              </Link>
            </li>
            <li>
              <Link to="/rezervarile-mele" className="link-draw pb-0.5 text-paper/85 hover:text-paper">
                Rezervările mele
              </Link>
            </li>
          </ul>
        </nav>

        <div className="md:col-span-3">
          <p className="mb-3 text-xs font-semibold text-paper/70">Contact</p>
          <ul className="space-y-2 text-sm">
            <li>
              <a href="mailto:baza.sportiva@usv.ro" className="link-draw pb-0.5 text-paper/85 hover:text-paper">
                baza.sportiva@usv.ro
              </a>
            </li>
            <li className="text-paper/60">Campus 1, Str. Universității, Suceava</li>
            <li>
              <a
                href="#regulament"
                onClick={(e) => {
                  e.preventDefault();
                  alert(REGULAMENT);
                }}
                className="link-draw pb-0.5 text-paper/85 hover:text-paper"
              >
                Regulament
              </a>
            </li>
          </ul>
        </div>

        <div className="md:col-span-12 flex flex-col gap-2 border-t border-paper/10 pt-6 text-xs text-paper/70 sm:flex-row sm:justify-between">
          <p>© {currentYear} USV Sport · Universitatea „Ștefan cel Mare” din Suceava</p>
          <p>Rezervări online pentru studenți și cadre didactice</p>
        </div>

        <p className="md:col-span-12 text-[11px] leading-relaxed text-paper/70">
          Fotografii: Mgeoffroy, MargaritaAnisimova, TheRegentsInternationalSchoolBangkok, SaHUoeu WHSK SHA ·
          Wikimedia Commons,{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/deed.ro"
            target="_blank"
            rel="noreferrer"
            className="link-draw pb-0.5 text-paper/85 hover:text-paper"
          >
            CC BY-SA
          </a>
          , decupate și redimensionate.
        </p>
      </div>
    </footer>
  );
}

export default AppFooter;
