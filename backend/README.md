# GridPulse API

Initial Spring Boot and PostgreSQL foundation for the GridPulse application.

## Requirements

- Java 17 or newer
- Maven 3.6.3 or newer, or Docker with Docker Compose

Spring Boot 4.2 requires Java 17 or newer. On this workstation, Temurin 17 and Maven 3.9.16 are installed in the per-user `GridPulseDevTools` folder. In a new PowerShell session, load them with:

```powershell
. .\scripts\Use-GridPulseDevTools.ps1
```

## Run with Docker Compose

From the repository root:

```sh
docker compose up --build
```

The API starts on `http://localhost:8080`; PostgreSQL is available on port `5432`. Flyway applies the initial schema migration automatically. Set `POSTGRES_PASSWORD` in the environment before starting if you want a different local database password.

Check `GET /api/health` for the API status. Spring Boot's database health check is available at `/actuator/health`.

The default Compose credentials are for local development only. Replace them and add authentication/authorization before exposing any application endpoints outside a trusted development environment.

## Initial schema

The first migration creates users and roles, distribution zones, infrastructure assets, dataset imports, measurements, predictions, alerts, maintenance tasks, and audit logs. The application API currently exposes only its health endpoint; domain APIs and authentication are the next backend implementation steps.

## Superuser access

From the project root, with the backend running, open an interactive terminal and run:

    docker compose exec backend java -jar /app/app.jar --server.port=0 --server.address=127.0.0.1 --gridpulse.bootstrap=true

Enter an unused email address and a password of 12–128 characters at the prompts. The password is hidden. This command only creates the first administrator. Open the frontend and sign in using those credentials to manage accounts under Administration. Select Manage, set Account access to Enabled and save to approve an engineer.

Consumers can sign in immediately after registration. Engineer accounts start inactive. Residents can access only their own submitted reports and approved engineers can review all reports. Operational readings and maintenance tasks remain illustrative local data.
