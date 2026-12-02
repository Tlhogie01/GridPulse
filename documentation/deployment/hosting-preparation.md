# GridPulse hosting preparation

Render is a candidate for an initial hosted deployment with managed PostgreSQL. A provider account, billing method and deployment target have not been created. Confirm the selected service's region, price, database backup and recovery features before ordering.

The current Docker Compose file is for local development. Do not expose it directly to the internet. It uses a development database password and publishes service ports locally. Production needs a unique database credential in a secret manager, a private database, independent encrypted backups with restore tests, restricted network access, automated updates and monitoring. Preserve the database volume during upgrades.

The application needs a public HTTPS origin and a trusted TLS configuration. TLS must be terminated either by the backend or by a correctly configured, isolated trusted proxy. The backend currently checks Servlet request security for sensor submissions. Merely adding X-Forwarded-Proto at a public endpoint is not sufficient. Untrusted clients must not be able to reach the backend directly or control trusted forwarding headers.

Set GRIDPULSE_WEB_URL to the public HTTPS origin. Provision SMTP credentials securely and verify mail delivery. Establish secure session settings, administrative account recovery, device credential lifecycle and rate limiting before opening the service publicly. Sensor clients need unique gateway credentials and clock synchronisation. Modbus must stay on a protected site network.

Before handling real users or infrastructure, conduct a production security and privacy review, verify consent for stored report locations and photos, set a retention policy, test backups, audit access and review outage-warning thresholds. The current implementation does not provide a high-availability or incident-response guarantee.

For local TLS verification, gateway/docker-compose.https-test.yml uses a disposable database and a self-signed certificate. This is for local testing only and must not be used as a public certificate or production database.


# Free Render setup

The root render.yaml describes a free web service and free Postgres. The hosted database is separate from the local database. Render's free database expires after 30 days and has no backups. Use only disposable test data. Free services block SMTP ports 25, 465 and 587, so Gmail delivery and password recovery are unavailable.

Dockerfile.render bundles the frontend and backend into a single service. The first start uses GRIDPULSE_INITIAL_ADMIN_EMAIL and GRIDPULSE_INITIAL_ADMIN_PASSWORD to create a superuser if none exists. Enter these as Render secret environment values, never in Git. Remove the bootstrap password and email from Render after confirming sign-in. Deleting or recreating the database requires setting new bootstrap values again.

The sensor endpoint currently rejects requests terminated at Render's proxy because the application does not yet trust Render forwarding headers. Leave it unavailable until an authenticated, tested proxy configuration is established. Free hosting is not appropriate for real transformer monitoring or sensitive resident reports.

The deployment files have been built and checked locally against an isolated PostgreSQL database. The Render profile enables secure session cookies. The local HTTP login check temporarily disabled secure cookies in its test container only.
