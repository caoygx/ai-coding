# CodePilot-X 快速入门指南

> 5 分钟内开始使用 CodePilot-X

## 🚀 第一步：安装

```bash
# 克隆项目
git clone https://github.com/your-repo/codepilot-x.git
cd codepilot-x

# 安装依赖
npm install

# 构建项目
npm run build
```

## 🔑 第二步：配置 API Key

选择一个 LLM 提供商并设置 API Key：

### 选项 A：Anthropic Claude

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
```

### 选项 B：OpenAI

```bash
export OPENAI_API_KEY="sk-..."
```

### 选项 C：MiniMax

```bash
export MINIMAX_API_KEY="your-api-key"
export LLM_BASE_URL="https://api.minimaxi.com/v1"
```

## 💬 第三步：开始对话

```bash
codepilot chat
```

你会看到欢迎信息：

```
🤖 CodePilot-X Chat

==================================================
✓ Connected to MiniMax API
  Model: MiniMax-M2.5
  Role: coder
  Branch: main

💡 Type "help" for commands, "exit" to quit

You:
```

### 试试这些命令：

```
You: 帮我写一个简单的 Hello World 函数

You: 解释一下 TypeScript 中的类型

You: 创建一个 REST API 的基础结构

You: exit
```

## 📋 第四步：创建任务计划

```bash
codepilot plan "创建一个简单的计算器应用"
```

你会看到生成的任务树：

```
📋 Task Planning Engine
==================================================

📋 Task Tree

└─ [1] 设计计算器架构
    [ARCH] • 10 min
    └─ [1.1] 定义数据模型
        [ARCH] • 5 min
    └─ [1.2] 设计用户界面
        [ARCH] • 5 min
└─ [2] 实现计算逻辑
    [CODE] • 15 min
└─ [3] 编写单元测试
    [TEST] • 10 min
└─ [4] 部署应用
    [DEVO] • 5 min

📊 Summary

  Total tasks: 4
  Estimated time: 40 minutes
  Output: task-tree.json

✓ Plan saved to task-tree.json

🚀 Next Steps

  • Run: codepilot exec --plan task-tree.json
  • Execute specific task: codepilot exec --plan task-tree.json --task 2
```

## ⚡ 第五步：执行任务

```bash
codepilot exec --plan task-tree.json
```

你会看到任务执行过程：

```
🚀 Task Execution Engine
==================================================

✓ Plan loaded: 创建一个简单的计算器应用
  Tasks: 4
  Output: ./output

⠋ Executing Task #1...
✓ Task #1 completed → ./output/task-1.txt
⠋ Executing Task #2...
✓ Task #2 completed → ./output/task-2.txt
⠋ Executing Task #3...
✓ Task #3 completed → ./output/task-3.txt
⠋ Executing Task #4...
✓ Task #4 completed → ./output/task-4.txt

📊 Execution Summary

✓ 4 tasks completed
  Output directory: ./output

🚀 Next Steps

  • View output: ls ./output
  • Review changes: codepilot status
```

## 🎯 常用命令速查

```bash
# 交互式对话
codepilot chat

# 创建任务计划
codepilot plan "你的需求"

# 执行任务
codepilot exec --plan task-tree.json

# 查看状态
codepilot status

# 列出可用的 Agent
codepilot agent list

# 列出可用的工具
codepilot tool list

# 配置管理
codepilot config list
codepilot config set ANTHROPIC_API_KEY your-key

# 会话管理
codepilot session list
codepilot session resume --last
```

## 📝 实用示例

### 示例 1：生成代码

```bash
codepilot chat
You: 写一个 TypeScript 函数来反转字符串
```

### 示例 2：代码审查

```bash
codepilot plan "审查 src/utils.ts 文件"
codepilot exec --plan task-tree.json --agent reviewer
```

### 示例 3：编写测试

```bash
codepilot plan "为 AuthService 编写单元测试"
codepilot exec --plan task-tree.json --agent tester
```

### 示例 4：部署应用

```bash
codepilot plan "部署应用到生产环境"
codepilot exec --plan task-tree.json --agent devops
```

## 🔧 自定义配置

创建配置文件 `~/.config/codepilot-x/config.toml`：

```toml
[llm]
provider = "anthropic"
model = "claude-3-5-sonnet-20241022"
max_tokens = 4096
temperature = 0.7

[agents]
max_concurrent = 3
```

## 💡 提示和技巧

1. **使用详细的任务描述**
   - ✅ 好的: "创建一个带有用户登录、注册和个人资料管理的认证系统"
   - ❌ 不好: "做认证"

2. **合理分解任务**
   - 每个任务应该在 30 分钟内完成
   - 使用 `--max-depth` 控制分解深度

3. **利用 Agent 专长**
   - 架构设计 → Architect
   - 代码实现 → Coder
   - 代码审查 → Reviewer
   - 测试生成 → Tester
   - 部署配置 → DevOps

4. **并行执行**
   - 使用 `--parallel` 加速独立任务
   - 自动处理任务依赖

5. **会话管理**
   - 定期保存会话
   - 使用 `resume --last` 快速恢复
   - 清理旧会话释放空间

## 🆘 遇到问题？

### API Key 错误

```bash
# 重新设置环境变量
export ANTHROPIC_API_KEY="your-key"
```

### 网络错误

- 检查网络连接
- 确认 API 服务状态
- 尝试更换 API Provider

### 权限错误

```bash
# 使用自动批准
codepilot exec --plan task-tree.json --auto-approve
```

## 📚 下一步

- 📖 [完整安装指南](./INSTALLATION.md)
- 🏗️ [系统架构文档](./docs/system-architecture.md)
- 🤖 [多 Agent 系统](./docs/multi-agent-system.md)
- 🛠️ [工具层文档](./docs/tool-layer.md)

## 🎉 开始探索

现在你已经准备好使用 CodePilot-X 了！开始你的第一个项目吧：

```bash
codepilot chat
```

祝你编码愉快！🚀

---

**需要帮助？** 查看 [完整文档](./docs/) 或 [提交问题](https://github.com/your-repo/codepilot-x/issues)
