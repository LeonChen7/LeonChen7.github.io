import profile from "../content/profile.json";

interface Props {
  nav: { id: string; title: string }[];
  /**
   * When the live dog is on (see Shepherd.tsx), the top-left corner is kept
   * free as its seat. Otherwise the header holds only the nav.
   */
  liveDog?: boolean;
}

export function Header({ nav, liveDog = false }: Props) {
  return (
    <header className="header">
      {liveDog && <span className="header__home" data-dog-home aria-hidden="true" />}
      <nav aria-label="Primary" className="header__nav">
        {nav.map((item) => (
          <a key={item.id} href={`/#${item.id}`}>
            {item.title}
          </a>
        ))}
        {profile.cv && (
          <a href={profile.cv} className="header__cv">
            CV ↗
          </a>
        )}
      </nav>
    </header>
  );
}
