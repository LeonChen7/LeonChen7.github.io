import { Entry } from "../components/Entry";
import news from "../content/news.json";
import { formatDate, withLinks } from "../lib/format";
import { Item } from "../motion/Reveal";

export const isEmpty = () => news.length === 0;

export function News() {
  return (
    <div className="stack-y">
      {news.map((entry) => (
        <Item key={entry.date + entry.text}>
          <Entry title={withLinks(entry.text)} meta={formatDate(entry.date)} />
        </Item>
      ))}
    </div>
  );
}
