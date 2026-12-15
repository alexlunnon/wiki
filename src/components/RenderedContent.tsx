import { Fragment, type ReactNode } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
import type { JSONContent } from "@tiptap/core";
import { renderToReactElement } from "@tiptap/static-renderer/pm/react";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { baseExtensions, lowlight } from "@/editor/base";
import { DateChipView } from "./DateChipView";
import type { DateAttrs } from "@/editor/extensions/date";
import type { EmbedAttrs } from "@/editor/extensions/embed";
import { EmbedView } from "./embeds/EmbedView";
import { SortableTable } from "./SortableTable";
import { colStyles, columnWidths } from "@/editor/extensions/table-fit";

export type TocItem = { id: string; text: string; level: number };

function hashText(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 60) || "section"
  );
}

function plainText(node: JSONContent): string {
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(plainText).join("");
}

/** Headings, with the same ids the renderer gives them. */
export function buildToc(doc: JSONContent): TocItem[] {
  const seen = new Map<string, number>();
  const items: TocItem[] = [];
  for (const n of doc.content ?? []) {
    if (n.type !== "heading") continue;
    const text = plainText(n).trim();
    if (!text) continue;
    items.push({ id: uniqueId(seen, slugify(text)), text, level: n.attrs?.level ?? 1 });
  }
  return items;
}

function uniqueId(seen: Map<string, number>, base: string) {
  const n = seen.get(base) ?? 0;
  seen.set(base, n + 1);
  return n === 0 ? base : `${base}-${n}`;
}

function highlight(code: string, language: string | null): ReactNode {
  try {
    const tree =
      language && lowlight.registered(language)
        ? lowlight.highlight(language, code)
        : lowlight.highlightAuto(code);
    return toJsxRuntime(tree, { Fragment, jsx, jsxs });
  } catch {
    return code;
  }
}

export function RenderedContent({ doc }: { doc: JSONContent }) {
  const seen = new Map<string, number>();
  const tags = ["h1", "h2", "h3", "h4"] as const;

  return renderToReactElement({
    content: doc,
    extensions: baseExtensions(),
    options: {
      nodeMapping: {
        heading({ node, children }) {
          const level = Math.min(Math.max(node.attrs.level ?? 1, 1), 4);
          const Tag = tags[level - 1];
          const text = node.textContent.trim();
          const id = text ? uniqueId(seen, slugify(text)) : undefined;
          const align = node.attrs.textAlign;
          return (
            <Tag id={id} style={align && align !== "left" ? { textAlign: align } : undefined}>
              {children}
              {id ? (
                <a href={`#${id}`} className="heading-anchor" aria-label="Link to this section">
                  #
                </a>
              ) : null}
            </Tag>
          );
        },
        codeBlock({ node }) {
          const language: string | null = node.attrs.language ?? null;
          return (
            <pre data-language={language ?? undefined}>
              <code className={language ? `hljs language-${language}` : "hljs"}>
                {highlight(node.textContent, language)}
              </code>
            </pre>
          );
        },
        embed({ node }) {
          return <EmbedView attrs={node.attrs as EmbedAttrs} />;
        },
        taskItem({ node, children }) {
          const checked = Boolean(node.attrs.checked);
          return (
            <li data-type="taskItem" data-checked={checked ? "true" : "false"}>
              <label>
                <input type="checkbox" checked={checked} readOnly disabled aria-label={checked ? "Done" : "Not done"} />
              </label>
              <div>{children}</div>
            </li>
          );
        },
        dateChip({ node }) {
          return <DateChipView {...(node.attrs as DateAttrs)} />;
        },
        table({ node, children }) {
          const firstRow = node.firstChild;
          const cols = colStyles(columnWidths(node));
          let sortable = false;
          if (firstRow && node.childCount >= 3) {
            sortable = true;
            firstRow.forEach((cell) => {
              if (cell.type.name !== "tableHeader") sortable = false;
            });
          }
          return (
            <SortableTable
              key={hashText(JSON.stringify(node.toJSON()))}
              enabled={sortable}
              defaultCol={typeof node.attrs.sortCol === "number" ? node.attrs.sortCol : null}
              defaultDir={node.attrs.sortDir === "desc" ? "descending" : node.attrs.sortDir === "asc" ? "ascending" : null}
            >
              <table>
                <colgroup>
                  {cols.map((w, i) => (
                    <col key={i} style={w ? { width: w } : undefined} />
                  ))}
                </colgroup>
                <tbody>{children}</tbody>
              </table>
            </SortableTable>
          );
        },
      },
    },
  });
}
