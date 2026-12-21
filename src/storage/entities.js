import { kvs } from '@forge/kvs';
import {
  normalizeStringArray as normalizeRequiredStringArray,
  requireNonEmptyString,
} from './validation.js';

export const LAUNCH_STATUSES = ['upcoming', 'released', 'archived'];
export const IMPACT_SOURCES = ['rule', 'manual'];
export const READINESS_STATUSES = ['todo', 'in-progress', 'done'];
export const ASSET_TYPES = [
  'faq',
  'kb',
  'talk-track',
  'email',
  'brief',
  'legal-note',
];
export const ASSET_STATUSES = ['draft', 'approved'];
export const REPLY_STATUSES = ['draft', 'approved'];

const LAUNCHES_INDEX_KEY = 'launches:index';

function normalizeOptionalString(value, fieldName, fallback = null) {
  if (value === undefined) {
    return fallback;
  }
  if (value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new Error(`${fieldName} must be a string or null`);
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeEnum(value, allowed, fieldName, fallback) {
  if (value === undefined) {
    return fallback;
  }
  if (!allowed.includes(value)) {
    throw new Error(`${fieldName} must be one of: ${allowed.join(', ')}`);
  }
  return value;
}

function normalizeBoolean(value, fieldName, fallback) {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value !== 'boolean') {
    throw new Error(`${fieldName} must be a boolean`);
  }
  return value;
}

function normalizeNonNegativeNumber(value, fieldName, fallback = 0) {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`${fieldName} must be a non-negative number`);
  }
  return value;
}

function normalizeDateString(value, fieldName) {
  const date = requireNonEmptyString(value, fieldName);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`${fieldName} must be in YYYY-MM-DD format`);
  }
  return date;
}

function normalizeStringArray(value, fieldName, fallback = []) {
  if (value === undefined) {
    return [...fallback];
  }
  return normalizeRequiredStringArray(value, fieldName, { allowEmpty: true });
}

async function readIndex(indexKey, kvsImpl) {
  const stored = await kvsImpl.get(indexKey);
  return Array.isArray(stored) ? stored : [];
}

function launchKey(launchId) {
  return `launch:${launchId}`;
}

/**
 * Create or update a Launch record idempotently and register it in the launches index.
 *
 * @param {object} input
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [kvsImpl]
 * @returns {Promise<object>}
 */
export async function upsertLaunch(input, kvsImpl = kvs) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Launch must be an object');
  }

  const launchId = requireNonEmptyString(input.launchId, 'launchId');
  const key = launchKey(launchId);
  const existing = (await kvsImpl.get(key)) ?? null;

  const record = {
    launchId,
    versionId: normalizeOptionalString(
      input.versionId,
      'versionId',
      existing?.versionId ?? null
    ),
    projectKey: normalizeOptionalString(
      input.projectKey,
      'projectKey',
      existing?.projectKey ?? null
    ),
    name: normalizeOptionalString(input.name, 'name', existing?.name ?? null),
    releaseDate: normalizeOptionalString(
      input.releaseDate,
      'releaseDate',
      existing?.releaseDate ?? null
    ),
    status: normalizeEnum(
      input.status,
      LAUNCH_STATUSES,
      'status',
      existing?.status ?? 'upcoming'
    ),
    lastScannedAt: normalizeOptionalString(
      input.lastScannedAt,
      'lastScannedAt',
      existing?.lastScannedAt ?? null
    ),
  };

  await kvsImpl.set(key, record);

  const index = await readIndex(LAUNCHES_INDEX_KEY, kvsImpl);
  if (!index.includes(launchId)) {
    await kvsImpl.set(LAUNCHES_INDEX_KEY, [...index, launchId]);
  }

  return record;
}

/**
 * Retrieve a single Launch by launchId, or null if not found.
 *
 * @param {string} launchId
 * @param {{ get: (key: string) => Promise<any> }} [kvsImpl]
 * @returns {Promise<object | null>}
 */
export async function getLaunch(launchId, kvsImpl = kvs) {
  const normalizedId = requireNonEmptyString(launchId, 'launchId');
  const stored = await kvsImpl.get(launchKey(normalizedId));
  return stored ?? null;
}

/**
 * List all persisted Launch records.
 *
 * @param {{ get: (key: string) => Promise<any> }} [kvsImpl]
 * @returns {Promise<object[]>}
 */
export async function listLaunches(kvsImpl = kvs) {
  const index = await readIndex(LAUNCHES_INDEX_KEY, kvsImpl);
  const records = await Promise.all(
    index.map((id) => kvsImpl.get(launchKey(id)))
  );
  return records.filter(Boolean);
}

const SCOPED_ENTITY_PREFIXES = [
  'impact',
  'readiness',
  'asset',
  'affected-request',
  'pulse-snapshot',
];

