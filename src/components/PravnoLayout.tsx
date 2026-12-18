/* Port pravno/layout.blade.php — ljuska pravnih stranica. */

export default function PravnoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="top">
        <a href="/" className="logo">
          tejla<span>.</span>
        </a>
        <a href="/" className="back">
          &larr; Natrag
        </a>
      </header>

      <main className="doc">{children}</main>

      <footer className="foot foot--doc">
        <ul className="foot__links">
          <li>
            <a href="/privatnost">Privatnost</a>
          </li>
          <li>
            <a href="/pohrana">Pohrana na uređaju</a>
          </li>
          <li>
            <a href="/uvjeti">Uvjeti korištenja</a>
          </li>
          <li>
            <a href="/pretplata">Uvjeti pretplate</a>
          </li>
          <li>
            <a href="/za-djecu">Za djecu</a>
          </li>
          <li>
            <a href="/pisani-prigovor">Pisani prigovor</a>
          </li>
          <li>
            <a href="/raskid">Obrazac za raskid</a>
          </li>
          <li>
            <a href="/cesta-pitanja">Česta pitanja</a>
          </li>
          <li>
            <a href="/kontakt">Kontakt</a>
          </li>
        </ul>
        <p className="foot__legal">
          HAJDI, obrt za usluge &nbsp;·&nbsp; Zeleni vijenac 30, 10360 Sesvete &nbsp;·&nbsp; OIB:
          89980085111 &nbsp;·&nbsp; <a href="mailto:tejla@tejla.app">tejla@tejla.app</a>
        </p>
        <p>&copy; {new Date().getFullYear()}. HAJDI, obrt za usluge.</p>
      </footer>
    </>
  );
}
