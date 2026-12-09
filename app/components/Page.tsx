import type { ReactNode } from "react";
import { Header } from "./Header";

/** The frame every page sits in: one narrow column with the header on top. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <Header />
      <main>{children}</main>
    </div>
  );
}
