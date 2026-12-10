import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

function renderInlineFormatting(text: string) {
  // Split inline code first, then bold segments
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-slate-200/80 dark:bg-slate-800 font-mono text-[0.85em] text-slate-900 dark:text-slate-100"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800 bg-slate-900/90 text-xs text-slate-400">
        <span className="font-mono">{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-[15px] leading-[1.65] text-slate-800 dark:text-slate-200">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const lines = segment.slice(3, -3).split('\n');
          const lang = lines[0]?.trim() || '';
          const code = (lang ? lines.slice(1) : lines).join('\n').trimEnd();
          return <CodeBlock key={segIdx} code={code} lang={lang} />;
        }

        const lines = segment.split('\n');
        const elements: React.ReactNode[] = [];
        let listItems: string[] = [];

        const flushList = (keyPrefix: string) => {
          if (listItems.length > 0) {
            elements.push(
              <ul key={`${keyPrefix}-ul`} className="list-disc pl-5 space-y-1">
                {listItems.map((item, i) => (
                  <li key={i}>{renderInlineFormatting(item)}</li>
                ))}
              </ul>
            );
            listItems = [];
          }
        };

        lines.forEach((line, lineIdx) => {
          const trimmed = line.trim();
          if (!trimmed) {
            flushList(`${segIdx}-${lineIdx}`);
            return;
          }

          if (trimmed.startsWith('### ')) {
            flushList(`${segIdx}-${lineIdx}`);
            elements.push(
              <h4
                key={`${segIdx}-${lineIdx}`}
                className="text-base font-semibold text-slate-950 dark:text-white pt-1"
              >
                {renderInlineFormatting(trimmed.slice(4))}
              </h4>
            );
          } else if (trimmed.startsWith('## ')) {
            flushList(`${segIdx}-${lineIdx}`);
            elements.push(
              <h3
                key={`${segIdx}-${lineIdx}`}
                className="text-lg font-semibold text-slate-950 dark:text-white pt-1"
              >
                {renderInlineFormatting(trimmed.slice(3))}
              </h3>
            );
          } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            listItems.push(trimmed.slice(2));
          } else if (/^\d+\.\s/.test(trimmed)) {
            listItems.push(trimmed.replace(/^\d+\.\s/, ''));
          } else {
            flushList(`${segIdx}-${lineIdx}`);
            elements.push(
              <p key={`${segIdx}-${lineIdx}`} className="whitespace-pre-wrap">
                {renderInlineFormatting(line)}
              </p>
            );
          }
        });

        flushList(`${segIdx}-end`);
        return <div key={segIdx} className="space-y-2">{elements}</div>;
      })}
    </div>
  );
}
