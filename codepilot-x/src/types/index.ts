// ============================================
// Core Types for CodePilot-X
// ============================================

// Task Types
export enum TaskType {
  Sequential = 'sequential',
  Parallel = 'parallel',
  Conditional = 'conditional',
  Iterative = 'iterative'
}

export enum TaskStatus {
  Pending = 'pending',
  Running = 'running',
  Completed = 'completed',
  Failed = 'failed',
  Skipped = 'skipped',
  WaitingForApproval = 'waiting_for_approval',
  Retrying = 'retrying'
}

export interface TaskMetadata {
  source: 'user' | 'agent' | 'system';
  affectedFiles?: string[];
  language?: string;
  framework?: string;
  tags?: string[];
  notes?: string;
  context?: Record<string, unknown>;
}

export interface TaskResult {
  status: 'success' | 'partial' | 'failed';
  output: unknown;
  artifacts: Artifact[];
  metrics: ExecutionMetrics;
}

export interface Artifact {
  type: 'document' | 'code' | 'test' | 'config' | 'review';
  path: string;
  content: string;
}

export interface ExecutionMetrics {
  duration: number;
  tokensUsed?: number;
  apiCalls?: number;
}

export interface TaskError {
  code: string;
  message: string;
  stack?: string;
  recoverable: boolean;
  suggestedAction?: string;
}

export interface Checkpoint {
  id: string;
  taskId: string;
  timestamp: number;
  taskState: TaskNode;
  fileSnapshots: FileSnapshot[];
  agentStates: AgentState[];
  canRollback: boolean;
  rollbackStrategy: 'full' | 'partial';
}

export interface FileSnapshot {
  path: string;
  content: string;
  hash: string;
  timestamp: number;
}

export interface AgentState {
  role: AgentRole;
  status: AgentStatus;
  currentTask?: string;
  memory: Record<string, unknown>;
}

// Task Node - Core data structure for planning engine
export interface TaskNode {
  id: string;
  description: string;
  type: TaskType;
  status: TaskStatus;
  dependencies: string[];
  subtasks: TaskNode[];
  priority: number;
  estimatedTime: number;
  actualTime?: number;
  assignedAgent?: AgentRole;
  checkpoint?: Checkpoint;
  result?: TaskResult;
  error?: TaskError;
  metadata: TaskMetadata;
  createdAt: number;
  updatedAt: number;
}

// Agent Types
export enum AgentRole {
  Architect = 'architect',
  Coder = 'coder',
  Reviewer = 'reviewer',
  Tester = 'tester',
  DevOps = 'devops'
}

export enum AgentStatus {
  Idle = 'idle',
  Busy = 'busy',
  Error = 'error'
}

export interface AgentConfig {
  role: AgentRole;
  llmProvider: string;
  maxTokens: number;
  temperature: number;
  allowedTools: string[];
}

export interface AgentInstance {
  id: string;
  role: AgentRole;
  status: AgentStatus;
  currentTask?: string;
  taskCount: number;
  avgTaskDuration: number;
  successRate: number;
  createdAt: number;
}

// Message Types for Agent Communication
export enum MessageType {
  TaskAssignment = 'task_assignment',
  TaskResult = 'task_result',
  TaskQuery = 'task_query',
  HelpRequest = 'help_request',
  KnowledgeShare = 'knowledge_share',
  ConflictNotification = 'conflict_notification',
  StatusUpdate = 'status_update',
  ProgressReport = 'progress_report',
  VoteRequest = 'vote_request',
  VoteResponse = 'vote_response',
  NegotiationMessage = 'negotiation_message'
}

export interface AgentMessage {
  id: string;
  timestamp: number;
  from: AgentRole;
  to: AgentRole | 'broadcast';
  type: MessageType;
  payload: unknown;
  correlationId?: string;
}

// Tool Types (MCP Protocol)
export interface MCPTool {
  name: string;
  description: string;
  inputSchema: ToolInputSchema;
  handler: (params: unknown, context: ToolContext) => Promise<MCPResponse>;
}

export interface ToolInputSchema {
  type: 'object';
  properties: Record<string, JSONSchemaProperty>;
  required?: string[];
}

export interface JSONSchemaProperty {
  type: string;
  description: string;
  enum?: string[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
  pattern?: string;
  items?: { type: string };
}

export interface ToolContext {
  agent: AgentRole;
  taskId: string;
  sessionId: string;
  permissions: string[];
  limits: ResourceLimits;
  workingDirectory: string;
  environmentVariables: Record<string, string>;
}

export interface ResourceLimits {
  maxMemory?: number;
  maxCpu?: number;
  maxExecutionTime?: number;
}

export interface MCPResponse {
  content: MCPContent[];
  isError?: boolean;
  metadata?: Record<string, unknown>;
}

export type MCPContent =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string }
  | { type: 'resource'; resource: MCPResource };

