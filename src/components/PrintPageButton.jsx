'use client';

export default function PrintPageButton() {
    return <button type="button" className="btn-primary print-hide" onClick={() => window.print()}>Download as PDF</button>;
}
