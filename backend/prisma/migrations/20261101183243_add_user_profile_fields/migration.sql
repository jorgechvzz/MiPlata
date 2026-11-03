-- CreateEnum
CREATE TYPE "Occupation" AS ENUM ('STUDENT', 'PART_TIME', 'FULL_TIME', 'OTHER');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "last_name" TEXT,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "occupation" "Occupation",
ADD COLUMN     "occupation_other" TEXT;
