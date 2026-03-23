// ============================================
// Context & Memory Management
// ============================================

import { readdir, stat, readFile } from 'fs/promises';
import { join, extname } from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import type {
  ProjectContext,
  Session,
  Message,
  ResourceMetrics,
  TechInfo,
  CodeConventions
} from '../types/index.js';
import { v4 as uuidv4 } from 'uuid';

const execAsync = promisify(exec);

// ============================================
// Project Context Manager
// ============================================

export class ProjectContextManager {
  private cache: Map<string, ProjectContext> = new Map();

  async collectContext(projectRoot: string): Promise<ProjectContext> {
    // Check cache
    const cached = this.cache.get(projectRoot);
    if (cached) {
      return cached;
    }

    const context: ProjectContext = {
      projectRoot,
      structure: await this.analyzeStructure(projectRoot),
      techStack: await this.detectTechStack(projectRoot),
      dependencies: await this.analyzeDependencies(projectRoot),
      gitHistory: await this.getGitHistory(projectRoot),
      conventions: await this.inferConventions(projectRoot)
    };

    this.cache.set(projectRoot, context);
    return context;
  }

  private async analyzeStructure(root: string): Promise<ProjectContext['structure']> {
    const directories: string[] = [];
    const files: string[] = [];

    const scan = async (dir: string, depth: number = 0): Promise<void> => {
      if (depth > 5) return; // Limit depth

      try {
        const entries = await readdir(dir, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = join(dir, entry.name);

          if (entry.isDirectory()) {
            if (!['node_modules', '.git', 'dist', 'build', '.next'].includes(entry.name)) {
              directories.push(fullPath);
              await scan(fullPath, depth + 1);
            }
          } else {
            files.push(fullPath);
          }
        }
      } catch {
        // Skip inaccessible directories
      }
    };

    await scan(root);

    return {
      root,
      directories,
      files: files.slice(0, 1000) // Limit files
    };
  }

  private async detectTechStack(root: string): Promise<TechInfo[]> {
    const techStack: TechInfo[] = [];

    // Check package.json for Node.js
    try {
      const pkgPath = join(root, 'package.json');
      const pkgContent = await readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(pkgContent);

      if (pkg.dependencies?.express || pkg.dependencies?.fastify || pkg.dependencies?.koa) {
        techStack.push({ name: 'Node.js', version: 'unknown', type: 'runtime' });
      }

      if (pkg.dependencies?.react) {
        techStack.push({ name: 'React', version: pkg.dependencies.react, type: 'framework' });
      }

      if (pkg.dependencies?.vue) {
        techStack.push({ name: 'Vue', version: pkg.dependencies.vue, type: 'framework' });
      }

      if (pkg.dependencies?.typescript) {
        techStack.push({ name: 'TypeScript', version: pkg.dependencies.typescript, type: 'language' });
      }
    } catch {
      // package.json not found
    }

    // Check for Python
    try {
      const pyPath = join(root, 'requirements.txt');
      await stat(pyPath);
      techStack.push({ name: 'Python', version: 'unknown', type: 'language' });
    } catch {
      // requirements.txt not found
    }

    // Check for Go
    try {
      const goPath = join(root, 'go.mod');
      await stat(goPath);
      techStack.push({ name: 'Go', version: 'unknown', type: 'language' });
    } catch {
      // go.mod not found
    }

    return techStack;
  }

  private async analyzeDependencies(root: string): Promise<ProjectContext['dependencies']> {
    const dependencies: ProjectContext['dependencies'] = [];

    try {
      const pkgPath = join(root, 'package.json');
      const pkgContent = await readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(pkgContent);

      Object.entries(pkg.dependencies || {}).forEach(([name, version]) => {
        dependencies.push({ name, version: version as string, type: 'production' });
      });

      Object.entries(pkg.devDependencies || {}).forEach(([name, version]) => {
        dependencies.push({ name, version: version as string, type: 'development' });
      });
    } catch {
      // package.json not found
    }

    return dependencies;
  }

