import { useState } from 'react';
import { router } from '@inertiajs/react';
import Layout, { money, quiet } from '../../Components/Layout';
import InfoHint from '../../Components/InfoHint';

function statusBadge(status) {
    const styles = {
        received: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/20',
        uploaded: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
        failed: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/20',
        skipped: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-300 border-zinc-500/20',
        refunded: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20',
        chargeback: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/20',
        flagged: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/20',
    };

    return (
        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${styles[status] || 'border-theme bg-theme-subtle text-theme-secondary'}`}>
            {status}
        </span>
    );
}

function CopyField({ label, value }) {
    const [copied, setCopied] = useState(false);

    const copy = async () => {
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(value);
            } else {
                const textarea = document.createElement('textarea');
                textarea.value = value;
                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch (error) {
            console.error('Failed to copy postback URL', error);
        }
    };

    return (
        <div className="mt-2">
            <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-theme-muted">{label}</p>
                <button
                    type="button"
                    className={`${quiet} shrink-0 px-2 py-1 text-xs`}
                    onClick={copy}
                >
                    {copied ? 'Copied' : 'Copy'}
                </button>
            </div>
            <code className="mt-1 block max-h-24 overflow-y-auto break-all rounded-md border border-theme bg-theme-canvas px-2 py-1.5 text-[11px] leading-relaxed text-theme-secondary">
                {value}
            </code>
        </div>
    );
}

export default function Index({ conversions = [], postback = {}, oauth = {} }) {
    return (
        <Layout title="Conversions">
            {oauth.needs_reconnect && (
                <div
                    role="alert"
                    className="mb-4 rounded-md border border-[var(--warningBorderColor)] bg-[var(--warningBackgroundColor)] px-3 py-3 text-sm text-[var(--warningColor)]"
                >
                    <p className="font-semibold">Data Manager access is missing</p>
                    <p className="mt-1">{oauth.message}</p>
                    <a
                        href={oauth.connect_url || '/google-ads/connect'}
                        className={`${quiet} mt-3 inline-flex`}
                    >
                        Reconnect Google Ads
                    </a>
                </div>
            )}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <h1 className="text-2xl font-semibold text-theme-primary">Conversions</h1>
                        <InfoHint label="BuyGoods postback URL">
                            <p className="font-medium text-theme-primary">Paste into BuyGoods → Postback Pixels, Event = Purchase.</p>
                            <CopyField label="Postback URL" value={postback.purchase_url || ''} />
                            <p className="mt-2">For refunds, duplicate the pixel, set Event = Refund, and change <code>type=purchase</code> to <code>type=refund</code>.</p>
                            {!postback.configured && (
                                <p className="mt-2 text-[var(--dangerColor)]">Set BUYGOODS_POSTBACK_TOKEN on Hostinger first.</p>
                            )}
                        </InfoHint>
                    </div>
                    <p className="mt-1 text-sm text-theme-secondary">
                        BuyGoods sales uploaded to Google Ads as click conversions.
                    </p>
                </div>
            </div>

            <div className="mt-4 space-y-3">
                {conversions.length === 0 && (
                    <p className="rounded-xl border border-theme bg-theme-surface p-4 text-sm text-theme-muted">
                        No affiliate conversions yet. After the postback is live, sales appear here.
                    </p>
                )}
                {conversions.map((conversion) => (
                    <article
                        key={conversion.id}
                        className="rounded-xl border border-theme bg-theme-surface p-4 shadow-sm text-theme-primary"
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            {statusBadge(conversion.status)}
                            <span className="text-xs font-medium uppercase tracking-wide text-theme-muted">{conversion.transaction_type}</span>
                            <span className="text-xs text-theme-muted">{conversion.network}</span>
                        </div>
                        <p className="mt-2 break-all font-mono text-sm font-semibold">{conversion.transaction_id}</p>
                        <p className="mt-1 text-sm text-theme-secondary">{conversion.offer || 'Unknown offer'}</p>
                        <dl className="mt-3 grid grid-cols-1 gap-2 text-sm min-[390px]:grid-cols-2">
                            <div>
                                <dt className="text-xs text-theme-muted">Value</dt>
                                <dd className="font-medium">{money(conversion.amount_cad)} <span className="text-xs font-normal text-theme-muted">({conversion.currency} {Number(conversion.amount).toFixed(2)})</span></dd>
                            </div>
                            <div>
                                <dt className="text-xs text-theme-muted">Click id</dt>
                                <dd className="font-medium">
                                    {conversion.has_click_id ? conversion.click_id_type : 'Missing'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-theme-muted">When</dt>
                                <dd>{conversion.conversion_time || '—'}</dd>
                            </div>
                            <div>
                                <dt className="text-xs text-theme-muted">Attempts</dt>
                                <dd>{conversion.attempt_count}</dd>
                            </div>
                        </dl>
                        {conversion.last_error && (
                            <p className="mt-2 break-words text-xs text-[var(--dangerColor)]">{conversion.last_error}</p>
                        )}
                        {conversion.can_retry && (
                            <button
                                type="button"
                                className={`${quiet} mt-3`}
                                onClick={() => router.post(`/affiliate-conversions/${conversion.id}/retry`)}
                            >
                                Retry
                            </button>
                        )}
                    </article>
                ))}
            </div>
        </Layout>
    );
}
