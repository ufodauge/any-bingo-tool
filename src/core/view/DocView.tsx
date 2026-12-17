import type { DocBlock, DocCell, DocDiagram, DocItem } from "@any-bingo/contract/doc.ts";
import type { CSSProperties, ReactNode } from "react";

import { Icon } from "#/core/ui/Icon.tsx";
import { cssColorOf } from "#/core/view/color.ts";
import { iconOf } from "#/core/view/icons.ts";

import styles from "#/core/view/DocView.module.css";

const tintStyleOf = (variable: string, tint: DocItem["tint"]): CSSProperties =>
  ({ [variable]: tint === undefined ? undefined : cssColorOf(tint) }) as CSSProperties;

const DiagramView = ({ diagram }: { diagram: DocDiagram }): ReactNode => (
  <span
    className={styles.diagram}
    role="img"
    aria-label={diagram.label}
    style={
      {
        "--columns": diagram.columns,
        ...tintStyleOf("--diagram-tint", diagram.tint),
      } as CSSProperties
    }
  >
    {diagram.cells.map((cell, i) => (
      <span key={i} className={styles.cell} data-cell={cell} />
    ))}
  </span>
);

const ItemView = ({ item, isCurrent }: { item: DocItem; isCurrent: boolean }): ReactNode => (
  <li
    className={styles.item}
    aria-current={isCurrent ? "step" : undefined}
    style={tintStyleOf("--item-tint", item.tint)}
  >
    {item.icon !== undefined && (
      <span className={styles.glyph}>
        <Icon Icon={iconOf(item.icon)} size="sm" />
      </span>
    )}
    {item.icon === undefined && item.tint !== undefined && <span className={styles.swatch} />}
    <span>{item.text}</span>
  </li>
);

const CellView = ({ cell }: { cell: DocCell }): ReactNode =>
  cell.kind === "diagram" ? <DiagramView diagram={cell.diagram} /> : cell.text;

const isMarked = (items: readonly DocItem[]): boolean =>
  items.some(({ icon, tint }) => icon !== undefined || tint !== undefined);

const BlockView = ({ block }: { block: DocBlock }): ReactNode => {
  switch (block.kind) {
    case "heading": {
      const Heading = block.level === 1 ? "h2" : "h3";
      return (
        <Heading className={styles.heading} data-level={block.level}>
          {block.icon !== undefined && <Icon Icon={iconOf(block.icon)} />}
          {block.text}
        </Heading>
      );
    }
    case "paragraph":
      return <p className={styles.paragraph}>{block.text}</p>;
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List className={styles.list} data-marked={isMarked(block.items) ? "" : undefined}>
          {block.items.map((item, i) => (
            <ItemView key={i} item={item} isCurrent={i === block.current} />
          ))}
        </List>
      );
    }
    case "table":
      return (
        <table className={styles.table}>
          <thead>
            <tr>
              {block.header.map((text, i) => (
                <th key={i}>{text}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>
                    <CellView cell={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "diagram":
      return <DiagramView diagram={block.diagram} />;
  }
};

type Props = { blocks: readonly DocBlock[] };

export const DocView = ({ blocks }: Props): ReactNode => (
  <article className={styles.doc}>
    {blocks.map((block, i) => (
      <BlockView key={i} block={block} />
    ))}
  </article>
);
