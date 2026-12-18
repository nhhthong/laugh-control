import { kvs } from '@forge/kvs';

export const SETTINGS_KEY = 'settings:global';

export const DEFAULT_DEPARTMENTS = [
  'support',
  'sales',
  'marketing',
  'docs',
  'legal',
];

export const DEFAULT_SETTINGS = {
  watchedProjects: [],
  gtmProjectKey: 'GTM',
  departments: DEFAULT_DEPARTMENTS,
  checklistByDepartment: {
    support: ['FAQ', 'KB article'],
    sales: ['Talk track', 'Objection handling'],
    marketing: ['Customer email', 'Internal brief'],
    docs: ['Release docs'],
    legal: ['Privacy & pricing review'],
  },
  lookaheadDays: 14,
  thresholds: {
    redDays: 3,
    yellowDays: 7,
  },
};

function cloneChecklist(checklist) {
  const result = {};
  for (const [dept, items] of Object.entries(checklist)) {
    result[dept] = [...items];
  }
  return result;
}

function cloneDefaultSettings() {
  return {
    watchedProjects: [...DEFAULT_SETTINGS.watchedProjects],
    gtmProjectKey: DEFAULT_SETTINGS.gtmProjectKey,
    departments: [...DEFAULT_SETTINGS.departments],
    checklistByDepartment: cloneChecklist(DEFAULT_SETTINGS.checklistByDepartment),
    lookaheadDays: DEFAULT_SETTINGS.lookaheadDays,
    thresholds: { ...DEFAULT_SETTINGS.thresholds },
  };
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function normalizeStringArray(value, fieldName, { allowEmpty = false } = {}) {
  if (!Array.isArray(value)) {
    throw new Error(`${fieldName} must be an array`);
  }
  if (!allowEmpty && value.length === 0) {
    throw new Error(`${fieldName} must be a non-empty array`);
  }
  return value.map((item, idx) => {
    if (!isNonEmptyString(item)) {
      throw new Error(`${fieldName}[${idx}] must be a non-empty string`);
    }
    return item.trim();
  });
}

function normalizeChecklist(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('checklistByDepartment must be an object');
  }
  const entries = Object.entries(value);
  if (entries.length === 0) {
    throw new Error('checklistByDepartment must not be empty');
  }
  const normalized = {};
  for (const [dept, items] of entries) {
    if (!isNonEmptyString(dept)) {
      throw new Error('checklistByDepartment keys must be non-empty strings');
    }
    normalized[dept.trim()] = normalizeStringArray(
      items,
      `checklistByDepartment.${dept.trim()}`
    );
  }
  return normalized;
}

function normalizeThresholds(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('thresholds must be an object');
  }
  const { redDays, yellowDays } = value;
  if (typeof redDays !== 'number' || !Number.isFinite(redDays) || redDays <= 0) {
    throw new Error('thresholds.redDays must be a positive number');
  }
  if (
    typeof yellowDays !== 'number' ||
    !Number.isFinite(yellowDays) ||
    yellowDays <= 0
  ) {
    throw new Error('thresholds.yellowDays must be a positive number');
  }
  if (redDays > yellowDays) {
    throw new Error(
      'thresholds.redDays must be less than or equal to thresholds.yellowDays'
    );
  }
  return { redDays, yellowDays };
}

function mergeWithDefaults(stored) {
  const defaults = cloneDefaultSettings();
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    return defaults;
  }

  return {
    watchedProjects: Array.isArray(stored.watchedProjects)
      ? [...stored.watchedProjects]
      : defaults.watchedProjects,
    gtmProjectKey: isNonEmptyString(stored.gtmProjectKey)
      ? stored.gtmProjectKey.trim()
      : defaults.gtmProjectKey,
    departments:
      Array.isArray(stored.departments) && stored.departments.length > 0
        ? [...stored.departments]
        : defaults.departments,
    checklistByDepartment:
      stored.checklistByDepartment &&
      typeof stored.checklistByDepartment === 'object' &&
      !Array.isArray(stored.checklistByDepartment) &&
      Object.keys(stored.checklistByDepartment).length > 0
        ? cloneChecklist(stored.checklistByDepartment)
        : defaults.checklistByDepartment,
    lookaheadDays:
      typeof stored.lookaheadDays === 'number' &&
      Number.isFinite(stored.lookaheadDays) &&
      stored.lookaheadDays > 0
        ? stored.lookaheadDays
        : defaults.lookaheadDays,
    thresholds:
      stored.thresholds &&
      typeof stored.thresholds === 'object' &&
      !Array.isArray(stored.thresholds)
        ? { ...defaults.thresholds, ...stored.thresholds }
        : defaults.thresholds,
  };
}

/**
 * Retrieve global Launch Control settings merged with defaults.
 *
 * @param {{ get: (key: string) => Promise<any> }} [kvsImpl]
 * @returns {Promise<typeof DEFAULT_SETTINGS>}
 */
export async function getSettings(kvsImpl = kvs) {
  const stored = await kvsImpl.get(SETTINGS_KEY);
  return mergeWithDefaults(stored);
}

/**
 * Validate and persist global Launch Control settings.
 *
 * @param {Partial<typeof DEFAULT_SETTINGS>} input
 * @param {{ get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> }} [kvsImpl]
 * @returns {Promise<typeof DEFAULT_SETTINGS>}
 */
export async function saveSettings(input, kvsImpl = kvs) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Settings input must be an object');
  }

  const base = await getSettings(kvsImpl);

  const watchedProjects =
    input.watchedProjects !== undefined
      ? normalizeStringArray(input.watchedProjects, 'watchedProjects', {
          allowEmpty: true,
        })
      : base.watchedProjects;

  const gtmProjectKey =
    input.gtmProjectKey !== undefined
      ? (() => {
          if (!isNonEmptyString(input.gtmProjectKey)) {
            throw new Error('gtmProjectKey must be a non-empty string');
          }
          return input.gtmProjectKey.trim();
        })()
      : base.gtmProjectKey;

  const departments =
    input.departments !== undefined
      ? normalizeStringArray(input.departments, 'departments')
      : base.departments;

  const checklistByDepartment =
    input.checklistByDepartment !== undefined
      ? normalizeChecklist(input.checklistByDepartment)
      : base.checklistByDepartment;

  const lookaheadDays =
    input.lookaheadDays !== undefined
      ? (() => {
          if (
            typeof input.lookaheadDays !== 'number' ||
            !Number.isFinite(input.lookaheadDays) ||
            input.lookaheadDays <= 0
          ) {
            throw new Error('lookaheadDays must be a positive number');
          }
          return input.lookaheadDays;
        })()
      : base.lookaheadDays;

  const thresholds =
    input.thresholds !== undefined
      ? normalizeThresholds(input.thresholds)
      : base.thresholds;

  const normalized = {
    watchedProjects,
    gtmProjectKey,
    departments,
    checklistByDepartment,
    lookaheadDays,
    thresholds,
  };

  await kvsImpl.set(SETTINGS_KEY, normalized);
  return normalized;
}
