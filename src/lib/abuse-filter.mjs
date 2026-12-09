import { ABUSE_FILTER_MESSAGE, DEFAULT_ABUSE_WORDS } from './security-constants.mjs';

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getTerms() {
    const configured = process.env.ABUSE_WORD_LIST?.split(',').map((word) => word.trim()).filter(Boolean);
    return [...new Set((configured?.length ? configured : DEFAULT_ABUSE_WORDS).map((word) => word.normalize('NFKC').toLocaleLowerCase()))];
}

function termPattern(term) {
    const expression = term.split(/\s+/).map(escapeRegExp).join('[\\s_-]+');
    return new RegExp(`(^|[^\\p{L}\\p{N}])${expression}(?=$|[^\\p{L}\\p{N}])`, 'iu');
}

const ABUSE_TERMS = getTerms();
const ABUSE_PATTERNS = ABUSE_TERMS.map(termPattern);

export function findAbusiveText(values) {
    const text = (Array.isArray(values) ? values : [values]).filter(Boolean).join('\n').normalize('NFKC');
    return ABUSE_PATTERNS.some((pattern) => pattern.test(text)) ? ABUSE_FILTER_MESSAGE : null;
}
