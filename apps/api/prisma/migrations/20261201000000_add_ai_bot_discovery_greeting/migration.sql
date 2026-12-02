-- AI bot chủ động: hỏi nhu cầu khách trước khi tư vấn + tự chào khi khách mới mở lời.
ALTER TABLE `AiBot` ADD COLUMN `discoverFirst` BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE `AiBot` ADD COLUMN `discoveryQuestions` JSON NULL;
ALTER TABLE `AiBot` ADD COLUMN `greetFirst` BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE `AiBot` ADD COLUMN `greeting` TEXT NULL;