export interface MCPResource {
  uri: string;
  mimeType?: string;
  text?: string;
  blob?: string;
}

// LLM Types
export enum LLMProvider {
  Anthropic = 'anthropic',
  OpenAI = 'openai',
  Google = 'google',
  MiniMax = 'minimax',
  Local = 'local'
}

export interface LLMConfig {
  provider: LLMProvider;
  model: string;
  apiKey: string;
  baseUrl?: string;
  maxTokens: number;
  temperature: number;
}

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

// Context Types
export interface ProjectContext {
  projectRoot: string;
  structure: ProjectStructure;
  techStack: TechInfo[];
  dependencies: DependencyInfo[];
  gitHistory?: GitHistory;
  codeSymbols?: CodeSymbol[];
  errors?: ProjectError[];
  conventions?: CodeConventions;
}

export interface ProjectStructure {
  root: string;
  directories: string[];
  files: string[];
}

export interface TechInfo {
  name: string;
  version: string;
  type: 'language' | 'framework' | 'library' | 'runtime';
}

export interface DependencyInfo {
  name: string;
  version: string;
  type: 'production' | 'development';
}

export interface GitHistory {
  branch: string;
  lastCommit: string;
  uncommittedChanges: number;
}

export interface CodeSymbol {
  name: string;
  type: 'function' | 'class' | 'interface' | 'variable' | 'type';
  file: string;
  line: number;
}

export interface ProjectError {
  file: string;
  line: number;
  message: string;
  severity: 'error' | 'warning' | 'info';
}

export interface CodeConventions {
  indentStyle?: 'spaces' | 'tabs';
  indentSize?: number;
  quoteStyle?: 'single' | 'double';
  semicolons?: boolean;
}

// Session Types
export interface Session {
  id: string;
  startTime: number;
  endTime?: number;
  currentTask?: string;
  conversationHistory: Message[];
  activeAgents: AgentRole[];
  resourceUsage: ResourceMetrics;
}

export interface ResourceMetrics {
  memoryUsed: number;
  cpuUsage: number;
  apiCalls: number;
  tokensUsed: number;
}

// Configuration Types
export interface AppConfig {
  llm: LLMConfig;
  agents: {
    maxConcurrent: number;
    defaultTimeout: number;
    roles: Record<AgentRole, AgentConfig>;
  };
  planning: {
    autoDecompose: boolean;
    maxDepth: number;
    checkpointInterval: number;
  };
  security: {
    approvalRequired: string[];
    sandboxEnabled: boolean;
    allowedCommands: string[];
  };
}

// Permission Types
export enum PermissionLevel {
  Low = 'low',
  Medium = 'medium',
  High = 'high'
}

export interface PermissionPolicy {
  allowed: string[];
  denied: string[];
  requireApproval: string[];
}

export interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
}

// Execution Types
export interface ExecutionContext {
  session: Session;
  project: ProjectContext;
  task: TaskNode;
  checkpoint?: Checkpoint;
}

export interface PlanAdjustment {
  type: 'none' | 'add' | 'replace' | 'reorder' | 'split' | 'merge';
  tasks?: TaskNode[];
  taskId?: string;
  newDependencies?: string[];
}

export interface ResultAnalysis {
  success: boolean;
  completeness: number;
  quality: number;
  unexpectedIssues: string[];
  newDiscoveries: string[];
}

// Knowledge Types
export interface Knowledge {
  id: string;
  type: 'pattern' | 'antipattern' | 'decision' | 'lesson' | 'dependency';
  content: string;
  context: string;
  tags: string[];
  source: AgentRole;
  timestamp: number;
}

// Conflict Types
export interface Conflict {
  type: 'file_conflict' | 'interface_conflict' | 'dependency_conflict';
  severity: 'low' | 'medium' | 'high';
  path?: string;
  sources: ConflictSource[];
  description: string;
}

export interface ConflictSource {
  agent: AgentRole;
  taskId: string;
  content?: string;
}

export interface Resolution {
  strategy: 'auto_merge' | 'negotiated' | 'user_decision';
  result?: unknown;
  confidence?: number;
  conflict?: Conflict;
  options?: ConflictSource[];
}

// Voting Types
export interface Vote {
  agent: AgentRole;
  approved: boolean;
  confidence: number;
  reasoning: string;
  conditions?: string[];
}

export interface ConsensusResult {
  status: 'consensus' | 'negotiated' | 'user_decision_required';
  decision?: unknown;
  votes: Vote[];
  negotiationLog?: string[];
}