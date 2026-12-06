import React, { useMemo } from 'react';

interface JsonHighlighterProps {
  code: string;
  wrapLines?: boolean;
  showLineNumbers?: boolean;
}

interface Token {
  type: 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punctuation' | 'plain';
  value: string;
}

const TOKEN_REGEX =
  /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],:])/g;

function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  TOKEN_REGEX.lastIndex = 0;

  while ((match = TOKEN_REGEX.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'plain', value: line.slice(lastIndex, match.index) });
    }

    const raw = match[0];
    if (raw.startsWith('"')) {
      if (raw.endsWith(':')) {
        const keyPart = raw.slice(0, -1);
        tokens.push({ type: 'key', value: keyPart });
        tokens.push({ type: 'punctuation', value: ':' });
      } else {
        tokens.push({ type: 'string', value: raw });
      }
    } else if (raw === 'true' || raw === 'false') {
      tokens.push({ type: 'boolean', value: raw });
    } else if (raw === 'null') {
      tokens.push({ type: 'null', value: raw });
    } else if (/^[{}\[\],:]$/.test(raw)) {
      tokens.push({ type: 'punctuation', value: raw });
    } else {
      tokens.push({ type: 'number', value: raw });
    }

    lastIndex = match.index + raw.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'plain', value: line.slice(lastIndex) });
  }

  return tokens;
}

const TOKEN_CLASS: Record<Token['type'], string> = {
  key: 'text-[#7C5CFF] dark:text-[#A78BFA]',
  string: 'text-[#0E7490] dark:text-[#22D3EE]',
  number: 'text-[#B45309] dark:text-[#FBBF24]',
  boolean: 'text-[#059669] dark:text-[#34D399]',
  null: 'text-[#DC2626] dark:text-[#F87171]',
  punctuation: 'text-[#64748B] dark:text-[#64748B]',
  plain: 'text-[#1E293B] dark:text-[#E2E8F0]',
};

export const JsonHighlighter: React.FC<JsonHighlighterProps> = ({
  code,
  wrapLines = true,
  showLineNumbers = true,
}) => {
  const lines = useMemo(() => code.split('\n'), [code]);

  return (
    <div
      className={`font-mono text-[12.5px] leading-[1.6] ${
        wrapLines ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'
      }`}
    >
      {lines.map((line, idx) => {
        const tokens = tokenizeLine(line);
        return (
          <div key={idx} className="flex items-start hover:bg-black/[0.025] dark:hover:bg-white/[0.025]">
            {showLineNumbers && (
              <span
                aria-hidden="true"
                className="select-none w-9 shrink-0 pr-3 text-right text-[11px] text-[#94A3B8] dark:text-[#475569] tabular-nums"
              >
                {idx + 1}
              </span>
            )}
            <span className="flex-1 min-w-0">
              {tokens.length === 0 ? (
                '\u00A0'
              ) : (
                tokens.map((tok, tIdx) => (
                  <span key={tIdx} className={TOKEN_CLASS[tok.type]}>
                    {tok.value}
                  </span>
                ))
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
};
