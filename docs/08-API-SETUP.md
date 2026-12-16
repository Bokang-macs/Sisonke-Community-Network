# API setup

The application reads environment variables from a `.env` file beside the app (or its parent directory). It also accepts `.env.txt` in the app directory for Windows setups. Keep this file private; the Apache rules block web access to it.

Copy the supplied environment file into the app directory when deploying. The update ZIP intentionally does not contain API credentials. If you maintain the values manually, start with `.env.example`.

## AI and place search

- `GOOGLE_API_KEY` or `GEMINI_API_KEY` enables live Sisonke assistant responses. If both are set, `GOOGLE_API_KEY` takes precedence. Calls use Google's Interactions API, send the key in `x-goog-api-key`, and set `store=false`. `GEMINI_MODELS` defaults to `gemini-3.8-flash,gemini-3.5-flash-lite`; retired Gemini 2.5 Flash entries are ignored and the service falls back to another model when appropriate. Restrict the key to Gemini API access. The app reports common key, quota, and connectivity failures without returning credentials or provider response bodies.
- `GOOGLE_MAPS_API_KEY` enables global place lookup from the map search. Geocoding runs on the server; the API key is not sent to the browser. Restrict the key to the Geocoding API and your server where the Google Cloud configuration allows it.

## Threat intelligence

- `VIRUSTOTAL_API_KEY` checks public URL, IP, and file hash reputation.
- `ABUSEIPDB_API_KEY` checks public IP addresses.
- `OTX_API_KEY` checks supported URLs, IPs, and file hashes against OTX pulses.
- `CIRCL_HASHLOOKUP_BASE_URL` configures the public hash lookup used for MD5, SHA-1, and SHA-256 indicators.

Provider responses that fail, are not configured, or do not support an indicator type remain unavailable or not applicable. A no-match result is not a guarantee that an indicator is safe.
