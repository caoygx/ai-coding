// ============================================
// Error Handler - User-Friendly Error Messages
// ============================================

import chalk from 'chalk';
import { writeFile, readFile } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

// ============================================
// Error Types
// ============================================

export enum ErrorCode {
  // Configuration errors
  MISSING_API_KEY = 'MISSING_API_KEY',
  INVALID_CONFIG = 'INVALID_CONFIG',

  // File/IO errors
  FILE_NOT_FOUND = 'FILE_NOT_FOUND',
  INVALID_FILE_FORMAT = 'INVALID_FILE_FORMAT',
  PERMISSION_DENIED = 'PERMISSION_DENIED',

  // Network/API errors
  API_ERROR = 'API_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',

  // Task/Execution errors
  TASK_FAILED = 'TASK_FAILED',
  TASK_TIMEOUT = 'TASK_TIMEOUT',
  DEPENDENCY_ERROR = 'DEPENDENCY_ERROR',

  // Agent errors
  AGENT_ERROR = 'AGENT_ERROR',
  AGENT_NOT_AVAILABLE = 'AGENT_NOT_AVAILABLE',

  // Tool errors
  TOOL_ERROR = 'TOOL_ERROR',
  TOOL_NOT_FOUND = 'TOOL_NOT_FOUND',
  TOOL_PERMISSION_DENIED = 'TOOL_PERMISSION_DENIED',

  // Validation errors
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',

  // System errors
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}

// ============================================
// Error Messages
// ============================================

const ERROR_MESSAGES: Record<ErrorCode, { message: string; suggestion: string; recoverable: boolean }> = {
  [ErrorCode.MISSING_API_KEY]: {
    message: 'API key is not configured',
    suggestion: 'Set your API key using: codepilot config set ANTHROPIC_API_KEY your-key',
    recoverable: true
  },
  [ErrorCode.INVALID_CONFIG]: {
    message: 'Configuration file is invalid',
    suggestion: 'Check your config file syntax or run: codepilot config init',
    recoverable: true
  },
  [ErrorCode.FILE_NOT_FOUND]: {
    message: 'The specified file was not found',
    suggestion: 'Check the file path and try again',
    recoverable: true
  },
  [ErrorCode.INVALID_FILE_FORMAT]: {
    message: 'The file format is not supported',
    suggestion: 'Ensure the file is a valid JSON or YAML format',
    recoverable: true
  },
  [ErrorCode.PERMISSION_DENIED]: {
    message: 'Permission denied',
    suggestion: 'Check file permissions or run with appropriate privileges',
    recoverable: false
  },
  [ErrorCode.API_ERROR]: {
    message: 'API request failed',
    suggestion: 'Check your API key, network connection, and try again',
    recoverable: true
  },
  [ErrorCode.NETWORK_ERROR]: {
    message: 'Network connection error',
    suggestion: 'Check your internet connection and try again',
    recoverable: true
  },
  [ErrorCode.RATE_LIMIT_EXCEEDED]: {
    message: 'API rate limit exceeded',
    suggestion: 'Please wait a moment before trying again',
    recoverable: true
  },
  [ErrorCode.TASK_FAILED]: {
    message: 'Task execution failed',
    suggestion: 'Check the error details and try fixing the issue',
    recoverable: true
  },
  [ErrorCode.TASK_TIMEOUT]: {
    message: 'Task execution timed out',
    suggestion: 'The task took too long. Try breaking it into smaller tasks',
    recoverable: true
  },
  [ErrorCode.DEPENDENCY_ERROR]: {
    message: 'Task dependency error',
    suggestion: 'Check that all dependencies are completed before running this task',
    recoverable: true
  },
  [ErrorCode.AGENT_ERROR]: {
    message: 'Agent execution error',
    suggestion: 'Try using a different agent or check the task requirements',
    recoverable: true
  },
  [ErrorCode.AGENT_NOT_AVAILABLE]: {
    message: 'The requested agent is not available',
    suggestion: 'Use "codepilot agent list" to see available agents',
    recoverable: true
  },
  [ErrorCode.TOOL_ERROR]: {
    message: 'Tool execution error',
    suggestion: 'Check the tool parameters and try again',
    recoverable: true
  },
  [ErrorCode.TOOL_NOT_FOUND]: {
    message: 'The requested tool was not found',
    suggestion: 'Use "codepilot tool list" to see available tools',
    recoverable: true
  },
  [ErrorCode.TOOL_PERMISSION_DENIED]: {
    message: 'Tool permission denied',
    suggestion: 'This tool requires elevated permissions. Approve the action or use --auto-approve',
    recoverable: true
  },
  [ErrorCode.VALIDATION_ERROR]: {
    message: 'Validation error',
    suggestion: 'Check the input format and required fields',
    recoverable: true
  },
  [ErrorCode.INVALID_INPUT]: {
    message: 'Invalid input provided',
    suggestion: 'Check the command syntax and required arguments',
    recoverable: true
  },
  [ErrorCode.UNKNOWN_ERROR]: {
    message: 'An unknown error occurred',
    suggestion: 'Please try again or report this issue',
    recoverable: true
  }
};

