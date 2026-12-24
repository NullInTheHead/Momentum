-- Follow the three original migrations. Keep description, deadline and
-- target_per_week intact so older entries can be reconciled by their owner.
ALTER TABLE users
  ADD COLUMN role ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER',
  ADD COLUMN profile_picture_url MEDIUMTEXT NULL;
ALTER TABLE Habit
  ADD COLUMN goal VARCHAR(191) NULL,
  ADD COLUMN daily_deadline VARCHAR(191) NULL,
  ALTER COLUMN status SET DEFAULT 'active',
  ADD INDEX Habit_user_id_status_idx (user_id, status),
  ADD INDEX Habit_status_idx (status);
UPDATE Habit SET goal = description, status = LOWER(status);
ALTER TABLE HabitLog
  CHANGE COLUMN date log_date DATETIME(3) NOT NULL,
  RENAME INDEX HabitLog_habit_id_user_id_date_key TO HabitLog_habit_id_user_id_log_date_key,
  ALTER COLUMN points_awarded SET DEFAULT 10,
  ADD INDEX HabitLog_habit_id_log_date_idx (habit_id, log_date),
  ADD INDEX HabitLog_user_id_log_date_idx (user_id, log_date);
-- Preserve any unknown completion times instead of inventing a timestamp.
ALTER TABLE HabitLog MODIFY COLUMN completed_at DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3);
ALTER TABLE Friendship
  ADD INDEX Friendship_friend_id_status_idx (friend_id, status),
  ADD INDEX Friendship_status_idx (status);
