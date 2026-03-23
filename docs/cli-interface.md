# CLI 命令设计文档

## 概述

CodePilot-X 提供直观的命令行界面，让开发者能够通过简洁的命令与系统交互，完成复杂编程任务。设计遵循 Unix 哲学：简洁、组合、可扩展。

## CLI 架构

### 1. 技术选型

- **框架**：[Oclif](https://oclif.io/) - Node.js CLI 框架
- **语言**：TypeScript
- **渲染**：[Ink](https://github.com/vadimdemedes/ink) - React for CLI
- **配色**：[Chalk](https://github.com/chalk/chalk) - 终端着色
- **交互**：[Inquirer](https://github.com/SBoudrias/Inquirer.js) - 交互式提示

### 2. 项目结构

```
codepilot-x/
├── src/
│   ├── commands/           # 命令实现
│   │   ├── chat.ts
│   │   ├── plan.ts
│   │   ├── exec.ts
│   │   ├── status.ts
│   │   ├── agent/
│   │   │   ├── list.ts
│   │   │   └── run.ts
│   │   ├── tool/
│   │   │   ├── list.ts
│   │   │   └── exec.ts
│   │   └── config/
│   │       ├── set.ts
│   │       ├── get.ts
│   │       └── list.ts
│   ├── lib/
│   │   ├── core/          # 核心逻辑
│   │   ├── utils/         # 工具函数
│   │   └── ui/            # UI 组件
│   └── index.ts
├── package.json
├── tsconfig.json
└── README.md
```

## 核心命令设计

### 1. `chat` - 交互式对话

**用途**：启动交互式对话模式，与 AI 进行多轮对话。

**用法**：
```bash
codepilot chat [options]

选项:
  -m, --model <model>      指定 LLM 模型
  -r, --role <role>        指定默认 Agent 角色
  -c, --context <files>    加载上下文文件
  -h, --history <file>     加载历史会话
  --no-save                不保存会话历史
```

**示例**：
```bash
# 启动对话
$ codepilot chat

# 指定模型和角色
$ codepilot chat --model claude-3-opus --role architect

# 加载上下文
$ codepilot chat --context src/api/**/*.ts

# 恢复上次会话
$ codepilot chat --history .codepilot/sessions/last-session.json
```

**交互流程**：
```
$ codepilot chat

🤖 CodePilot-X (claude-3-opus)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

项目上下文已加载:
  ✓ 技术栈: Node.js + TypeScript
  ✓ Git 分支: feature/auth
  ✓ 未提交更改: 3 个文件

提示: 输入 "help" 查看可用命令，"exit" 退出

┌─ You ───────────────────────────────┐
│ 帮我实现用户登录接口                │
└─────────────────────────────────────┘

┌─ Architect Agent ───────────────────┐
│ 分析需求中...                       │
│                                     │
│ 建议的实现方案:                     │
│ 1. 使用 JWT 进行身份认证            │
│ 2. 集成现有的 Session 管理          │
│ 3. 添加登录频率限制                 │
│                                     │
│ 是否继续？ [Y/n]                    │
└─────────────────────────────────────┘

┌─ Coder Agent ───────────────────────┐
│ 正在生成代码...                     │
│                                     │
│ ✓ 创建 src/api/auth/login.ts        │
│ ✓ 创建 src/middleware/auth.ts       │
│ ✓ 更新 src/types/user.ts            │
│                                     │
│ 运行测试中...                       │
│ ✓ 所有测试通过                      │
└─────────────────────────────────────┘

┌─ Summary ───────────────────────────┐
│ 已完成用户登录接口实现              │
│ - 新增文件: 2                       │
│ - 修改文件: 1                       │
│ - 测试覆盖率: 95%                   │
│                                     │
│ 下一步建议:                         │
│ - 运行 codepilot exec test-auth    │
│ - 运行 codepilot agent run reviewer│
└─────────────────────────────────────┘

┌─ You ───────────────────────────────┐
│ >
└─────────────────────────────────────┘
```

### 2. `plan` - 生成任务计划

**用途**：分析需求并生成结构化的任务计划。

**用法**：
```bash
codepilot plan <requirement> [options]

选项:
  -o, --output <file>      输出文件 (默认: task-tree.json)
  -i, --interactive        交互式模式
  -d, --max-depth <n>      最大分解深度 (默认: 5)
  --visual                 可视化任务树
  --dry-run                只生成计划不执行
```

**示例**：
```bash
# 生成计划
$ codepilot plan "重构用户认证模块，支持 OAuth2.0"

# 交互式生成
$ codepilot plan "添加支付功能" -i

# 可视化输出
$ codepilot plan "迁移到 TypeScript" --visual

# 输出到文件
$ codepilot plan "优化性能" -o my-plan.json
```

**输出示例**：
```
$ codepilot plan "实现用户权限系统" --visual

📋 任务计划生成中...

┌─────────────────────────────────────────────────────┐
│ 任务树 (6 个任务, 预计 4.5 小时)                    │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌─ [1] 设计权限模型 (Architect)                   │
│  │   ├─ 定义角色和权限                             │
│  │   └─ 设计数据库表结构                           │
│  │   预计: 45分钟                                  │
│  │                                                 │
│  ├─ [2] 实现权限核心 (Coder) ──┐                   │
│  │   ├─ 创建权限服务             │                 │
│  │   └─ 实现权限检查中间件       │ 并行            │
│  │   预计: 90分钟                │                 │
│  │                               │                 │
│  ├─ [3] 添加前端控制 (Coder) ───┘                   │
│  │   ├─ 权限组件                                   │
│  │   └─ 路由守卫                                   │
│  │   预计: 60分钟                                  │
│  │                                                 │
│  ├─ [4] 编写测试 (Tester)                          │
│  │   ├─ 单元测试                                   │
│  │   └─ 集成测试                                   │
│  │   预计: 60分钟                                  │
│  │                                                 │
│  ├─ [5] 代码审查 (Reviewer)                        │
│  │   └─ 安全审计                                   │
│  │   预计: 30分钟                                  │
│  │                                                 │
│  └─ [6] 部署配置 (DevOps)                          │
│      └─ 更新权限测试环境                           │
│      预计: 15分钟                                  │
│                                                     │
└─────────────────────────────────────────────────────┘

任务分解完成！查看详细计划: task-tree.json

下一步:
  • codepilot exec --plan task-tree.json
  • codepilot plan --edit task-tree.json
```

### 3. `exec` - 执行任务

**用途**：执行任务计划或单个任务。

**用法**：
```bash
codepilot exec [options]

选项:
  -p, --plan <file>        执行任务计划文件
  -t, --task <id>          执行指定任务
  -a, --agent <role>       指定 Agent
  --parallel               并行执行
  --auto-approve           自动批准所有操作
  --watch                  实时监控进度
```

**示例**：
```bash
# 执行计划
$ codepilot exec --plan task-tree.json

# 执行单个任务
$ codepilot exec --task task-123

# 并行执行
$ codepilot exec --plan task-tree.json --parallel

# 实时监控
$ codepilot exec --plan task-tree.json --watch
```

**执行过程可视化**：
```
$ codepilot exec --plan task-tree.json --watch

🚀 开始执行任务计划
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

总进度: [████████░░░░░░░░░░░░] 40% (2/5 任务)
预计剩余: 2小时 15分钟

┌─ 正在执行 ────────────────────────────────┐
│ Task #3: 实现权限核心                     │
│ Agent: Coder                              │
│ 进度: [████████████░░░░░░] 60%           │
│                                           │
│ ⚙️  正在: 生成权限检查中间件              │
│ ✓ 已完成: 创建权限服务                    │
│ ✓ 已完成: 定义权限接口                    │
└───────────────────────────────────────────┘

┌─ 已完成 ──────────────────────────────────┐
│ ✓ Task #1: 设计权限模型 (45分钟)          │
│ ✓ Task #2: 创建数据库表 (30分钟)          │
└───────────────────────────────────────────┘

┌─ 等待中 ──────────────────────────────────┐
│ ○ Task #4: 编写测试 (等待 #3)             │
│ ○ Task #5: 代码审查 (等待 #4)             │
└───────────────────────────────────────────┘

Agent 日志:
  10:23:15 [Coder] 开始实现权限核心
  10:24:30 [Coder] 创建文件: src/services/permission.ts
  10:26:45 [Coder] 编写权限检查逻辑
  10:28:12 [Coder] 生成中间件代码
```

### 4. `status` - 查看状态

**用途**：查看当前会话、任务、Agent 状态。

**用法**：
```bash
codepilot status [options]

选项:
  -t, --tasks              显示任务状态
  -a, --agents             显示 Agent 状态
  -s, --session            显示会话状态
  --json                   JSON 格式输出
```

**示例**：
```bash
# 查看整体状态
$ codepilot status

# 查看任务状态
$ codepilot status --tasks

# JSON 输出
$ codepilot status --json
```

**输出示例**：
```
$ codepilot status

📊 CodePilot-X 状态
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

┌─ 会话信息 ───────────────────────────┐
│ ID: session-a1b2c3d4                │
│ 运行时间: 1小时 23分钟               │
│ 当前任务: Task #3 (60% 完成)         │
│ 活跃 Agent: Coder                   │
└─────────────────────────────────────┘

┌─ 任务概览 ───────────────────────────┐
│ 总计: 5 个任务                      │
│                                     │
│ ✓ 已完成: 2 (40%)                  │
│ ⚙️  执行中: 1 (20%)                  │
│ ○ 待处理: 2 (40%)                  │
│                                     │
│ 成功率: 100%                        │
│ 平均耗时: 37.5分钟                  │
└─────────────────────────────────────┘

┌─ Agent 状态 ─────────────────────────┐
│ Architect: 空闲                     │
│ Coder: 忙碌 (Task #3)               │
│ Reviewer: 空闲                      │
│ Tester: 空闲                        │
│ DevOps: 空闲                        │
└─────────────────────────────────────┘

┌─ 资源使用 ───────────────────────────┐
│ 内存: 245 MB                        │
│ CPU: 12%                            │
│ API 调用: 23 次                     │
│ Token 使用: 45,230                  │
└─────────────────────────────────────┘
```

### 5. `resume` - 恢复会话

**用途**：恢复中断的会话。

**用法**：
```bash
codepilot resume [options]

选项:
  -l, --last               恢复上次会话
  -i, --id <sessionId>     恢复指定会话
  -c, --checkpoint <id>    恢复到指定检查点
```

**示例**：
```bash
# 恢复上次会话
$ codepilot resume --last

# 恢复指定会话
$ codepilot resume --id session-a1b2c3d4

# 恢复到检查点
$ codepilot resume --checkpoint cp-1709876543210
```

### 6. `rollback` - 回滚操作

**用途**：回滚到指定检查点。

**用法**：
```bash
codepilot rollback <checkpoint-id> [options]

选项:
  -f, --force              强制回滚，不确认
  --list                   列出可用检查点
  --dry-run                模拟回滚，不实际执行
```

**示例**：
```bash
# 列出检查点
$ codepilot rollback --list

# 回滚到指定检查点
$ codepilot rollback cp-1709876543210

# 模拟回滚
$ codepilot rollback cp-1709876543210 --dry-run
```

**输出示例**：
```
$ codepilot rollback --list

📋 可用检查点
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  ID                    时间                任务          描述
  ────────────────────────────────────────────────────────
  cp-1709876543210     2024-03-12 10:30    Task #2       完成数据库表创建
  cp-1709876234567     2024-03-12 10:15    Task #1       完成架构设计
  cp-1709876012345     2024-03-12 10:00    Task #0       会话开始

$ codepilot rollback cp-1709876234567

⚠️  回滚操作
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

将回滚到检查点: cp-1709876234567 (2024-03-12 10:15)

影响:
  • 撤销 1 个任务
  • 恢复 3 个文件
  • 丢失 15 分钟的工作

确认回滚? [y/N] y

正在回滚...
  ✓ 恢复任务状态
  ✓ 恢复文件快照
  ✓ 重置 Agent 状态

✓ 回滚完成！

当前状态:
  • 当前任务: Task #1 (已完成)
  • 下一步: Task #2
```

## Agent 操作命令

### 1. `agent list` - 列出 Agent

**用法**：
```bash
codepilot agent list [options]

选项:
  -v, --verbose            详细信息
```

**示例**：
```
$ codepilot agent list

🤖 可用 Agent
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Agent        状态      任务数  成功率
  ─────────────────────────────────────
  Architect    空闲      12      95%
  Coder        忙碌      45      92%
  Reviewer     空闲      30      100%
  Tester       空闲      28      89%
  DevOps       空闲      15      93%
```

### 2. `agent run` - 运行 Agent

**用法**：
```bash
codepilot agent run <agent> [options]

选项:
  -t, --task <desc>        任务描述
  -c, --context <files>    上下文文件
  --interactive            交互模式
```

**示例**：
```bash
# 运行 Coder Agent
$ codepilot agent run coder --task "实现用户登录接口"

# 运行 Reviewer Agent
$ codepilot agent run reviewer --context src/auth/*.ts
```

## 工具操作命令

### 1. `tool list` - 列出工具

**用法**：
```bash
codepilot tool list [options]

选项:
  -c, --category <cat>     按类别过滤
```

**示例**：
```
$ codepilot tool list

🛠️  可用工具
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

文件操作:
  • file_read     读取文件
  • file_write    写入文件
  • file_delete   删除文件
  • file_search   搜索文件

代码搜索:
  • grep_search   内容搜索
  • ast_parse     AST 解析

终端执行:
  • terminal_exec 执行命令

Git 操作:
  • git_status    查看状态
  • git_commit    提交代码

代码分析:
  • lint_check    代码检查

外部集成:
  • web_search    网络搜索
  • api_call      API 调用
```

### 2. `tool exec` - 执行工具

**用法**：
```bash
codepilot tool exec <tool-name> [options]

选项:
  -p, --params <json>      参数 (JSON 格式)
  -f, --params-file <file> 参数文件
```

**示例**：
```bash
# 读取文件
$ codepilot tool exec file_read -p '{"path":"src/index.ts"}'

# 搜索内容
$ codepilot tool exec grep_search -p '{"pattern":"TODO","path":"src"}'
```

## 配置管理命令

### 1. `config set` - 设置配置

**用法**：
```bash
codepilot config set <key> <value>

选项:
  -g, --global             全局配置
  --unset                  删除配置
```

**示例**：
```bash
# 设置模型
$ codepilot config set model claude-3-opus

# 设置并发数
$ codepilot config set max-agents 5

# 全局配置
$ codepilot config set --global api-key $ANTHROPIC_API_KEY
```

### 2. `config get` - 获取配置

**用法**：
```bash
codepilot config get <key>
```

**示例**：
```bash
$ codepilot config get model

model: claude-3-opus
```

### 3. `config list` - 列出配置

**用法**：
```bash
codepilot config list [options]

选项:
  -g, --global             显示全局配置
```

**示例**：
```
$ codepilot config list

⚙️  当前配置
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[llm]
  model: claude-3-opus-20240229
  provider: anthropic
  max_tokens: 4096

[agents]
  max_concurrent: 3
  default_timeout: 300

[planning]
  auto_decompose: true
  max_depth: 5
  checkpoint_interval: 300

[security]
  approval_required: file_delete,terminal_exec,git_push
  sandbox_enabled: true

配置文件: .codepilot/config.toml
```

## 交互式 UI 组件

### 1. 进度条

```typescript
import { ProgressBar } from './ui/progress';

// 使用示例
const progress = new ProgressBar({
  format: '下载进度 [{bar}] {percentage}% | {value}/{total}',
  barCompleteChar: '█',
  barIncompleteChar: '░'
});

progress.start(100, 0);
progress.update(50);  // 更新进度
progress.stop();      // 停止
```

**效果**：
```
下载进度 [████████░░░░░░░░░░░░] 40% | 40/100
```

### 2. 任务树可视化

```typescript
import { TaskTreeVisualizer } from './ui/task-tree';

const visualizer = new TaskTreeVisualizer();
console.log(visualizer.render(taskTree));
```

**效果**：
```
┌─ Root Task ─────────────────┐
│ Task: 实现用户认证          │
│ Status: 执行中              │
│                             │
│ ├─ Task #1 ✓ 完成          │
│ ├─ Task #2 ⚙️  执行中        │
│ │  └─ Subtask 2.1 ✓        │
│ │  └─ Subtask 2.2 ○ 待处理  │
│ └─ Task #3 ○ 待处理         │
└─────────────────────────────┘
```

### 3. 交互式选择器

```typescript
import { InteractiveSelector } from './ui/selector';

const selector = new InteractiveSelector({
  message: '选择要执行的任务:',
  choices: tasks.map(t => ({
    name: t.description,
    value: t.id,
    disabled: t.status === 'completed'
  }))
});

const selected = await selector.run();
```

**效果**：
```
? 选择要执行的任务: (Use arrow keys)
❯ ○ Task #1: 设计架构
  ○ Task #2: 实现代码
  ✓ Task #3: 编写测试 (已完成)
  ○ Task #4: 代码审查
```

### 4. 实时日志流

```typescript
import { LogStream } from './ui/log-stream';

const logStream = new LogStream({
  maxLines: 50,
  timestamps: true
});

logStream.info('[Coder] 开始生成代码...');
logStream.success('[Coder] 文件创建成功');
logStream.error('[Coder] 测试失败');
```

**效果**：
```
10:23:15 ℹ️  [Coder] 开始生成代码...
10:23:18 ℹ️  [Coder] 分析现有代码...
10:23:20 ✓ [Coder] 文件创建成功: src/auth.ts
10:23:25 ✗ [Coder] 测试失败: 期望 200，得到 401
```

## 键盘快捷键

在交互模式下支持的快捷键：

| 快捷键 | 功能 |
|--------|------|
| `Ctrl+C` | 取消当前操作/退出 |
| `Ctrl+D` | 退出交互模式 |
| `Ctrl+L` | 清屏 |
| `Ctrl+P` | 暂停/恢复任务 |
| `Ctrl+R` | 重试失败任务 |
| `Tab` | 自动补全 |
| `↑` / `↓` | 浏览历史命令 |
| `?` | 显示帮助 |

## 输出格式

### 1. 文本模式（默认）

人类可读的彩色文本输出。

### 2. JSON 模式

机器可读的结构化输出。

```bash
$ codepilot status --json
```

```json
{
  "session": {
    "id": "session-a1b2c3d4",
    "uptime": 5000,
    "currentTask": "task-123"
  },
  "tasks": {
    "total": 5,
    "completed": 2,
    "running": 1,
    "pending": 2
  },
  "agents": {
    "architect": "idle",
    "coder": "busy"
  }
}
```

### 3. Markdown 模式

适合文档输出的格式。

```bash
$ codepilot plan "优化性能" --output plan.md
```

## 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `CODEPILOT_MODEL` | 默认 LLM 模型 | `claude-3-opus` |
| `CODEPILOT_API_KEY` | API 密钥 | - |
| `CODEPILOT_CONFIG` | 配置文件路径 | `.codepilot/config.toml` |
| `CODEPILOT_NO_COLOR` | 禁用颜色 | `false` |
| `CODEPILOT_LOG_LEVEL` | 日志级别 | `info` |

## 完整命令列表

```
核心命令:
  chat        启动交互式对话
  plan        生成任务计划
  exec        执行任务
  status      查看状态
  resume      恢复会话
  rollback    回滚操作

Agent 命令:
  agent list  列出可用 Agent
  agent run   运行指定 Agent

工具命令:
  tool list   列出可用工具
  tool exec   执行工具

配置命令:
  config set  设置配置
  config get  获取配置
  config list 列出配置

其他:
  help        显示帮助
  version     显示版本
```

## 设计原则

1. **简洁优先**：常用命令尽量简短
2. **一致性**：命令格式、参数命名保持统一
3. **可组合**：支持管道、重定向等 Unix 特性
4. **可扩展**：插件机制支持自定义命令
5. **用户友好**：丰富的交互、清晰的反馈
6. **文档完整**：内置帮助、示例丰富

## 总结

CLI 设计的核心价值：

- **高效**：快速访问系统所有功能
- **直观**：清晰的命令结构和反馈
- **灵活**：支持交互式和脚本化使用
- **专业**：面向开发者的高级特性

为用户提供强大的命令行工具体验。
