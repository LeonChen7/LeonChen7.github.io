import { Link, NavLink } from "react-router";
import profile from "../content/profile.json";
import { siteConfig } from "../site.config";

/** Name on the left, a few plain links on the right. */
export function Header() {
  return (
    <header className="header">
      <Link to="/" className="header__name">
        {profile.name}
      </Link>
      <nav aria-label="Primary" className="header__nav">
        {siteConfig.nav.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === "/"}>
            {item.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
