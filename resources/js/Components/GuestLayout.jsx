import { useState, useEffect } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import ThemeToggle from './ThemeToggle';
import { FlowHubLogo } from './Sidebar';

const guestNav = [
    { name: 'Home', href: '/' },
    { name: 'Log in', href: '/login' },
];

function BrandMark({ compact = false }) {
    return (
        <Link
            href="/"
            className="flex items-center gap-3 rounded-lg py-1 px-1.5 -ml-1.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accentFocusRing)]"
        >
            <FlowHubLogo className={compact ? 'w-7 h-7 shrink-0' : 'w-8 h-8 shrink-0'} />
            <div className="flex flex-col min-w-0">
                <span className="text-base font-bold tracking-tight text-theme-accent group-hover:opacity-90 transition-opacity leading-none">
                    Flow Hub
                </span>
                <span className="text-[11px] font-medium text-theme-muted tracking-wider uppercase mt-1">
                    Affiliate Engine
                </span>
            </div>
        </Link>
    );
}

function GuestNavLinks({ currentUrl, onNavigate }) {
    return (
        <nav className="p-3 space-y-1" aria-label="Public navigation">
            <div className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-theme-muted">
                Menu
            </div>
            {guestNav.map((item) => {
                const isActive =
                    item.href === '/'
                        ? currentUrl === '/' || currentUrl === ''
                        : currentUrl === item.href || currentUrl.startsWith(`${item.href}?`);

                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={onNavigate}
                        className={`group relative flex items-center gap-3 px-3 py-2.5 min-h-11 rounded-lg text-sm font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accentFocusRing)] ${
                            isActive
                                ? 'bg-[var(--accentSubtleColor)] text-[var(--accentColor)] font-semibold shadow-2xs'
                                : 'text-theme-secondary hover:text-theme-primary hover:bg-theme-subtle'
                        }`}
                    >
                        {isActive && (
                            <span
                                className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--accentColor)]"
                                aria-hidden="true"
                            />
                        )}
                        <span className="truncate">{item.name}</span>
                    </Link>
                );
            })}
        </nav>
    );
}

function GuestSidebarFooter() {
    return (
        <div className="shrink-0 border-t border-theme p-4 space-y-4 bg-theme-surface">
            <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-theme-muted px-1">
                    <span>Appearance</span>
                </div>
                <div className="flex justify-center w-full">
                    <ThemeToggle className="w-full justify-between" />
                </div>
            </div>

            <div className="pt-3 border-t border-theme space-y-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs uppercase shrink-0 bg-[var(--accentSubtleColor)] text-[var(--accentColor)] border border-[var(--borderColor)] shadow-2xs">
                        BF
                    </div>
                    <div className="flex flex-col min-w-0">
                        <span className="text-sm font-semibold text-theme-primary truncate leading-tight">
                            BottomFunnel
                        </span>
                        <span className="text-[11px] text-theme-muted truncate leading-tight mt-0.5">
                            Authorized access only
                        </span>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-theme-secondary px-0.5">
                    <Link href="/privacy-policy" className="hover:text-theme-primary transition-colors min-h-11 inline-flex items-center">
                        Privacy Policy
                    </Link>
                    <span className="text-theme-muted" aria-hidden="true">
                        ·
                    </span>
                    <Link href="/terms-of-service" className="hover:text-theme-primary transition-colors min-h-11 inline-flex items-center">
                        Terms of Service
                    </Link>
                </div>
            </div>
        </div>
    );
}

function SidebarPanel({ currentUrl, isMobile, onClose }) {
    return (
        <div className="flex h-full flex-col justify-between overflow-y-auto">
            <div className="flex flex-col min-w-0">
                <div className="flex h-16 shrink-0 items-center justify-between px-5 border-b border-theme bg-theme-surface">
                    <BrandMark />
                    {isMobile && (
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg p-1.5 min-h-11 min-w-11 flex items-center justify-center text-theme-secondary hover:text-theme-primary hover:bg-theme-subtle transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accentFocusRing)] cursor-pointer"
                            aria-label="Close navigation menu"
                        >
                            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        </button>
                    )}
                </div>
                <GuestNavLinks currentUrl={currentUrl} onNavigate={isMobile ? onClose : undefined} />
            </div>
            <GuestSidebarFooter />
        </div>
    );
}

