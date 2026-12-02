@php
    $themePreference = \App\Support\ThemeManager::getPreference();
    $themeHtmlClass = \App\Support\ThemeManager::getHtmlClass();
    $dataTheme = \App\Support\ThemeManager::getDataTheme();
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="{{ $themeHtmlClass }}" data-theme="{{ $dataTheme }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">

    <title>{{ ($page['component'] ?? '') === 'Home' ? 'BottomFunnel' : config('app.name', 'Flow Hub') }}</title>

    {{-- Immediate inline FOUC prevention and OS theme auto-detection --}}
    @include('partials.theme-head')

    {{-- Favicon Assets matching sidebar brand mark --}}
    <link rel="icon" type="image/svg+xml" href="{{ asset('favicon.svg') }}">
    <link rel="icon" type="image/png" sizes="32x32" href="{{ asset('favicon-32x32.png') }}">
    <link rel="icon" type="image/png" sizes="16x16" href="{{ asset('favicon-16x16.png') }}">
    <link rel="apple-touch-icon" sizes="180x180" href="{{ asset('apple-touch-icon.png') }}">
    <link rel="manifest" href="{{ asset('site.webmanifest') }}">

    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
    @inertiaHead
</head>
<body class="antialiased" style="background-color: var(--primaryBackgroundColor); color: var(--primaryTextColor);">
    @if (($page['component'] ?? '') === 'Home')
        <noscript>
            <main>
                <h1>BottomFunnel</h1>
                <p>Internal campaign management tool.</p>
                <h2>What BottomFunnel does</h2>
                <p>BottomFunnel is an internal tool that Jonas Zanini uses to manage his Google Ads search campaigns and his affiliate product research.</p>
                <p>It connects to the Google Ads API through Google OAuth to read account data and keyword planning data, such as keyword search volumes, for the accounts he manages.</p>
                <p>Access is limited to authorized users.</p>
                <a href="{{ url('/login') }}">Login</a>
                <a href="{{ url('/privacy-policy') }}">Privacy Policy</a>
                <a href="{{ url('/terms-of-service') }}">Terms of Service</a>
            </main>
        </noscript>
    @endif
    @inertia
</body>
</html>