  private async getGitHistory(root: string): Promise<ProjectContext['gitHistory'] | undefined> {
    try {
      const { stdout: branch } = await execAsync('git rev-parse --abbrev-ref HEAD', { cwd: root });
      const { stdout: commit } = await execAsync('git log -1 --format=%H', { cwd: root });
      const { stdout: status } = await execAsync('git status --porcelain', { cwd: root });

      return {
        branch: branch.trim(),
        lastCommit: commit.trim().substring(0, 7),
        uncommittedChanges: status.trim().split('\n').filter(Boolean).length
      };
    } catch {
      return undefined;
    }
  }

  private async inferConventions(root: string): Promise<CodeConventions | undefined> {
    const conventions: CodeConventions = {};

    try {
      // Check for .prettierrc
      const prettierPath = join(root, '.prettierrc');
      await stat(prettierPath);
      conventions.indentStyle = 'spaces';
      conventions.indentSize = 2;
    } catch {
      // Check for .editorconfig
      try {
        const editorConfigPath = join(root, '.editorconfig');
        const content = await readFile(editorConfigPath, 'utf-8');
        if (content.includes('indent_style = space')) {
          conventions.indentStyle = 'spaces';
          conventions.indentSize = 2;
        }
      } catch {
        // No editorconfig
      }
    }

    return conventions;
  }

  clearCache(): void {
    this.cache.clear();
  }
}

// ============================================
// Session Manager
// ============================================

export class SessionManager {
  private sessions: Map<string, Session> = new Map();
  private currentSessionId: string | null = null;

  createSession(): Session {
    const session: Session = {
      id: uuidv4(),
      startTime: Date.now(),
      conversationHistory: [],
      activeAgents: [],
      resourceUsage: {
        memoryUsed: 0,
        cpuUsage: 0,
        apiCalls: 0,
        tokensUsed: 0
      }
    };

    this.sessions.set(session.id, session);
    this.currentSessionId = session.id;

    return session;
  }

  getSession(id?: string): Session | undefined {
    return this.sessions.get(id || this.currentSessionId || '');
  }

  getCurrentSession(): Session | undefined {
    return this.currentSessionId ? this.sessions.get(this.currentSessionId) : undefined;
  }

  updateSession(id: string, updates: Partial<Session>): void {
    const session = this.sessions.get(id);
    if (session) {
      Object.assign(session, updates);
    }
  }

  addMessage(sessionId: string, message: Message): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.conversationHistory.push(message);
    }
  }

  endSession(id?: string): void {
    const sessionId = id || this.currentSessionId;
    if (sessionId) {
      const session = this.sessions.get(sessionId);
      if (session) {
        session.endTime = Date.now();
      }
      if (this.currentSessionId === sessionId) {
        this.currentSessionId = null;
      }
    }
  }

  listSessions(): Session[] {
    return Array.from(this.sessions.values());
  }

  updateResourceUsage(sessionId: string, metrics: Partial<ResourceMetrics>): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      Object.assign(session.resourceUsage, metrics);
    }
  }
}

// ============================================
// Long-term Memory
// ============================================

export class LongTermMemory {
  private storage: Map<string, { content: string; timestamp: number; tags: string[] }> = new Map();

  async remember(content: string, tags: string[] = []): Promise<void> {
    const id = uuidv4();
    this.storage.set(id, {
      content,
      timestamp: Date.now(),
      tags
    });
  }

  async recall(query: string, limit: number = 5): Promise<string[]> {
    const queryLower = query.toLowerCase();
    const results: { content: string; timestamp: number }[] = [];

    for (const [_, data] of this.storage) {
      if (
        data.content.toLowerCase().includes(queryLower) ||
        data.tags.some(tag => tag.toLowerCase().includes(queryLower))
      ) {
        results.push({ content: data.content, timestamp: data.timestamp });
      }
    }

    return results
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit)
      .map(r => r.content);
  }

  async getRecent(limit: number = 10): Promise<string[]> {
    return Array.from(this.storage.values())
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit)
      .map(v => v.content);
  }

  clear(): void {
    this.storage.clear();
  }
}

// Export singleton instances
export const projectContextManager = new ProjectContextManager();
export const sessionManager = new SessionManager();
export const longTermMemory = new LongTermMemory();