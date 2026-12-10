import type { ComponentType } from "react";

interface NoteFile {
  default: ComponentType;
  frontmatter?: { title?: string; date?: unknown; summary?: string; parent?: string; status?: string };
}

export interface NoteTranslation {
  title: string;
  summary: string;
  Body: ComponentType;
}

export interface Note {
  slug: string;
  title: string;
  date: string;
  summary: string;
  parent?: string;
  status?: string;
  children: Note[];
  Body: ComponentType;
  zh?: NoteTranslation;
}

// Every .mdx file in app/content/notes, except ones starting with "_" or sibling *.zh.mdx translations.
const files = import.meta.glob<NoteFile>(
  ["../content/notes/*.mdx", "!../content/notes/_*.mdx", "!../content/notes/*.zh.mdx"],
  { eager: true },
);

const zhFiles = import.meta.glob<NoteFile>(
  ["../content/notes/*.zh.mdx", "!../content/notes/_*.zh.mdx"],
  { eager: true },
);

function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === "string" ? value : "";
}

const zhBySlug = new Map<string, NoteTranslation>(
  Object.entries(zhFiles).map(([path, file]) => {
    const slug = path.split("/").pop()!.replace(/\.zh\.mdx$/, "");
    return [
      slug,
      {
        title: file.frontmatter?.title ?? slug,
        summary: file.frontmatter?.summary ?? "",
        Body: file.default,
      },
    ];
  }),
);

const allNotes: Note[] = Object.entries(files)
  .map(([path, file]) => {
    const slug = path.split("/").pop()!.replace(/\.mdx$/, "");
    return {
      slug,
      title: file.frontmatter?.title ?? slug,
      date: isoDate(file.frontmatter?.date),
      summary: file.frontmatter?.summary ?? "",
      parent: file.frontmatter?.parent,
      status: file.frontmatter?.status,
      children: [] as Note[],
      Body: file.default,
      zh: zhBySlug.get(slug),
    };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

const bySlug = new Map<string, Note>(allNotes.map((n) => [n.slug, n]));

for (const note of allNotes) {
  if (note.parent) {
    bySlug.get(note.parent)?.children.push(note);
  }
}

export const notes: Note[] = allNotes.filter((n) => !n.parent || !bySlug.has(n.parent));

export function findNote(slug: string | undefined): Note | undefined {
  return slug ? bySlug.get(slug) : undefined;
}
