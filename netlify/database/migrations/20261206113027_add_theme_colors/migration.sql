ALTER TABLE "settings"
ADD COLUMN "theme" jsonb
DEFAULT '{"background":"#F7F5F0","primary":"#163D4A","accent":"#B86B4B","text":"#252B30"}'
NOT NULL;
