import * as React from "react";
import { cn } from "@/lib/utils";

/** Tiny, dependency-free highlighter tuned for HTTP transcripts, shell sessions and code fixes. */
function highlightLine(line: string, key: number, mode: { body: boolean }): React.ReactNode {
  const esc = (t: string) => t;
  if (/^\s*(#|\/\/)/.test(line)) return <span key={key} className="tok-comment">{esc(line)}</span>;
  const req = line.match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\S+)(\s+HTTP\/[\d.]+)?$/);
  if (req) {
    mode.body = false;
    return (
      <span key={key}>
        <span className="tok-method">{req[1]}</span> <span className="tok-url">{req[2]}</span>
        <span className="tok-comment">{req[3] ?? ""}</span>
      </span>
    );
  }
  const res = line.match(/^(HTTP\/[\d.]+)\s+(\d{3})(.*)$/);
  if (res) {
    mode.body = false;
    return (
      <span key={key}>
        <span className="tok-comment">{res[1]} </span>
        <span className={Number(res[2]) < 400 ? "tok-status-ok" : "tok-status-bad"}>{res[2]}</span>
        <span>{res[3]}</span>
      </span>
    );
  }
  if (line.trim() === "") {
    mode.body = true;
    return <span key={key}>{line}</span>;
  }
  const header = !mode.body && line.match(/^([A-Za-z][\w-]*):(\s.*)$/);
  if (header) {
    return (
      <span key={key}>
        <span className="tok-header">{header[1]}</span>:{header[2]}
      </span>
    );
  }
  if (/^\$\s/.test(line)) {
    return (
      <span key={key}>
        <span className="tok-keyword">$</span>
        <span className="tok-url">{line.slice(1)}</span>
      </span>
    );
  }
  // generic token pass: strings, numbers, keywords
  const parts: React.ReactNode[] = [];
  const re = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(\d+(?:\.\d+)?)\b|\b(const|let|await|async|return|if|throw|new|export|function|import|from|val|resource|true|false|null)\b/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(line))) {
    if (m.index > last) parts.push(line.slice(last, m.index));
    const cls = m[1] ? "tok-string" : m[2] ? "tok-number" : "tok-keyword";
    parts.push(
      <span key={i++} className={cls}>
        {m[0]}
      </span>
    );
    last = m.index + m[0].length;
  }
  parts.push(line.slice(last));
  return <span key={key}>{parts}</span>;
}

export function CodeBlock({ code, className, label }: { code: string; className?: string; label?: string }) {
  const mode = { body: false };
  const lines = code.replace(/\r\n/g, "\n").split("\n");
  return (
    <div className={cn("overflow-hidden rounded-lg border border-zinc-800 bg-[#0b0d14] text-zinc-200", className)}>
      {label && (
        <div className="flex items-center gap-2 border-b border-zinc-800 bg-zinc-900/60 px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          <span className="flex gap-1">
            <span className="h-2 w-2 rounded-full bg-zinc-700" />
            <span className="h-2 w-2 rounded-full bg-zinc-700" />
            <span className="h-2 w-2 rounded-full bg-zinc-700" />
          </span>
          {label}
        </div>
      )}
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed">
        <code>
          {lines.map((l, i) => (
            <React.Fragment key={i}>
              {highlightLine(l, i, mode)}
              {"\n"}
            </React.Fragment>
          ))}
        </code>
      </pre>
    </div>
  );
}