// ============================================
// Custom Error Class
// ============================================

export class CodePilotError extends Error {
  code: ErrorCode;
  originalError?: Error;
  context?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message?: string,
    originalError?: Error,
    context?: Record<string, unknown>
  ) {
    const errorInfo = ERROR_MESSAGES[code];
    super(message || errorInfo.message);
    this.name = 'CodePilotError';
    this.code = code;
    this.originalError = originalError;
    this.context = context;
  }
}

// ============================================
// Error Handler
// ============================================

export class ErrorHandler {
  private logFile?: string;

  constructor(logFile?: string) {
    this.logFile = logFile;
  }

  // Handle error with user-friendly output
  async handleError(error: unknown): Promise<void> {
    let codePilotError: CodePilotError;

    // Convert to CodePilotError if needed
    if (error instanceof CodePilotError) {
      codePilotError = error;
    } else if (error instanceof Error) {
      codePilotError = this.convertToCodePilotError(error);
    } else {
      codePilotError = new CodePilotError(ErrorCode.UNKNOWN_ERROR, String(error));
    }

    // Display error to user
    this.displayError(codePilotError);

    // Log error if log file is configured
    if (this.logFile) {
      await this.logError(codePilotError);
    }
  }

  // Convert standard error to CodePilotError
  private convertToCodePilotError(error: Error): CodePilotError {
    // Detect error type from message
    const message = error.message.toLowerCase();

    if (message.includes('api key') || message.includes('authorization')) {
      return new CodePilotError(ErrorCode.MISSING_API_KEY, error.message, error);
    }
    if (message.includes('not found') || message.includes('enoent')) {
      return new CodePilotError(ErrorCode.FILE_NOT_FOUND, error.message, error);
    }
    if (message.includes('permission') || message.includes('eacces')) {
      return new CodePilotError(ErrorCode.PERMISSION_DENIED, error.message, error);
    }
    if (message.includes('network') || message.includes('fetch')) {
      return new CodePilotError(ErrorCode.NETWORK_ERROR, error.message, error);
    }
    if (message.includes('timeout')) {
      return new CodePilotError(ErrorCode.TASK_TIMEOUT, error.message, error);
    }
    if (message.includes('rate limit') || message.includes('429')) {
      return new CodePilotError(ErrorCode.RATE_LIMIT_EXCEEDED, error.message, error);
    }

    return new CodePilotError(ErrorCode.UNKNOWN_ERROR, error.message, error);
  }

