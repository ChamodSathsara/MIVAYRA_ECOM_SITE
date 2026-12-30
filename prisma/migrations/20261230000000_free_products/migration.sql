-- Free products: customers pay nothing for them, and an order of only free pieces has free delivery.
ALTER TABLE "Product" ADD COLUMN "isFree" BOOLEAN NOT NULL DEFAULT false;
