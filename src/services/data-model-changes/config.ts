import type { CodegenRole } from '../codegen';

/** Repos a data-model change is implemented in, in PR order. */
export const CHANGE_ROLES: CodegenRole[] = ['storage', 'express', 'web'];

/** Model-config key (services/ai/model-config.ts) for the change agent's AI calls. */
export const MODEL_CHANGE_CONFIG_KEY = 'model_change_agent';

/** Source files the impact scan reads. */
export const SOURCE_PATH = /^(index\.ts|src\/.+\.(ts|tsx)|migrations\/[^/]+\.sql)$/;

/** Paths never read (generated, vendored or lockfiles). */
export const SKIP_PATH = /(^|\/)(codegen|node_modules|\.next|dist|build|coverage)\/|(^|\/)(package-lock\.json|tsconfig\.tsbuildinfo)$/;

export const MAX_REPO_FILES = 600;
export const MAX_REPO_BYTES = 4_000_000;

/** Characters of impacted files sent to the AI in one call (batches split above this). */
export const MAX_BATCH_CHARS = 300_000;

/** AI passes after the first when the leftover scan still finds old names. */
export const MAX_FIX_PASSES = 1;

export const FETCH_BATCH = 8;
