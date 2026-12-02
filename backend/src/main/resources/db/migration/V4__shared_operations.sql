ALTER TABLE operational_measurement ADD COLUMN oil_c NUMERIC(6,3),
 ADD COLUMN recorded_by UUID REFERENCES app_user(id);
ALTER TABLE infrastructure_asset ADD COLUMN version INT NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX unique_asset_tag_folded ON infrastructure_asset(lower(asset_tag));
ALTER TABLE alert ADD COLUMN version INT NOT NULL DEFAULT 0, ADD COLUMN assignee VARCHAR(160);
ALTER TABLE maintenance_task ADD COLUMN version INT NOT NULL DEFAULT 0, ADD COLUMN assignee VARCHAR(160);
