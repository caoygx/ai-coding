# CodePilot-X 安装和使用指南

## 📋 目录

- [安装](#安装)
- [配置](#配置)
- [快速开始](#快速开始)
- [核心功能](#核心功能)
- [高级用法](#高级用法)
- [故障排除](#故障排除)
- [最佳实践](#最佳实践)

---

## 🔧 安装

### 前置要求

- Node.js 20 LTS 或更高版本
- npm 或 yarn 包管理器
- 一个 LLM API Key（Anthropic、OpenAI 或 MiniMax）

### 从源码安装

```bash
# 克隆仓库
git clone https://github.com/your-repo/codepilot-x.git
cd codepilot-x

# 安装依赖
npm install

# 构建项目
npm run build

# 链接到全局（可选）
npm link
```

### 验证安装

```bash
codepilot --help
codepilot --version
```

---

## ⚙️ 配置

### 环境变量配置

创建 `.env` 文件或设置环境变量：

```bash
# Anthropic Claude API
export ANTHROPIC_API_KEY="your-anthropic-api-key"

# OpenAI API
export OPENAI_API_KEY="your-openai-api-key"

# MiniMax API
export MINIMAX_API_KEY="your-minimax-api-key"
export LLM_BASE_URL="https://api.minimaxi.com/v1"

# 可选：详细日志
export CODEPILOT_VERBOSE="true"
```

### 配置文件

创建配置文件 `~/.config/codepilot-x/config.toml`：

```toml
[llm]
provider = "anthropic"  # or "openai", "minimax"
model = "claude-3-5-sonnet-20241022"
max_tokens = 4096
temperature = 0.7

[llm.providers.anthropic]
api_key = "your-api-key"
model = "claude-3-5-sonnet-20241022"

[llm.providers.openai]
api_key = "your-api-key"
base_url = "https://api.openai.com/v1"
model = "gpt-4-turbo-preview"

[llm.providers.minimax]
api_key = "your-api-key"
base_url = "https://api.minimaxi.com/v1"
model = "MiniMax-M2.5"

[agents]
max_concurrent = 3
default_timeout = 300

[planning]
auto_decompose = true
max_depth = 5
checkpoint_interval = 5

[security]
approval_required = ["file_delete", "git_push"]
sandbox_enabled = true
allowed_commands = ["npm", "git", "node", "python"]
```

### 使用 CLI 配置

```bash
# 设置配置项
codepilot config set ANTHROPIC_API_KEY your-key
codepilot config set provider anthropic

# 查看所有配置
codepilot config list

# 重置配置
codepilot config reset
```

---

## 🚀 快速开始

### 1. 交互式对话

```bash
codepilot chat
```

在对话中，你可以：

- `help` - 显示帮助信息
- `status` - 查看当前状态
- `exit` - 退出对话

示例对话：

```
You: 帮我写一个计算斐波那契数列的函数
Assistant: 当然！这是一个 TypeScript 实现的斐波那契函数：

function fibonacci(n: number): number {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}
```

### 2. 创建任务计划

```bash
codepilot plan "实现一个待办事项应用"
```

这会生成一个任务树：

```
└─ [1] 设计应用架构
    [ARCH] • 30 min
└─ [2] 实现数据模型
    [CODE] • 20 min
└─ [3] 创建 API 端点
    [CODE] • 30 min
└─ [4] 编写单元测试
    [TEST] • 20 min
└─ [5] 部署到服务器
    [DEVO] • 15 min
```

任务计划会保存到 `task-tree.json` 文件。

### 3. 执行任务

```bash
# 执行整个计划
codepilot exec --plan task-tree.json

# 执行特定任务
codepilot exec --plan task-tree.json --task 2

# 指定输出目录
codepilot exec --plan task-tree.json -o ./output

# 自动批准所有操作
codepilot exec --plan task-tree.json --auto-approve
```

### 4. 查看状态

```bash
codepilot status
```

---

## 🎯 核心功能

### Chat 命令

交互式对话模式，支持：

- 多轮对话
- 代码生成和解释
- 问题诊断和解决
- 技术咨询

```bash
codepilot chat [options]

选项:
  -m, --model <model>     指定 LLM 模型
  -r, --role <role>       默认 Agent 角色
  -c, --context <files>   加载上下文文件
  --no-save               不保存对话历史
```

### Plan 命令

智能任务规划功能：

```bash
codepilot plan "<需求>" [options]

选项:
  -o, --output <file>   输出文件 (默认: task-tree.json)
  -i, --interactive      交互式模式
  -d, --max-depth <n>   最大分解深度 (默认: 5)
  --visual              可视化任务树
  --dry-run            生成计划但不保存
```

### Exec 命令

任务执行引擎：

```bash
codepilot exec [options]

选项:
  -p, --plan <file>      任务计划文件 (默认: task-tree.json)
  -t, --task <id>        仅执行特定任务
  -a, --agent <role>     强制使用特定 Agent
  --parallel             并行执行独立任务
  --auto-approve        跳过批准提示
  -o, --output <dir>     输出目录 (默认: ./output)
```

### Agent 命令

Agent 管理功能：

```bash
codepilot agent list              # 列出所有可用的 Agent
codepilot agent status            # 查看 Agent 状态
codepilot agent info <role>       # 查看 Agent 详细信息
```

可用的 Agent：

- **Architect** - 架构设计、技术选型
- **Coder** - 代码实现、重构
- **Reviewer** - 代码审查、安全审计
- **Tester** - 测试生成、覆盖率分析
- **DevOps** - CI/CD、部署配置

### Tool 命令

工具管理功能：

```bash
codepilot tool list              # 列出所有可用的工具
codepilot tool info <name>       # 查看工具详细信息
codepilot tool search <query>    # 搜索工具
```

### Config 命令

配置管理：

```bash
codepilot config list            # 列出所有配置
codepilot config set <key> <value>  # 设置配置项
codepilot config get <key>       # 获取配置项
codepilot config reset           # 重置配置
```

---

## 🔥 高级用法

### 会话管理

```bash
# 查看所有会话
codepilot session list

# 恢复最后一个会话
codepilot session resume --last

# 恢复特定会话
codepilot session resume <session-id>

# 删除会话
codepilot session delete <session-id>

# 清理旧会话（7天以上）
codepilot session cleanup --days 7
```

### 并行任务执行

```bash
# 并行执行所有独立任务
codepilot exec --plan task-tree.json --parallel
```

### 任务依赖管理

任务树自动处理依赖关系：

```json
{
  "id": "2",
  "description": "创建 API 端点",
  "dependencies": ["1"],
  "status": "pending"
}
```

任务 2 会等待任务 1 完成后才开始执行。

### 自定义 Agent 配置

在配置文件中自定义 Agent：

```toml
[agents.roles.architect]
llm_provider = "anthropic"
max_tokens = 8192
temperature = 0.5
allowed_tools = ["file_read", "file_write", "code_analyze"]
```

### 工作流示例

#### 完整开发流程

```bash
# 1. 创建任务计划
codepilot plan "实现用户认证系统" -o auth-plan.json

# 2. 查看计划
codepilot exec --plan auth-plan.json --help

# 3. 执行计划
codepilot exec --plan auth-plan.json --parallel

# 4. 查看输出
ls output/

# 5. 检查状态
codepilot status
```

#### 代码审查流程

```bash
# 1. 生成代码审查计划
codepilot plan "审查 src/auth.ts 文件" -o review-plan.json

# 2. 使用 Reviewer Agent 执行
codepilot exec --plan review-plan.json --agent reviewer
```

#### 测试生成流程

```bash
# 1. 创建测试计划
codepilot plan "为 UserService 编写单元测试" -o test-plan.json

# 2. 使用 Tester Agent 执行
codepilot exec --plan test-plan.json --agent tester
```

---

## 🔍 故障排除

### 常见问题

#### 1. API Key 错误

**错误**: `Error: MINIMAX_API_KEY not set`

**解决**:
```bash
export MINIMAX_API_KEY="your-api-key"
export LLM_BASE_URL="https://api.minimaxi.com/v1"
```

或使用配置文件：
```toml
[llm]
provider = "minimax"

[llm.providers.minimax]
api_key = "your-api-key"
base_url = "https://api.minimaxi.com/v1"
```

#### 2. 网络错误

**错误**: `Network connection error`

**解决**:
- 检查网络连接
- 确认 API 服务状态
- 检查防火墙设置
- 尝试更换 API Provider

#### 3. 权限错误

**错误**: `Permission denied`

**解决**:
- 检查文件权限
- 使用 `--auto-approve` 跳过批准
- 检查配置文件中的权限设置

#### 4. 任务执行失败

**错误**: `Task execution failed`

**解决**:
- 检查任务依赖
- 查看错误日志
- 尝试单独执行失败的任务
- 检查 LLM API 配额

### 调试模式

启用详细日志：

```bash
export CODEPILOT_VERBOSE="true"
codepilot <command>
```

### 查看错误日志

错误日志保存在：
- Linux/Mac: `~/.config/codepilot-x/error.log`
- Windows: `%APPDATA%\codepilot-x\error.log`

---

## 💡 最佳实践

### 1. 任务分解

- 将大型需求分解为小的、可管理的任务
- 每个任务应该在 30 分钟内完成
- 明确定义任务之间的依赖关系

### 2. Agent 选择

- **Architect**: 用于架构设计和技术选型
- **Coder**: 用于代码实现和重构
- **Reviewer**: 用于代码审查和安全审计
- **Tester**: 用于测试生成和覆盖率分析
- **DevOps**: 用于 CI/CD 和部署配置

### 3. 版本控制

- 在执行任务前提交当前更改
- 使用任务输出的代码创建新分支
- 审查生成的代码后再合并

### 4. 错误处理

- 定期备份会话数据
- 使用检查点机制避免重复工作
- 保留错误日志以便问题诊断

### 5. 性能优化

- 使用 `--parallel` 选项加速任务执行
- 选择合适的 LLM 模型平衡速度和质量
- 定期清理旧会话释放空间

### 6. 安全建议

- 不要在代码中硬编码 API 密钥
- 使用 `.env` 文件管理敏感信息
- 限制工具权限，仅授权必要的操作
- 定期审查和更新安全策略

---

## 📚 更多资源

- [完整产品设计文档](./docs/full-design.md)
- [系统架构文档](./docs/system-architecture.md)
- [规划引擎文档](./docs/planning-engine.md)
- [多 Agent 系统文档](./docs/multi-agent-system.md)
- [工具层文档](./docs/tool-layer.md)
- [CLI 接口文档](./docs/cli-interface.md)

---

## 🤝 贡献

欢迎贡献！请查看 [CONTRIBUTING.md](./CONTRIBUTING.md) 了解详情。

## 📄 许可证

MIT License

---

**最后更新**: 2026-03-24
