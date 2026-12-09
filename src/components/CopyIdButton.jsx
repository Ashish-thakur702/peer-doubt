'use client';

import { useState } from 'react';

export default function CopyIdButton({ id }) {
    const [copied, setCopied] = useState(false);
    const [copyError, setCopyError] = useState(false);

    async function copyId() {
        setCopyError(false);
        try {
            await navigator.clipboard.writeText(String(id));
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
        } catch {
            setCopyError(true);
        }
    }

    if (!id) return null;
    return <button type="button" className="text-xs font-medium text-graphite underline decoration-dotted underline-offset-2" onClick={copyId} title="Copy internal ID" aria-live="polite">
        {copyError ? 'Copy failed' : copied ? 'Copied' : 'Copy ID'}
    </button>;
}
