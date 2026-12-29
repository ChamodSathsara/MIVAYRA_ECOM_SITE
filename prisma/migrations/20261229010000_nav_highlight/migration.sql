-- Menu links drawn as a standout link.
ALTER TABLE "NavItem" ADD COLUMN "highlight" BOOLEAN NOT NULL DEFAULT false;
