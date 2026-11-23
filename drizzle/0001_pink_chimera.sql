CREATE TABLE `brand_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`brandName` varchar(160) NOT NULL,
	`logoKey` varchar(512),
	`logoUrl` varchar(512),
	`primaryColor` varchar(16) NOT NULL DEFAULT '#FF7043',
	`secondaryColor` varchar(16) NOT NULL DEFAULT '#FFF4E8',
	`accentColor` varchar(16) NOT NULL DEFAULT '#242044',
	`complementaryColor` varchar(16) NOT NULL DEFAULT '#668C69',
	`typographyPreferences` text,
	`visualReferences` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `brand_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`generationId` int,
	`pageNumber` int,
	`fileType` varchar(16) NOT NULL,
	`width` int,
	`height` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `exports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `generations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`pageNumber` int NOT NULL DEFAULT 1,
	`version` int NOT NULL DEFAULT 1,
	`provider` varchar(60) NOT NULL,
	`model` varchar(80) NOT NULL,
	`prompt` text NOT NULL,
	`command` text,
	`referenceImageKey` varchar(512),
	`generatedImageKey` varchar(512),
	`generatedImageUrl` varchar(512),
	`width` int,
	`height` int,
	`generationParameters` text,
	`parentGenerationId` int,
	`status` enum('pending','success','failed') NOT NULL DEFAULT 'pending',
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `generations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int,
	`name` varchar(200) NOT NULL,
	`category` varchar(120),
	`currentPrice` decimal(10,2) NOT NULL,
	`previousPrice` decimal(10,2),
	`description` text,
	`features` text,
	`benefits` text,
	`affiliateLink` varchar(1024),
	`notes` text,
	`imageKey` varchar(512) NOT NULL,
	`imageUrl` varchar(512) NOT NULL,
	`imageMimeType` varchar(80),
	`analysis` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `products_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `project_pages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`pageNumber` int NOT NULL,
	`generationId` int,
	`imageUrl` varchar(512),
	`imageKey` varchar(512),
	`role` varchar(60),
	`headline` varchar(240),
	`planJson` text,
	`status` varchar(40) NOT NULL DEFAULT 'pending',
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `project_pages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int,
	`name` varchar(200) NOT NULL,
	`productId` int NOT NULL,
	`format` varchar(32) NOT NULL,
	`pagesCount` int NOT NULL DEFAULT 1,
	`artisticStyle` varchar(40) NOT NULL,
	`customInstructions` text,
	`status` enum('draft','generating','ready','approved','failed') NOT NULL DEFAULT 'draft',
	`approvedGenerationId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `projects_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `exports_project_idx` ON `exports` (`projectId`);--> statement-breakpoint
CREATE INDEX `generations_project_idx` ON `generations` (`projectId`);--> statement-breakpoint
CREATE INDEX `generations_created_idx` ON `generations` (`createdAt`);--> statement-breakpoint
CREATE INDEX `products_created_idx` ON `products` (`createdAt`);--> statement-breakpoint
CREATE INDEX `project_pages_project_idx` ON `project_pages` (`projectId`);--> statement-breakpoint
CREATE INDEX `projects_product_idx` ON `projects` (`productId`);--> statement-breakpoint
CREATE INDEX `projects_created_idx` ON `projects` (`createdAt`);