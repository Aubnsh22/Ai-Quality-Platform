-- CreateTable
CREATE TABLE `RagChunk` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `projectId` INTEGER NOT NULL,
    `baseSha` VARCHAR(191) NOT NULL,
    `path` VARCHAR(512) NOT NULL,
    `blobSha` VARCHAR(191) NOT NULL,
    `startLine` INTEGER NOT NULL,
    `endLine` INTEGER NOT NULL,
    `symbol` VARCHAR(255) NULL,
    `content` TEXT NOT NULL,
    `embedding` LONGTEXT NULL,

    INDEX `RagChunk_projectId_baseSha_idx`(`projectId`, `baseSha`),
    INDEX `RagChunk_projectId_path_idx`(`projectId`, `path`),
    UNIQUE INDEX `RagChunk_projectId_baseSha_path_startLine_key`(`projectId`, `baseSha`, `path`, `startLine`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `RagChunk` ADD CONSTRAINT `RagChunk_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
