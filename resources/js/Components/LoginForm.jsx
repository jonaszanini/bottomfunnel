import { useEffect, useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';

export default function LoginForm({ heading = 'Sign in' }) {
    const [showPassword, setShowPassword] = useState(false);
    const [showInfo, setShowInfo] = useState(false);
    const form = useForm({ username: '', password: '', remember: false });
    const rememberId = 'remember';
    const infoId = 'login-help';
    const infoRef = useRef(null);

    useEffect(() => {
        if (!showInfo) {
            return;
        }

        const handlePointerDown = (event) => {
            if (infoRef.current && !infoRef.current.contains(event.target)) {
                setShowInfo(false);
            }
        };

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setShowInfo(false);
            }
        };

        document.addEventListener('pointerdown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('pointerdown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [showInfo]);

    return (
        <form
            className="w-full rounded-xl border border-theme bg-theme-surface p-5 sm:p-6 shadow-sm"
            onSubmit={(event) => {
                event.preventDefault();
                // React useForm().transform() returns undefined, so it cannot be chained.
                // Inertia sends JSON, so the boolean remember value passes Laravel's boolean rule.
                form.post('/login');
            }}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-lg font-semibold tracking-tight text-theme-primary">{heading}</h2>
                    <p className="mt-1 text-sm text-theme-secondary">Owner account</p>
                </div>
                <div className="relative shrink-0" ref={infoRef}>
                    <button
                        type="button"
                        onClick={() => setShowInfo((open) => !open)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-theme-muted hover:text-theme-primary hover:bg-theme-subtle transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accentFocusRing)] cursor-pointer"
                        aria-expanded={showInfo}
                        aria-controls={infoId}
                        aria-label="Login help"
                        title="Login help"
                    >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="10" />
                            <path d="M12 16v-4" />
                            <path d="M12 8h.01" />
                        </svg>
                    </button>
                    {showInfo && (
                        <div
                            id={infoId}
                            role="note"
                            className="absolute right-0 z-10 mt-1 w-64 max-w-[calc(100vw-2rem)] rounded-lg border border-theme bg-theme-surface p-3 text-xs leading-relaxed text-theme-secondary shadow-md"
                        >
                            Access is limited to authorized users. Sign in with your owner username and password.
                        </div>
                    )}
                </div>
            </div>

            <label className="mt-5 block text-sm">
                <span className="font-medium text-theme-secondary">Username</span>
                <input
                    className="mt-1 w-full min-h-11 rounded-md border border-theme bg-theme-input px-3 py-2 text-sm text-theme-primary placeholder:text-theme-muted placeholder:opacity-45 dark:placeholder:opacity-30 focus:border-[var(--borderFocusColor)] focus:outline-none transition-colors"
                    value={form.data.username}
                    onChange={(event) => form.setData('username', event.target.value)}
                    autoComplete="username"
                    required
                />
            </label>
            {form.errors.username && <p className="mt-1 text-sm text-[var(--dangerColor)]">{form.errors.username}</p>}

            <label className="mt-4 block text-sm">
                <span className="font-medium text-theme-secondary">Password</span>
                <div className="relative mt-1">
                    <input
                        type={showPassword ? 'text' : 'password'}
                        className="w-full min-h-11 rounded-md border border-theme bg-theme-input px-3 py-2 pr-11 text-sm text-theme-primary placeholder:text-theme-muted placeholder:opacity-45 dark:placeholder:opacity-30 focus:border-[var(--borderFocusColor)] focus:outline-none transition-colors"
                        value={form.data.password}
                        onChange={(event) => form.setData('password', event.target.value)}
                        autoComplete="current-password"
                        required
                    />
                    <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 flex min-w-11 items-center justify-center pr-1 text-theme-muted hover:text-theme-primary transition-colors focus:outline-none cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        title={showPassword ? 'Hide password' : 'Show password'}
                    >
                        {showPassword ? (
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                                <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                                <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                                <line x1="2" y1="2" x2="22" y2="22" />
                            </svg>
                        ) : (
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                                <circle cx="12" cy="12" r="3" />
                            </svg>
                        )}
                    </button>
                </div>
            </label>
            {form.errors.password && <p className="mt-1 text-sm text-[var(--dangerColor)]">{form.errors.password}</p>}

            <div className="mt-4 flex items-center gap-2 min-h-11">
                <input
                    id={rememberId}
                    type="checkbox"
                    className="h-4 w-4 shrink-0 rounded border-theme bg-theme-input text-[var(--accentColor)] focus:ring-2 focus:ring-[var(--accentFocusRing)] focus:outline-none cursor-pointer"
                    checked={form.data.remember}
                    onChange={(event) => form.setData('remember', event.target.checked)}
                />
                <label htmlFor={rememberId} className="text-sm font-medium text-theme-secondary cursor-pointer select-none">
                    Remember me
                </label>
            </div>
            {form.errors.remember && <p className="mt-1 text-sm text-[var(--dangerColor)]">{form.errors.remember}</p>}

            <button
                type="submit"
                className="mt-6 w-full min-h-11 rounded-md bg-[var(--accentColor)] px-3 py-2.5 text-sm font-medium text-[var(--accentTextColor)] hover:bg-[var(--accentHoverColor)] active:bg-[var(--accentActiveColor)] transition-colors focus:ring-2 focus:ring-[var(--accentFocusRing)] disabled:opacity-50 cursor-pointer"
                disabled={form.processing}
            >
                {form.processing ? 'Signing in...' : 'Log in'}
            </button>
        </form>
    );
}
