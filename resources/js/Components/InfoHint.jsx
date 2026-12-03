import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

export default function InfoHint({ label = 'More information', children }) {
    const [open, setOpen] = useState(false);
    const [noteStyle, setNoteStyle] = useState({});
    const ref = useRef(null);
    const buttonRef = useRef(null);
    const noteRef = useRef(null);
    const noteId = useId();

    useEffect(() => {
        function onDocumentClick(event) {
            if (ref.current && !ref.current.contains(event.target)) {
                setOpen(false);
            }
        }

        function onKey(event) {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        }

        document.addEventListener('mousedown', onDocumentClick);
        document.addEventListener('keydown', onKey);

        return () => {
            document.removeEventListener('mousedown', onDocumentClick);
            document.removeEventListener('keydown', onKey);
        };
    }, []);

    useLayoutEffect(() => {
        if (!open || !buttonRef.current) {
            return;
        }

        const buttonRect = buttonRef.current.getBoundingClientRect();
        const width = Math.min(288, Math.max(160, window.innerWidth - 24));
        let left = buttonRect.left;
        const maxLeft = window.innerWidth - 12 - width;
        if (left > maxLeft) {
            left = Math.max(12, maxLeft);
        }
        if (left < 12) {
            left = 12;
        }

        const noteHeight = noteRef.current?.offsetHeight || 0;
        let top = buttonRect.bottom + 8;
        if (noteHeight > 0 && top + noteHeight > window.innerHeight - 12) {
            top = Math.max(12, buttonRect.top - noteHeight - 8);
        }

        setNoteStyle({
            position: 'fixed',
            top,
            left,
            width,
            zIndex: 50,
        });
    }, [open]);

    return (
        <span className="relative inline-flex shrink-0" ref={ref}>
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setOpen((value) => !value)}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full text-theme-muted hover:text-theme-primary hover:bg-theme-subtle transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accentFocusRing)] cursor-pointer"
                aria-expanded={open}
                aria-controls={noteId}
                aria-label={label}
                title={label}
            >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 16v-4" />
                    <path d="M12 8h.01" />
                </svg>
            </button>
            {open && (
                <span
                    ref={noteRef}
                    id={noteId}
                    role="note"
                    style={noteStyle}
                    className="fixed z-50 w-72 max-w-[calc(100vw-1.5rem)] max-h-[min(20rem,calc(100vh-1.5rem))] overflow-y-auto rounded-lg border border-theme bg-theme-surface p-3 text-xs leading-relaxed text-theme-secondary shadow-md"
                >
                    {children}
                </span>
            )}
        </span>
    );
}
