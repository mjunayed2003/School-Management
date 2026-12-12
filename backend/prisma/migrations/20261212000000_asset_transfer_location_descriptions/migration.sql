-- Add location description columns to asset_assignment_histories so text-based
-- location transfers preserve full from/to audit history alongside room IDs.

ALTER TABLE "asset_assignment_histories"
  ADD COLUMN IF NOT EXISTS "from_location_description" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "to_location_description" VARCHAR(255);
