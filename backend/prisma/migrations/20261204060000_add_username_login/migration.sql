-- Admin masuk dengan username. Email tetap disimpan hanya sebagai data opsional.
ALTER TABLE "pengguna" ADD COLUMN "username" VARCHAR(50);
ALTER TABLE "pengguna" ALTER COLUMN "email" DROP NOT NULL;

UPDATE "pengguna"
SET "username" = 'admin'
WHERE "role" = 'ADMIN' AND "username" IS NULL;

CREATE UNIQUE INDEX "pengguna_username_key" ON "pengguna"("username");
