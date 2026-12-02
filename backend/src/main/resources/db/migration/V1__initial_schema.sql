CREATE TABLE app_user (
    id              UUID PRIMARY KEY,
    email           VARCHAR(320) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    display_name    VARCHAR(160) NOT NULL,
    active          BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE app_role (
    id              SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            VARCHAR(40) NOT NULL UNIQUE
);

CREATE TABLE user_role (
    user_id         UUID NOT NULL REFERENCES app_user(id),
    role_id         SMALLINT NOT NULL REFERENCES app_role(id),
    PRIMARY KEY (user_id, role_id)
);

INSERT INTO app_role (name) VALUES
    ('ADMIN'), ('GRID_MANAGER'), ('MAINTENANCE_ENGINEER'),
    ('FIELD_TECHNICIAN'), ('DATA_ANALYST'), ('EXECUTIVE');

CREATE TABLE distribution_zone (
    id              UUID PRIMARY KEY,
    code            VARCHAR(80) NOT NULL UNIQUE,
    name            VARCHAR(160) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE infrastructure_asset (
    id                  UUID PRIMARY KEY,
    asset_tag           VARCHAR(100) NOT NULL UNIQUE,
    name                VARCHAR(200) NOT NULL,
    asset_type          VARCHAR(30) NOT NULL CHECK (asset_type IN ('TRANSFORMER', 'FEEDER')),
    operational_status VARCHAR(30) NOT NULL DEFAULT 'UNKNOWN'
                        CHECK (operational_status IN ('ACTIVE', 'INACTIVE', 'UNDER_MAINTENANCE', 'UNKNOWN')),
    manufacturer        VARCHAR(160),
    rated_capacity_kva  NUMERIC(14, 3) CHECK (rated_capacity_kva IS NULL OR rated_capacity_kva > 0),
    installation_date   DATE,
    zone_id             UUID REFERENCES distribution_zone(id),
    latitude            NUMERIC(9, 6) CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
    longitude           NUMERIC(9, 6) CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_asset_zone ON infrastructure_asset(zone_id);
CREATE INDEX idx_asset_type_status ON infrastructure_asset(asset_type, operational_status);

CREATE TABLE dataset_import (
    id              UUID PRIMARY KEY,
    file_name       VARCHAR(255) NOT NULL,
    source          VARCHAR(255),
    status          VARCHAR(30) NOT NULL CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')),
    row_count       BIGINT NOT NULL DEFAULT 0 CHECK (row_count >= 0),
    error_count     BIGINT NOT NULL DEFAULT 0 CHECK (error_count >= 0),
    error_summary   TEXT,
    imported_by     UUID REFERENCES app_user(id),
    started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at    TIMESTAMPTZ
);

CREATE TABLE operational_measurement (
    id                  UUID PRIMARY KEY,
    asset_id            UUID NOT NULL REFERENCES infrastructure_asset(id),
    observed_at         TIMESTAMPTZ NOT NULL,
    voltage_v           NUMERIC(14, 4),
    current_a           NUMERIC(14, 4),
    active_power_kw     NUMERIC(14, 4),
    reactive_power_kvar NUMERIC(14, 4),
    apparent_power_kva  NUMERIC(14, 4),
    loading_percent     NUMERIC(8, 3) CHECK (loading_percent IS NULL OR loading_percent >= 0),
    source              VARCHAR(120) NOT NULL,
    import_id           UUID REFERENCES dataset_import(id),
    original_data       JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (asset_id, observed_at, source)
);
CREATE INDEX idx_measurement_asset_time ON operational_measurement(asset_id, observed_at DESC);

CREATE TABLE prediction (
    id                  UUID PRIMARY KEY,
    asset_id            UUID REFERENCES infrastructure_asset(id),
    prediction_type     VARCHAR(40) NOT NULL CHECK (prediction_type IN ('ANOMALY', 'FAILURE_RISK', 'DEMAND_FORECAST')),
    model_version       VARCHAR(100) NOT NULL,
    status              VARCHAR(20) NOT NULL CHECK (status IN ('SUCCEEDED', 'FAILED', 'PENDING')),
    score               NUMERIC(12, 6),
    result              JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message       TEXT,
    predicted_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_prediction_asset_time ON prediction(asset_id, predicted_at DESC);

CREATE TABLE alert (
    id              UUID PRIMARY KEY,
    asset_id        UUID REFERENCES infrastructure_asset(id),
    prediction_id   UUID REFERENCES prediction(id),
    severity        VARCHAR(20) NOT NULL CHECK (severity IN ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    category        VARCHAR(60) NOT NULL,
    title           VARCHAR(200) NOT NULL,
    description     TEXT NOT NULL,
    status          VARCHAR(30) NOT NULL DEFAULT 'OPEN'
                    CHECK (status IN ('OPEN', 'ACKNOWLEDGED', 'ASSIGNED', 'RESOLVED', 'DISMISSED')),
    detected_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    assigned_to     UUID REFERENCES app_user(id),
    resolved_at     TIMESTAMPTZ
);
CREATE INDEX idx_alert_status_severity_time ON alert(status, severity, detected_at DESC);

CREATE TABLE maintenance_task (
    id                  UUID PRIMARY KEY,
    asset_id            UUID NOT NULL REFERENCES infrastructure_asset(id),
    alert_id            UUID REFERENCES alert(id),
    title               VARCHAR(200) NOT NULL,
    description         TEXT,
    priority            VARCHAR(20) NOT NULL DEFAULT 'NORMAL'
                        CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
    status              VARCHAR(30) NOT NULL DEFAULT 'PENDING'
                        CHECK (status IN ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'INVESTIGATION_REQUIRED', 'CANCELLED')),
    assigned_to         UUID REFERENCES app_user(id),
    due_at              TIMESTAMPTZ,
    findings            TEXT,
    created_by          UUID REFERENCES app_user(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at        TIMESTAMPTZ
);
CREATE INDEX idx_task_assignee_status ON maintenance_task(assigned_to, status);
CREATE INDEX idx_task_asset_created ON maintenance_task(asset_id, created_at DESC);

CREATE TABLE audit_log (
    id              UUID PRIMARY KEY,
    actor_id        UUID REFERENCES app_user(id),
    action          VARCHAR(100) NOT NULL,
    entity_type     VARCHAR(100) NOT NULL,
    entity_id       UUID,
    details         JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurred_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_actor_time ON audit_log(actor_id, occurred_at DESC);