export default function GuestLayout({ title, children, aside = null }) {
    const url = usePage().url;
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    useEffect(() => {
        setIsMobileSidebarOpen(false);
    }, [url]);

    useEffect(() => {
        if (!isMobileSidebarOpen) {
            return;
        }

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsMobileSidebarOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isMobileSidebarOpen]);

    useEffect(() => {
        document.body.style.overflow = isMobileSidebarOpen ? 'hidden' : '';

        return () => {
            document.body.style.overflow = '';
        };
    }, [isMobileSidebarOpen]);

    return (
        <div className="min-h-screen bg-theme-canvas text-theme-primary overflow-x-hidden">
            {title && <Head title={title} />}

            <aside
                id="desktop-guest-sidebar"
                className="hidden lg:flex fixed inset-y-0 left-0 z-30 w-64 flex-col border-r border-theme bg-theme-surface shadow-xs"
                aria-label="Sidebar navigation"
            >
                <SidebarPanel currentUrl={url} isMobile={false} />
            </aside>

            <div
                className={`fixed inset-0 z-40 lg:hidden transition-all duration-300 ${
                    isMobileSidebarOpen ? 'visible' : 'invisible pointer-events-none delay-300'
                }`}
                role="dialog"
                aria-modal="true"
                aria-label="Mobile navigation drawer"
            >
                <div
                    className={`fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-300 ease-in-out ${
                        isMobileSidebarOpen ? 'opacity-100' : 'opacity-0'
                    }`}
                    onClick={() => setIsMobileSidebarOpen(false)}
                    aria-hidden="true"
                />
                <aside
                    id="mobile-guest-sidebar-drawer"
                    className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col border-r border-theme bg-theme-surface shadow-2xl transition-transform duration-300 ease-in-out ${
                        isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
                    }`}
                    aria-label="Mobile sidebar navigation"
                >
                    <SidebarPanel
                        currentUrl={url}
                        isMobile={true}
                        onClose={() => setIsMobileSidebarOpen(false)}
                    />
                </aside>
            </div>

            <div className="lg:pl-64 flex flex-col min-h-screen min-w-0">
                <header className="lg:hidden sticky top-0 z-20 flex h-16 items-center justify-between border-b border-theme bg-theme-surface px-4 shadow-xs">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setIsMobileSidebarOpen(true)}
                            className="rounded-lg p-2 min-h-11 min-w-11 flex items-center justify-center text-theme-secondary hover:text-theme-primary hover:bg-theme-subtle transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accentFocusRing)] cursor-pointer"
                            aria-label="Open navigation menu"
                            aria-expanded={isMobileSidebarOpen}
                            aria-controls="mobile-guest-sidebar-drawer"
                        >
                            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <line x1="4" y1="6" x2="20" y2="6" />
                                <line x1="4" y1="12" x2="20" y2="12" />
                                <line x1="4" y1="18" x2="20" y2="18" />
                            </svg>
                        </button>
                        <BrandMark compact />
                    </div>
                    <ThemeToggle />
                </header>

                <main className={`flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 min-w-0 ${aside ? '' : 'flex items-center'}`}>
                    {aside ? (
                        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
                            <div className="min-w-0 order-2 lg:order-1">{aside}</div>
                            <div className="min-w-0 order-1 lg:order-2">{children}</div>
                        </div>
                    ) : (
                        children
                    )}
                </main>

                <footer className="mt-auto border-t border-theme bg-theme-surface/50 py-5 text-xs text-theme-secondary">
                    <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6 lg:px-8">
                        <p className="font-medium text-theme-primary text-center sm:text-left">
                            © {new Date().getFullYear()} BottomFunnel
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                            <Link href="/privacy-policy" className="hover:text-theme-primary transition-colors min-h-11 inline-flex items-center">
                                Privacy Policy
                            </Link>
                            <span className="text-theme-muted" aria-hidden="true">
                                ·
                            </span>
                            <Link href="/terms-of-service" className="hover:text-theme-primary transition-colors min-h-11 inline-flex items-center">
                                Terms of Service
                            </Link>
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
}
