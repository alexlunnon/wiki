import type { AnyExtension, Extensions } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TableKit } from "@tiptap/extension-table";
import { StatusLozenge } from "./extensions/status";
import { ColoredTableCell, ColoredTableHeader, SortableTableNode } from "./extensions/table-colors";
import { FitColumnResize, FitTableView } from "./extensions/table-fit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Typography from "@tiptap/extension-typography";
import { CodeBlockLowlight } from "@tiptap/extension-code-block-lowlight";
import { common, createLowlight } from "lowlight";
import { WikiImage } from "./extensions/image";
import { Callout } from "./extensions/callout";
import { DateChip } from "./extensions/date";
import { Embed } from "./extensions/embed";

export const lowlight = createLowlight(common);

/** Content schema shared by the editor and the server-side renderer. */
export function baseExtensions(
  overrides: { embed?: AnyExtension; dateChip?: AnyExtension } = {},
): Extensions {
  return [
    StarterKit.configure({
      codeBlock: false,
      heading: { levels: [1, 2, 3, 4] },
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
      },
    }),
    CodeBlockLowlight.configure({ lowlight, defaultLanguage: null }),
    TableKit.configure({ table: false, tableCell: false, tableHeader: false }),
    SortableTableNode.configure({ resizable: false, View: FitTableView }),
    ColoredTableCell,
    ColoredTableHeader,
    FitColumnResize,
    TaskList,
    TaskItem.configure({ nested: true }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Highlight.configure({ multicolor: false }),
    Typography,
    WikiImage,
    Callout,
    overrides.dateChip ?? DateChip,
    StatusLozenge,
    overrides.embed ?? Embed,
  ];
}
