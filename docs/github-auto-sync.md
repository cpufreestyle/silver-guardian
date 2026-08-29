# GitHub 自动同步配置说明（方案①）

让 Eazo GitLab 上的代码改动，**自动同步到你的 GitHub 仓库** `cpufreestyle/silver-guardian`。
一次配置、永久自动、不依赖你的电脑。

## 原理
`.github/workflows/sync-from-gitlab.yml` 这个 GitHub Action 跑在你的 GitHub 仓库里，
定时（默认每 6 小时）+ 可手动触发，从 Eazo GitLab 拉最新 `main`，再推回 GitHub 的 `main`。

## 配置步骤（只做一次，约 5 分钟）

### 1. 先把仓库推上 GitHub（若还没做）
按之前给你的脚本，把代码从 Eazo GitLab 克隆后推到 `cpufreestyle/silver-guardian`。
（本 workflow 文件本身也会随代码一起推上去。）

### 2. 在 Eazo GitLab 生成一个只读令牌
- 打开 Eazo GitLab 项目 → **Settings → Access Tokens**。
- 角色选 **Reporter**，权限勾 **read_repository**，生成并复制令牌。

### 3. 拼出带令牌的克隆地址
格式：
```
https://oauth2:<上一步的只读令牌>@creator-gitlab.eazo.ai/eazo/silver-guardian-sqmhasde.git
```

### 4. 在 GitHub 仓库添加密钥
- 打开 `https://github.com/cpufreestyle/silver-guardian` → **Settings**
  → **Secrets and variables → Actions → New repository secret**。
- Name：`GITLAB_REPO_URL`
- Secret：粘贴第 3 步拼好的地址 → **Add secret**。

### 5. 完成 ✅
- 之后每 6 小时自动同步一次。
- 想立刻同步：仓库 **Actions** 标签 → 选 **Sync from Eazo GitLab** → **Run workflow**。

## 常见问题
- **改同步频率**：编辑 workflow 里的 `cron`。例如每小时：`0 * * * *`。
- **只想手动同步**：把 `schedule:` 那两行删掉，只保留 `workflow_dispatch`。
- **推送失败/权限报错**：确认仓库 Settings → Actions → General → Workflow permissions
  选了 **Read and write permissions**。
- **同步策略**：本 workflow 以 GitLab 的 `main` 为准（镜像式覆盖 GitHub 的 `main`），
  确保两边一致；请不要直接在 GitHub 上改 `main`，以免被覆盖。
