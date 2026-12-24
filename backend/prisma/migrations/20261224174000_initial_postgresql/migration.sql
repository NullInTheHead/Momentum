BEGIN;

-- Use the existing public schema. Creating it would require database-wide CREATE.

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- CreateTable
CREATE TABLE "Badge" (
    "badge_id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "Badge_pkey" PRIMARY KEY ("badge_id")
);

-- CreateTable
CREATE TABLE "Friendship" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "friend_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Friendship_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Habit" (
    "habit_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "daily_deadline" TEXT,
    "goal" TEXT,
    "is_shared" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Habit_pkey" PRIMARY KEY ("habit_id")
);

-- CreateTable
CREATE TABLE "HabitLog" (
    "log_id" SERIAL NOT NULL,
    "habit_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "log_date" DATE NOT NULL,
    "completed_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP,
    "points_awarded" INTEGER NOT NULL DEFAULT 10,

    CONSTRAINT "HabitLog_pkey" PRIMARY KEY ("log_id")
);

-- CreateTable
CREATE TABLE "SharedHabit" (
    "id" SERIAL NOT NULL,
    "habit_id" INTEGER NOT NULL,
    "owner_id" INTEGER NOT NULL,
    "partner_id" INTEGER NOT NULL,

    CONSTRAINT "SharedHabit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserBadge" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "badge_id" INTEGER NOT NULL,
    "awarded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserBadge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserScore" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "total_score" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "current_streak" INTEGER NOT NULL DEFAULT 0,
    "longest_streak" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "UserScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "user_id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "profile_picture_url" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "role" "Role" NOT NULL DEFAULT 'USER',

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Badge_code_key" ON "Badge"("code");

-- CreateIndex
CREATE INDEX "Friendship_friend_id_idx" ON "Friendship"("friend_id");

-- CreateIndex
CREATE INDEX "Friendship_friend_id_status_idx" ON "Friendship"("friend_id", "status");

-- CreateIndex
CREATE INDEX "Friendship_status_idx" ON "Friendship"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Friendship_user_id_friend_id_key" ON "Friendship"("user_id", "friend_id");

-- CreateIndex
CREATE INDEX "Habit_user_id_status_idx" ON "Habit"("user_id", "status");

-- CreateIndex
CREATE INDEX "Habit_status_idx" ON "Habit"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Habit_habit_id_user_id_key" ON "Habit"("habit_id", "user_id");

-- CreateIndex
CREATE INDEX "HabitLog_user_id_log_date_idx" ON "HabitLog"("user_id", "log_date");

-- CreateIndex
CREATE INDEX "HabitLog_habit_id_log_date_idx" ON "HabitLog"("habit_id", "log_date");

-- CreateIndex
CREATE UNIQUE INDEX "HabitLog_habit_id_user_id_log_date_key" ON "HabitLog"("habit_id", "user_id", "log_date");

-- CreateIndex
CREATE INDEX "SharedHabit_owner_id_idx" ON "SharedHabit"("owner_id");

-- CreateIndex
CREATE INDEX "SharedHabit_partner_id_idx" ON "SharedHabit"("partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "SharedHabit_habit_id_partner_id_key" ON "SharedHabit"("habit_id", "partner_id");

-- CreateIndex
CREATE INDEX "UserBadge_badge_id_idx" ON "UserBadge"("badge_id");

-- CreateIndex
CREATE UNIQUE INDEX "UserBadge_user_id_badge_id_key" ON "UserBadge"("user_id", "badge_id");

-- CreateIndex
CREATE UNIQUE INDEX "UserScore_user_id_key" ON "UserScore"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- AddForeignKey
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_friend_id_fkey" FOREIGN KEY ("friend_id") REFERENCES "users"("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Habit" ADD CONSTRAINT "Habit_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HabitLog" ADD CONSTRAINT "HabitLog_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HabitLog" ADD CONSTRAINT "HabitLog_habit_id_fkey" FOREIGN KEY ("habit_id") REFERENCES "Habit"("habit_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SharedHabit" ADD CONSTRAINT "SharedHabit_habit_id_owner_id_fkey" FOREIGN KEY ("habit_id", "owner_id") REFERENCES "Habit"("habit_id", "user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "SharedHabit" ADD CONSTRAINT "SharedHabit_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "SharedHabit" ADD CONSTRAINT "SharedHabit_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "users"("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_badge_id_fkey" FOREIGN KEY ("badge_id") REFERENCES "Badge"("badge_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserScore" ADD CONSTRAINT "UserScore_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Cross-column invariants are maintained here, outside Prisma's schema DSL.
ALTER TABLE "users" ADD CONSTRAINT "users_username_format"
    CHECK (username ~ '^[a-z0-9_]{3,30}$');

ALTER TABLE "Habit" ADD CONSTRAINT "Habit_schedule"
    CHECK (frequency IN ('daily', 'weekdays', 'weekends', '3x per week', '5x per week')
      AND status IN ('active', 'archived')
      AND (daily_deadline IS NULL OR daily_deadline ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'));

ALTER TABLE "SharedHabit" ADD CONSTRAINT "SharedHabit_distinct_people"
    CHECK (owner_id <> partner_id);

ALTER TABLE "Friendship" ADD CONSTRAINT "Friendship_valid_pair"
    CHECK (user_id <> friend_id AND status IN ('PENDING', 'ACCEPTED'));

-- The request has a direction but the pair is unique in both directions.
CREATE UNIQUE INDEX "Friendship_unordered_pair"
    ON "Friendship" (LEAST(user_id, friend_id), GREATEST(user_id, friend_id));

COMMIT;
