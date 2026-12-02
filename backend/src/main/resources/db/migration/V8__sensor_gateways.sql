CREATE TABLE sensor_gateway (
 id UUID PRIMARY KEY, asset_id UUID NOT NULL REFERENCES infrastructure_asset(id),
 name VARCHAR(160) NOT NULL, token_hash VARCHAR(64) NOT NULL UNIQUE,
 simulated BOOLEAN NOT NULL DEFAULT false, active BOOLEAN NOT NULL DEFAULT true,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE operational_measurement ADD COLUMN gateway_id UUID REFERENCES sensor_gateway(id), ADD COLUMN message_id UUID;
CREATE UNIQUE INDEX measurement_gateway_message ON operational_measurement(gateway_id,message_id) WHERE gateway_id IS NOT NULL;

