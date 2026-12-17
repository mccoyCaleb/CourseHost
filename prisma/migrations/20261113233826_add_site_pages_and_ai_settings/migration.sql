-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SitePage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "isHome" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "projectId" TEXT NOT NULL,
    CONSTRAINT "SitePage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_SitePage" ("content", "createdAt", "id", "isHome", "projectId", "slug", "title", "updatedAt") SELECT "content", "createdAt", "id", "isHome", "projectId", "slug", "title", "updatedAt" FROM "SitePage";
DROP TABLE "SitePage";
ALTER TABLE "new_SitePage" RENAME TO "SitePage";
CREATE INDEX "SitePage_projectId_idx" ON "SitePage"("projectId");
CREATE UNIQUE INDEX "SitePage_projectId_slug_key" ON "SitePage"("projectId", "slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
