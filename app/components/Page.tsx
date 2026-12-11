import type { ReactNode } from "react";
import { Header } from "./Header";

/** The frame every page sits in: one narrow column with the header on top. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={className ? `page ${className}` : "page"}>
      <Header />
      <main>{children}</main>
    </div>
  );
}
