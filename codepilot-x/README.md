# CodePilot-X

> 基于多 Agent 协作架构的智能 CLI 编程助手

## 特性

- **🤖 多 Agent 协作**：5 种专业 Agent（架构师、程序员、审查员、测试员、运维）并行工作
- **📋 智能规划引擎**：自动将复杂需求分解为可执行任务树
- **🔧 MCP 协议工具层**：标准化的工具接口，支持文件操作、代码搜索、终端执行等
- **💾 状态持久化**：支持断点续传、检查点回滚
- **🔒 安全可控**：多层权限管理、高风险操作审批

## 安装

```bash
npm install -g codepilot-x
```

或从源码构建：

```bash
git clone https://github.com/your-repo/codepilot-x.git
cd codepilot-x
npm install
npm run build
```

## 快速开始

### 交互式对话

```bash
codepilot chat
```

### 生成任务计划

```bash
codepilot plan "实现用户权限系统"
```

### 执行任务

```bash
codepilot exec --plan task-tree.json
```

### 查看状态

```bash
codepilot status
```

## 核心命令

| 命令 | 说明 |
|------|------|
| `codepilot chat` | 启动交互式对话 |
| `codepilot plan <需求>` | 生成任务计划 |
| `codepilot exec` | 执行任务计划 |
| `codepilot status` | 查看当前状态 |
| `codepilot agent list` | 列出可用 Agent |
| `codepilot tool list` | 列出可用工具 |

## 配置

```bash
# 设置 API Key
codepilot config set ANTHROPIC_API_KEY your-key

# 查看配置
codepilot config list
```

配置文件位置：`~/.config/codepilot-x/config.json`

## Agent 系统

CodePilot-X 使用 5 种专业 Agent：

| Agent | 职责 |
|-------|------|
| **Architect** | 架构设计、技术选型 |
| **Coder** | 代码实现、重构 |
| **Reviewer** | 代码审查、安全审计 |
| **Tester** | 测试生成、覆盖率分析 |
| **DevOps** | CI/CD、部署配置 |

## 技术架构

```
┌─────────────────────────────────────┐
│        CLI Interface Layer           │
├─────────────────────────────────────┤
│       Orchestration Layer            │
│  Plan Engine │ Agent Router │ TM    │
├─────────────────────────────────────┤
│          Agent Layer                 │
│  Architect │ Coder │ Reviewer │ ... │
├─────────────────────────────────────┤
│      Tool Layer (MCP Protocol)       │
├─────────────────────────────────────┤
│     Context & Memory Layer           │
├─────────────────────────────────────┤
│        LLM Gateway Layer             │
└─────────────────────────────────────┘
```

## 开发

```bash
# 构建
npm run build

# 开发模式（监听变化）
npm run dev

# 测试
npm test
```

## 许可证

MIT