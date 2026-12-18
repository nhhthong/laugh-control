export const ASSET_ROLE_TITLES = {
  faq: 'Support FAQ',
  kb: 'Support Knowledge Base',
  'talk-track': 'Sales Talk Track',
  email: 'Customer Email Announcement',
  brief: 'Internal Marketing Brief',
  'legal-note': 'Legal Review Note',
};

export function getAssetRoleTitle(type) {
  return ASSET_ROLE_TITLES[type] ?? type;
}
