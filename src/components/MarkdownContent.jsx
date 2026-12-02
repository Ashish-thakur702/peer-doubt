import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';

const SANITIZE_SCHEMA = {
    ...defaultSchema,
    attributes: {
        ...defaultSchema.attributes,
        code: [
            ...(defaultSchema.attributes.code || []),
            ['className', 'math-inline', 'math-display', /^language-/],
        ],
    },
};

const REMARK_PLUGINS = [remarkGfm, remarkMath];
const REHYPE_PLUGINS = [
    [rehypeSanitize, SANITIZE_SCHEMA],
    [rehypeKatex, { trust: false, maxSize: 20, maxExpand: 1000 }],
    [rehypeHighlight, { detect: false }],
];

export default function MarkdownContent({ children, className = '' }) {
    return <div className={`markdown-content ${className}`.trim()}>
        <Markdown skipHtml remarkPlugins={REMARK_PLUGINS} rehypePlugins={REHYPE_PLUGINS}>{String(children || '')}</Markdown>
    </div>;
}