/**
 * Sanitize a string into a valid Forge KVS key (allowed: a-zA-Z0-9:._-).
 * Forge KVS rejects characters like `&`, `/`, `?`, etc.
 */
export function sanitizeKvsKey(key) {
  return String(key).replace(/[^a-zA-Z0-9:._-]/g, '_');
}

async function deleteKvsEntry(kvsImpl, key) {
  const safeKey = sanitizeKvsKey(key);
  if (typeof kvsImpl.delete === 'function') {
    await kvsImpl.delete(safeKey);
  } else {
    await kvsImpl.set(safeKey, null);
  }
}

/**
 * Delete a Launch and all of its scoped ImpactItem, ReadinessItem, and Asset records.
 *
 * @param {string} launchId
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void>, delete?: (key: string) => Promise<void> }} [kvsImpl]
 * @returns {Promise<boolean>} true if the launch existed
 */
export async function deleteLaunch(launchId, kvsImpl = kvs) {
  const normalizedId = requireNonEmptyString(launchId, 'launchId');
  const index = await readIndex(LAUNCHES_INDEX_KEY, kvsImpl);
  const hadLaunch =
    index.includes(normalizedId) || Boolean(await kvsImpl.get(launchKey(normalizedId)));

  const remaining = index.filter((id) => id !== normalizedId);
  if (remaining.length !== index.length) {
    await kvsImpl.set(LAUNCHES_INDEX_KEY, remaining);
  }

  await deleteKvsEntry(kvsImpl, launchKey(normalizedId));

  for (const prefix of SCOPED_ENTITY_PREFIXES) {
    const idxKey = sanitizeKvsKey(`${prefix}:index:${normalizedId}`);
    const itemIds = await readIndex(idxKey, kvsImpl);
    for (const itemId of itemIds) {
      await deleteKvsEntry(kvsImpl, `${prefix}:${normalizedId}:${itemId}`);
    }
    await deleteKvsEntry(kvsImpl, idxKey);
  }

  return hadLaunch;
}

/**
 * Build a scoped per-launch repository with idempotent upsert and listByLaunch.
 */
function createScopedLaunchRepository({
  entityName,
  keyPrefix,
  getItemId,
  normalizeRecord,
}) {
  function itemKey(launchId, itemId) {
    return sanitizeKvsKey(`${keyPrefix}:${launchId}:${itemId}`);
  }

  function indexKey(launchId) {
    return sanitizeKvsKey(`${keyPrefix}:index:${launchId}`);
  }

  async function upsert(input, kvsImpl = kvs) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new Error(`${entityName} must be an object`);
    }

    const launchId = requireNonEmptyString(input.launchId, 'launchId');
    const itemId = getItemId(input);
    const key = itemKey(launchId, itemId);
    const existing = (await kvsImpl.get(key)) ?? null;
    const record = normalizeRecord(input, existing, launchId);

    await kvsImpl.set(key, record);

    const idxKey = indexKey(launchId);
    const index = await readIndex(idxKey, kvsImpl);
    if (!index.includes(itemId)) {
      await kvsImpl.set(idxKey, [...index, itemId]);
    }

    return record;
  }

  async function listByLaunch(launchId, kvsImpl = kvs) {
    const normalizedLaunchId = requireNonEmptyString(launchId, 'launchId');
    const index = await readIndex(indexKey(normalizedLaunchId), kvsImpl);
    const records = await Promise.all(
      index.map((itemId) => kvsImpl.get(itemKey(normalizedLaunchId, itemId)))
    );
    return records.filter(Boolean);
  }

  return { upsert, listByLaunch };
}

const impactRepository = createScopedLaunchRepository({
  entityName: 'ImpactItem',
  keyPrefix: 'impact',
  getItemId(input) {
    return requireNonEmptyString(input.issueKey, 'issueKey');
  },
  normalizeRecord(input, existing, launchId) {
    return {
      launchId,
      issueKey: requireNonEmptyString(input.issueKey, 'issueKey'),
      customerFacing: normalizeBoolean(
        input.customerFacing,
        'customerFacing',
        existing?.customerFacing ?? false
      ),
      departments: normalizeStringArray(
        input.departments,
        'departments',
        existing?.departments ?? []
      ),
      source: normalizeEnum(
        input.source,
        IMPACT_SOURCES,
        'source',
        existing?.source ?? 'rule'
      ),
    };
  },
});

export const upsertImpactItem = impactRepository.upsert;
export const listImpactItems = impactRepository.listByLaunch;

