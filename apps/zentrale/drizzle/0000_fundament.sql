CREATE TABLE `audit_log` (
	`nummer` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`betreiber_id` text NOT NULL,
	`zeitpunkt` integer NOT NULL,
	`akteur` text NOT NULL,
	`aktion` text NOT NULL,
	`ziel` text NOT NULL,
	`grund` text NOT NULL,
	`inhalt` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_log_betreiber` ON `audit_log` (`betreiber_id`,`zeitpunkt`);--> statement-breakpoint
CREATE TABLE `betreiber` (
	`betreiber_id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`angelegt_am` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `einladungen` (
	`betreiber_id` text NOT NULL,
	`einladung_id` text NOT NULL,
	`rolle` text NOT NULL,
	`gueltig_bis` integer NOT NULL,
	`angelegt_von` text NOT NULL,
	`angelegt_am` integer NOT NULL,
	`angenommen_von` text,
	`angenommen_am` integer,
	PRIMARY KEY(`betreiber_id`, `einladung_id`)
);
--> statement-breakpoint
CREATE TABLE `ereignisse` (
	`betreiber_id` text NOT NULL,
	`ereignis_id` text NOT NULL,
	`zeitpunkt` integer NOT NULL,
	`art` text NOT NULL,
	`schwere` text NOT NULL,
	`ziel` text NOT NULL,
	`text` text NOT NULL,
	PRIMARY KEY(`betreiber_id`, `ereignis_id`)
);
--> statement-breakpoint
CREATE INDEX `ereignisse_zeitpunkt` ON `ereignisse` (`zeitpunkt`);--> statement-breakpoint
CREATE TABLE `geheimnisse` (
	`betreiber_id` text NOT NULL,
	`geheimnis_id` text NOT NULL,
	`zweck` text NOT NULL,
	`wert` text NOT NULL,
	`geaendert_am` integer NOT NULL,
	PRIMARY KEY(`betreiber_id`, `geheimnis_id`)
);
--> statement-breakpoint
CREATE TABLE `mitglieder` (
	`betreiber_id` text NOT NULL,
	`nutzer_id` text NOT NULL,
	`rolle` text NOT NULL,
	`angelegt_am` integer NOT NULL,
	PRIMARY KEY(`betreiber_id`, `nutzer_id`)
);
--> statement-breakpoint
CREATE INDEX `mitglieder_nutzer` ON `mitglieder` (`nutzer_id`);--> statement-breakpoint
CREATE TABLE `tokens` (
	`betreiber_id` text NOT NULL,
	`token_id` text NOT NULL,
	`zweck` text NOT NULL,
	`hash` text NOT NULL,
	`gueltig_bis` integer,
	`angelegt_am` integer NOT NULL,
	PRIMARY KEY(`betreiber_id`, `token_id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tokens_hash_unique` ON `tokens` (`hash`);--> statement-breakpoint
CREATE TABLE `benachrichtigung_einstellungen` (
	`betreiber_id` text PRIMARY KEY NOT NULL,
	`smtp_host` text,
	`smtp_port` integer,
	`smtp_sicherheit` text,
	`smtp_benutzer` text,
	`absender` text,
	`ruhe_von` text,
	`ruhe_bis` text,
	`geaendert_am` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `empfaenger` (
	`betreiber_id` text NOT NULL,
	`empfaenger_id` text NOT NULL,
	`art` text NOT NULL,
	`anzeige` text NOT NULL,
	`ab_schwere` text NOT NULL,
	`geheim` text,
	`angelegt_am` integer NOT NULL,
	PRIMARY KEY(`betreiber_id`, `empfaenger_id`)
);
--> statement-breakpoint
CREATE TABLE `zustellungen` (
	`betreiber_id` text NOT NULL,
	`zustellung_id` text NOT NULL,
	`ereignis_id` text NOT NULL,
	`empfaenger_id` text NOT NULL,
	`schwere` text NOT NULL,
	`zustand` text NOT NULL,
	`versuche` integer NOT NULL,
	`faellig_am` integer NOT NULL,
	`fehler` text,
	`angelegt_am` integer NOT NULL,
	`erledigt_am` integer,
	PRIMARY KEY(`betreiber_id`, `zustellung_id`)
);
--> statement-breakpoint
CREATE INDEX `zustellungen_faellig` ON `zustellungen` (`zustand`,`faellig_am`);--> statement-breakpoint
CREATE INDEX `zustellungen_angelegt` ON `zustellungen` (`betreiber_id`,`angelegt_am`);--> statement-breakpoint
CREATE INDEX `zustellungen_ereignis` ON `zustellungen` (`betreiber_id`,`ereignis_id`);--> statement-breakpoint
CREATE TABLE `befunde` (
	`betreiber_id` text NOT NULL,
	`ziel` text NOT NULL,
	`art` text NOT NULL,
	`merkmal` text NOT NULL,
	`schwere` text NOT NULL,
	`text` text NOT NULL,
	`seit` integer NOT NULL,
	`gemeldet_am` integer,
	PRIMARY KEY(`betreiber_id`, `ziel`, `art`, `merkmal`)
);
--> statement-breakpoint
CREATE TABLE `dienst_pruefungen` (
	`betreiber_id` text NOT NULL,
	`dienst_id` text NOT NULL,
	`zustand` text NOT NULL,
	`grund` text NOT NULL,
	`seit` integer NOT NULL,
	`geprueft_am` integer NOT NULL,
	`zertifikat_bis` integer,
	PRIMARY KEY(`betreiber_id`, `dienst_id`),
	FOREIGN KEY (`betreiber_id`,`dienst_id`) REFERENCES `dienste`(`betreiber_id`,`dienst_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `dienst_verfuegbarkeit` (
	`betreiber_id` text NOT NULL,
	`dienst_id` text NOT NULL,
	`stunde` integer NOT NULL,
	`gemessen` integer NOT NULL,
	`rot` integer NOT NULL,
	PRIMARY KEY(`betreiber_id`, `dienst_id`, `stunde`),
	FOREIGN KEY (`betreiber_id`,`dienst_id`) REFERENCES `dienste`(`betreiber_id`,`dienst_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `dienst_verfuegbarkeit_stunde` ON `dienst_verfuegbarkeit` (`stunde`);--> statement-breakpoint
CREATE TABLE `dienste` (
	`betreiber_id` text NOT NULL,
	`dienst_id` text NOT NULL,
	`quelle_id` text,
	`name` text NOT NULL,
	`host` text NOT NULL,
	`pfad` text NOT NULL,
	`angelegt_am` integer NOT NULL,
	`entfernt_am` integer,
	PRIMARY KEY(`betreiber_id`, `dienst_id`),
	FOREIGN KEY (`betreiber_id`,`quelle_id`) REFERENCES `quellen`(`betreiber_id`,`quelle_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `dienste_quelle` ON `dienste` (`betreiber_id`,`quelle_id`);--> statement-breakpoint
CREATE TABLE `quellen` (
	`betreiber_id` text NOT NULL,
	`quelle_id` text NOT NULL,
	`name` text NOT NULL,
	`angelegt_am` integer NOT NULL,
	`entfernt_am` integer,
	`gemeldet_am` integer,
	`meldung` text,
	PRIMARY KEY(`betreiber_id`, `quelle_id`)
);
--> statement-breakpoint
CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_user` ON `account` (`user_id`);--> statement-breakpoint
CREATE TABLE `invitation` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`email` text NOT NULL,
	`role` text,
	`status` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`inviter_id` text NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`inviter_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `member` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `member_organization` ON `member` (`organization_id`);--> statement-breakpoint
CREATE INDEX `member_user` ON `member` (`user_id`);--> statement-breakpoint
CREATE TABLE `organization` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`logo` text,
	`created_at` integer NOT NULL,
	`metadata` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `organization_slug_unique` ON `organization` (`slug`);--> statement-breakpoint
CREATE TABLE `passkey` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text,
	`public_key` text NOT NULL,
	`user_id` text NOT NULL,
	`credential_id` text NOT NULL,
	`counter` integer NOT NULL,
	`device_type` text NOT NULL,
	`backed_up` integer NOT NULL,
	`transports` text,
	`created_at` integer,
	`aaguid` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `passkey_user` ON `passkey` (`user_id`);--> statement-breakpoint
CREATE INDEX `passkey_credential` ON `passkey` (`credential_id`);--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	`active_organization_id` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `session_user` ON `session` (`user_id`);--> statement-breakpoint
CREATE TABLE `two_factor` (
	`id` text PRIMARY KEY NOT NULL,
	`secret` text NOT NULL,
	`backup_codes` text NOT NULL,
	`user_id` text NOT NULL,
	`verified` integer DEFAULT true,
	`failed_verification_count` integer DEFAULT 0,
	`locked_until` integer,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `two_factor_user` ON `two_factor` (`user_id`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`two_factor_enabled` integer DEFAULT false
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verification_identifier` ON `verification` (`identifier`);