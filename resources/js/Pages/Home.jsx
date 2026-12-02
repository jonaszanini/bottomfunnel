import { Head } from '@inertiajs/react';
import GuestLayout from '../Components/GuestLayout';
import LoginForm from '../Components/LoginForm';

const aboutParagraphs = [
    'BottomFunnel is an internal tool that Jonas Zanini uses to manage his Google Ads search campaigns and his affiliate product research.',
    'It connects to the Google Ads API through Google OAuth to read account data and keyword planning data, such as keyword search volumes, for the accounts he manages.',
    'Access is limited to authorized users.',
];

function AboutCard() {
    return (
        <section className="rounded-xl border border-theme bg-theme-surface p-5 sm:p-6 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-theme-muted">
                Internal campaign management
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-theme-primary">
                BottomFunnel
            </h1>
            <p className="mt-2 text-sm sm:text-base text-theme-secondary">
                Internal campaign management tool.
            </p>

            <div className="mt-6 pt-5 border-t border-theme">
                <h2 className="text-base font-semibold text-theme-primary">What BottomFunnel does</h2>
                <div className="mt-3 space-y-3 text-sm leading-relaxed text-theme-secondary">
                    {aboutParagraphs.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                    ))}
                </div>
            </div>
        </section>
    );
}

export default function Home() {
    return (
        <GuestLayout
            title="BottomFunnel"
            aside={<AboutCard />}
        >
            <Head>
                <meta
                    head-key="description"
                    name="description"
                    content="BottomFunnel is an internal tool used by Jonas Zanini to manage Google Ads search campaigns and affiliate product research."
                />
            </Head>
            <LoginForm heading="Log in" />
        </GuestLayout>
    );
}