const readinessRepository = createScopedLaunchRepository({
  entityName: 'ReadinessItem',
  keyPrefix: 'readiness',
  getItemId(input) {
    const department = requireNonEmptyString(input.department, 'department');
    const taskType = requireNonEmptyString(input.taskType, 'taskType');
    return `${department}:${taskType}`;
  },
  normalizeRecord(input, existing, launchId) {
    return {
      launchId,
      department: requireNonEmptyString(input.department, 'department'),
      taskType: requireNonEmptyString(input.taskType, 'taskType'),
      required: normalizeBoolean(
        input.required,
        'required',
        existing?.required ?? true
      ),
      gtmIssueKey: normalizeOptionalString(
        input.gtmIssueKey,
        'gtmIssueKey',
        existing?.gtmIssueKey ?? null
      ),
      status: normalizeEnum(
        input.status,
        READINESS_STATUSES,
        'status',
        existing?.status ?? 'todo'
      ),
    };
  },
});

export const upsertReadinessItem = readinessRepository.upsert;
export const listReadinessItems = readinessRepository.listByLaunch;

const assetRepository = createScopedLaunchRepository({
  entityName: 'Asset',
  keyPrefix: 'asset',
  getItemId(input) {
    return normalizeEnum(input.type, ASSET_TYPES, 'type');
  },
  normalizeRecord(input, existing, launchId) {
    let content = existing?.content ?? '';
    if (input.content !== undefined) {
      if (typeof input.content !== 'string') {
        throw new Error('content must be a string');
      }
      content = input.content;
    }

    return {
      launchId,
      type: normalizeEnum(input.type, ASSET_TYPES, 'type'),
      content,
      sourceIssueKeys: normalizeStringArray(
        input.sourceIssueKeys,
        'sourceIssueKeys',
        existing?.sourceIssueKeys ?? []
      ),
      status: normalizeEnum(
        input.status,
        ASSET_STATUSES,
        'status',
        existing?.status ?? 'draft'
      ),
    };
  },
});

export const upsertAsset = assetRepository.upsert;
export const listAssets = assetRepository.listByLaunch;

const affectedRequestRepository = createScopedLaunchRepository({
  entityName: 'AffectedRequest',
  keyPrefix: 'affected-request',
  getItemId(input) {
    return requireNonEmptyString(input.requestKey, 'requestKey');
  },
  normalizeRecord(input, existing, launchId) {
    let replyDraft = existing?.replyDraft ?? '';
    if (input.replyDraft !== undefined) {
      if (typeof input.replyDraft !== 'string') {
        throw new Error('replyDraft must be a string');
      }
      replyDraft = input.replyDraft;
    }

    return {
      launchId,
      requestKey: requireNonEmptyString(input.requestKey, 'requestKey'),
      organization: normalizeOptionalString(
        input.organization,
        'organization',
        existing?.organization ?? null
      ),
      reporter: normalizeOptionalString(
        input.reporter,
        'reporter',
        existing?.reporter ?? null
      ),
      sourceIssueKeys: normalizeStringArray(
        input.sourceIssueKeys,
        'sourceIssueKeys',
        existing?.sourceIssueKeys ?? []
      ),
      replyDraft,
      replyStatus: normalizeEnum(
        input.replyStatus,
        REPLY_STATUSES,
        'replyStatus',
        existing?.replyStatus ?? 'draft'
      ),
    };
  },
});

export const upsertAffectedRequest = affectedRequestRepository.upsert;
export const listAffectedRequests = affectedRequestRepository.listByLaunch;

const pulseSnapshotRepository = createScopedLaunchRepository({
  entityName: 'PulseSnapshot',
  keyPrefix: 'pulse-snapshot',
  getItemId(input) {
    return normalizeDateString(input.date, 'date');
  },
  normalizeRecord(input, existing, launchId) {
    return {
      launchId,
      date: normalizeDateString(input.date, 'date'),
      postReleaseCount: normalizeNonNegativeNumber(
        input.postReleaseCount,
        'postReleaseCount',
        existing?.postReleaseCount ?? 0
      ),
      baselineCount: normalizeNonNegativeNumber(
        input.baselineCount,
        'baselineCount',
        existing?.baselineCount ?? 0
      ),
      baselineDailyAvg: normalizeNonNegativeNumber(
        input.baselineDailyAvg,
        'baselineDailyAvg',
        existing?.baselineDailyAvg ?? 0
      ),
      postDailyAvg: normalizeNonNegativeNumber(
        input.postDailyAvg,
        'postDailyAvg',
        existing?.postDailyAvg ?? 0
      ),
      ratio: normalizeNonNegativeNumber(
        input.ratio,
        'ratio',
        existing?.ratio ?? 0
      ),
      alert: normalizeBoolean(input.alert, 'alert', existing?.alert ?? false),
    };
  },
});

export const upsertPulseSnapshot = pulseSnapshotRepository.upsert;
export const listPulseSnapshots = pulseSnapshotRepository.listByLaunch;
