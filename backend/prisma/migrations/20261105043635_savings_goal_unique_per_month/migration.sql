/*
  Warnings:

  - A unique constraint covering the columns `[user_id,month,year]` on the table `savings_goals` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "savings_goals_user_id_month_year_key" ON "savings_goals"("user_id", "month", "year");
