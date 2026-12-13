type Block = { type: 'p' | 'ol' | 'ul'; lines: string[] };

const LIST_ITEM = /^\s*(?:(\d+)[.)]|[-•])\s+(.*)$/;
// The bot marks its sources as [1], [2] (also half-streamed, like "[1"). Users don't see them, as in Streamlit.
const CITATION_MARKER = /\s*\[\d+\]|\s*\[\d*$/g;

/** Splits the bot's answer into paragraphs and lists (the bot writes simple markdown). */
function toBlocks(text: string): Block[] {
    const blocks: Block[] = [];
    let current: Block | null = null;
    for (const rawLine of text.replace(CITATION_MARKER, '').split('\n')) {
        const match = rawLine.match(LIST_ITEM);
        const type = match ? (match[1] ? 'ol' : 'ul') : 'p';
        const line = (match ? match[2] : rawLine).trim();
        if (!line) {
            current = null;
        } else if (current && current.type === type && type !== 'p') {
            current.lines.push(line);
        } else {
            current = { type, lines: [line] };
            blocks.push(current);
        }
    }
    return blocks;
}

const URL_PATTERN = /(https?:\/\/[^\s)\]]+[^\s)\].,])/g;

/** Web addresses become links and **bold** becomes <strong>, without injecting HTML. */
function withBold(line: string) {
    return line.split(URL_PATTERN).map((part, i) =>
        i % 2 ? (
            <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a>
        ) : (
            part.split(/\*\*(.+?)\*\*/g).map((piece, j) => (j % 2 ? <strong key={`${i}-${j}`}>{piece}</strong> : piece))
        ),
    );
}

export default function FormattedAnswer({ text }: { text: string }) {
    return toBlocks(text).map((block, i) => {
        if (block.type === 'p') return <p key={i}>{withBold(block.lines[0])}</p>;
        const List = block.type;
        return <List key={i}>{block.lines.map((line, j) => <li key={j}>{withBold(line)}</li>)}</List>;
    });
}
