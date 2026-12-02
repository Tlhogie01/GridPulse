ALTER TABLE app_user ADD COLUMN pending boolean NOT NULL DEFAULT false,
 ADD CONSTRAINT pending_accounts_inactive CHECK (NOT (active AND pending));
UPDATE app_user u SET pending=true WHERE NOT active
 AND EXISTS (SELECT 1 FROM user_role ur JOIN app_role r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.name='MAINTENANCE_ENGINEER')
 AND NOT EXISTS (SELECT 1 FROM audit_log l WHERE l.entity_id=u.id AND l.action='MANAGE_ACCOUNT' AND l.details->>'active'='true');
