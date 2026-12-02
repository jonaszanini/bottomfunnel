<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    |
    | CORS is enabled only for the public tracking collector so browsers on
    | third-party sites can POST JSON to /t/collect. Other application
    | routes do not receive CORS headers. The tracking script at /t.js is
    | loaded with a classic script tag, which does not require CORS.
    |
    | Set CORS_ALLOWED_ORIGINS to * (default) or a comma-separated list of
    | origins. Credentials stay disabled so a wildcard origin remains valid.
    |
    | To learn more: https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS
    |
    */

    'paths' => [
        't/collect',
    ],

    'allowed_methods' => ['POST', 'OPTIONS'],

    'allowed_origins' => array_values(array_filter(array_map(
        trim(...),
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', '*')),
    ))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['Content-Type', 'Accept'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
