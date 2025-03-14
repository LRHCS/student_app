-- Alter achievements table to change name and description columns to jsonb type
ALTER TABLE achievements 
  ALTER COLUMN name TYPE jsonb USING name::jsonb,
  ALTER COLUMN description TYPE jsonb USING description::jsonb;
