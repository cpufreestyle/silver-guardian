// 大陆本地部署容器启动时执行的数据库迁移（幂等）。
// 复用与项目 src/lib/db/migrate.ts 相同的 drizzle 迁移逻辑，但用纯 JS，
// 以便在无 bun/ts-node 的 node:20 运行镜像里直接执行。
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import path from "node:path";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("❌ DATABASE_URL 未设置，无法迁移。请在 .env.cn 中配置。");
  process.exit(1);
}

const client = postgres(url, { max: 1 });
const db = drizzle(client);

try {
  console.log("⏳ 正在执行数据库迁移...");
  const start = Date.now();
  await migrate(db, {
    migrationsFolder: path.join(process.cwd(), "src/lib/db/migrations"),
  });
  console.log(`✅ 迁移完成，用时 ${Date.now() - start} ms`);
  await client.end();
  process.exit(0);
} catch (err) {
  console.error("❌ 迁移失败");
  console.error(err);
  process.exit(1);
}