  // Display error to user
  private displayError(error: CodePilotError): void {
    console.log();
    console.log(chalk.red.bold('✗ Error\n'));
    console.log(chalk.gray('─'.repeat(60)));

    const errorInfo = ERROR_MESSAGES[error.code];

    // Error message
    console.log(chalk.red(error.message));
    console.log();

    // Error code
    console.log(chalk.gray(`  Code: ${chalk.white(error.code)}`));

    // Recoverable status
    if (errorInfo.recoverable) {
      console.log(chalk.gray(`  Status: ${chalk.green('Recoverable')}`));
    } else {
      console.log(chalk.gray(`  Status: ${chalk.red('Non-recoverable')}`));
    }

    console.log();

    // Suggestion
    console.log(chalk.yellow('💡 Suggestion:'));
    console.log(chalk.white(`  ${errorInfo.suggestion}`));
    console.log();

    // Additional context
    if (error.context && Object.keys(error.context).length > 0) {
      console.log(chalk.gray('Context:'));
      Object.entries(error.context).forEach(([key, value]) => {
        console.log(chalk.gray(`  ${key}: ${value}`));
      });
      console.log();
    }

    // Stack trace in verbose mode
    if (process.env.CODEPILOT_VERBOSE === 'true' && error.originalError?.stack) {
      console.log(chalk.gray.bold('Stack trace:'));
      console.log(chalk.gray(error.originalError.stack));
      console.log();
    }

    console.log(chalk.gray('─'.repeat(60)));
    console.log();
  }

  // Log error to file
  private async logError(error: CodePilotError): Promise<void> {
    if (!this.logFile) return;

    const logEntry = {
      timestamp: new Date().toISOString(),
      code: error.code,
      message: error.message,
      context: error.context,
      stack: error.originalError?.stack
    };

    try {
      let logs: unknown[] = [];

      if (existsSync(this.logFile)) {
        const content = await readFile(this.logFile, 'utf-8');
        logs = JSON.parse(content);
      }

      logs.push(logEntry);

      // Keep only last 100 errors
      if (logs.length > 100) {
        logs = logs.slice(-100);
      }

      await writeFile(this.logFile, JSON.stringify(logs, null, 2), 'utf-8');
    } catch {
      // Ignore logging errors
    }
  }
}

// ============================================
// Try-Catch Wrapper
// ============================================

export async function tryCatch<T>(
  fn: () => Promise<T>,
  errorHandler?: ErrorHandler
): Promise<T | null> {
  try {
    return await fn();
  } catch (error) {
    if (errorHandler) {
      await errorHandler.handleError(error);
    } else {
      const handler = new ErrorHandler();
      await handler.handleError(error);
    }
    return null;
  }
}

// ============================================
// Async Error Boundary
// ============================================

export async function withErrorHandling<T>(
  fn: () => Promise<T>,
  options: {
    onError?: (error: unknown) => T | Promise<T>;
    defaultValue?: T;
    errorHandler?: ErrorHandler;
  }
): Promise<T> {
  const { onError, defaultValue, errorHandler } = options;

  try {
    return await fn();
  } catch (error) {
    if (onError) {
      const result = await onError(error);
      if (result !== undefined) {
        return result;
      }
    }

    if (errorHandler) {
      await errorHandler.handleError(error);
    }

    if (defaultValue !== undefined) {
      return defaultValue;
    }

    throw error;
  }
}

// ============================================
// Validation Helpers
// ============================================

export function validateApiKey(apiKey: string): { valid: boolean; error?: string } {
  if (!apiKey) {
    return { valid: false, error: 'API key is empty' };
  }
  if (apiKey.length < 10) {
    return { valid: false, error: 'API key is too short' };
  }
  return { valid: true };
}

export function validateFilePath(filePath: string): { valid: boolean; error?: string } {
  if (!filePath) {
    return { valid: false, error: 'File path is empty' };
  }
  return { valid: true };
}

export function validateTaskId(taskId: string): { valid: boolean; error?: string } {
  if (!taskId) {
    return { valid: false, error: 'Task ID is empty' };
  }
  if (!/^[0-9]+(\.[0-9]+)*$/.test(taskId)) {
    return { valid: false, error: 'Task ID must be in format "1", "1.1", "1.1.1", etc.' };
  }
  return { valid: true };
}
