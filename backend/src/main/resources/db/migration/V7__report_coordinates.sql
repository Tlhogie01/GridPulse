ALTER TABLE resident_report ADD COLUMN latitude numeric(9,6), ADD COLUMN longitude numeric(9,6);
ALTER TABLE resident_report ADD CONSTRAINT report_coordinates_valid CHECK (
 (latitude IS NULL AND longitude IS NULL) OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180));

