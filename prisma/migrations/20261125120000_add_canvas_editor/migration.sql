ALTER TABLE "SitePage" ADD COLUMN "canvasHeight" INTEGER NOT NULL DEFAULT 1600;
ALTER TABLE "SitePage" ADD COLUMN "canvasInitialized" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "CanvasElement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "assetUrl" TEXT NOT NULL DEFAULT '',
    "href" TEXT NOT NULL DEFAULT '',
    "x" REAL NOT NULL DEFAULT 80,
    "y" REAL NOT NULL DEFAULT 80,
    "width" REAL NOT NULL DEFAULT 420,
    "height" REAL NOT NULL DEFAULT 180,
    "rotation" REAL NOT NULL DEFAULT 0,
    "zIndex" INTEGER NOT NULL DEFAULT 0,
    "fontSize" INTEGER NOT NULL DEFAULT 24,
    "color" TEXT NOT NULL DEFAULT '#202c3b',
    "backgroundColor" TEXT NOT NULL DEFAULT 'transparent',
    "fontFamily" TEXT NOT NULL DEFAULT 'inherit',
    "textAlign" TEXT NOT NULL DEFAULT 'left',
    "borderRadius" INTEGER NOT NULL DEFAULT 0,
    "alt" TEXT NOT NULL DEFAULT '',
    "customHtml" TEXT NOT NULL DEFAULT '',
    "customCss" TEXT NOT NULL DEFAULT '',
    "customJs" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "pageId" TEXT NOT NULL,
    CONSTRAINT "CanvasElement_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "SitePage" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "CanvasElement_pageId_zIndex_idx" ON "CanvasElement"("pageId", "zIndex");
