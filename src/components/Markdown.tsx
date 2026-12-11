import React from "react";

function inline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith("**")) {
      nodes.push(<strong key={`${keyPrefix}-b${i}`}>{t.slice(2, -2)}</strong>);
    } else {
      nodes.push(<code key={`${keyPrefix}-c${i}`}>{t.slice(1, -1)}</code>);
    }
    last = m.index + t.length;
    i++;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/** 轻量 Markdown 渲染：支持标题、列表、表格、引用、加粗、行内代码、分隔线 */
export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();

    if (!t) {
      i++;
      continue;
    }

    if (/^---+$/.test(t)) {
      blocks.push(<hr key={`hr${i}`} />);
      i++;
      continue;
    }

    if (t.startsWith("### ")) {
      blocks.push(<h3 key={`h3${i}`}>{inline(t.slice(4), `h3${i}`)}</h3>);
      i++;
      continue;
    }
    if (t.startsWith("## ")) {
      blocks.push(<h2 key={`h2${i}`}>{inline(t.slice(3), `h2${i}`)}</h2>);
      i++;
      continue;
    }
    if (t.startsWith("# ")) {
      blocks.push(<h1 key={`h1${i}`}>{inline(t.slice(2), `h1${i}`)}</h1>);
      i++;
      continue;
    }
    if (t.startsWith(">")) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quote.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote key={`q${i}`}>{inline(quote.join(" "), `q${i}`)}</blockquote>
      );
      continue;
    }

    if (t.startsWith("|")) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(lines[i].trim());
        i++;
      }
      const cells = rows
        .filter((r) => !/^\|[\s\-:|]+\|$/.test(r))
        .map((r) =>
          r
            .replace(/^\||\|$/g, "")
            .split("|")
            .map((c) => c.trim())
        );
      if (cells.length) {
        const [head, ...body] = cells;
        blocks.push(
          <table key={`tb${i}`}>
            <thead>
              <tr>
                {head.map((c, ci) => (
                  <th key={ci}>{inline(c, `th${i}-${ci}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, ri) => (
                <tr key={ri}>
                  {row.map((c, ci) => (
                    <td key={ci}>{inline(c, `td${i}-${ri}-${ci}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
      }
      continue;
    }

    if (/^[-*]\s+/.test(t)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul${i}`}>
          {items.map((it, ii) => (
            <li key={ii}>{inline(it, `li${i}-${ii}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(t)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`ol${i}`}>
          {items.map((it, ii) => (
            <li key={ii}>{inline(it, `oli${i}-${ii}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // 段落：连续非空行合并
    const para: string[] = [t];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s|[-*]\s|\d+\.\s|\||>|---)/.test(lines[i].trim())
    ) {
      para.push(lines[i].trim());
      i++;
    }
    blocks.push(<p key={`p${i}`}>{inline(para.join(" "), `p${i}`)}</p>);
  }

  return <div className="markdown">{blocks}</div>;
}
