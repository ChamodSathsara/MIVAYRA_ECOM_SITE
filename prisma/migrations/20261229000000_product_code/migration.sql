-- Product code shown to customers and staff, e.g. MV-1001.
ALTER TABLE "Product" ADD COLUMN "code" TEXT;
CREATE UNIQUE INDEX "Product_code_key" ON "Product"("code");

-- Give every existing product a code, oldest first.
UPDATE "Product" p SET "code" = 'MV-' || (1000 + n.rn)
FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY "createdAt", id) AS rn FROM "Product") n
WHERE p.id = n.id;
