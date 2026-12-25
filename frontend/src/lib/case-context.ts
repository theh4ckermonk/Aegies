export interface ActiveCaseContext {
  id: string;
  case_number: string;
  title: string;
  investigator: string;
}

export const DEFAULT_ACTIVE_CASE: ActiveCaseContext = {
  id: 'case-001',
  case_number: 'CIIP-2026-0147',
  title: 'Operation Dark Circuit',
  investigator: 'Marcus Wright',
};

const STORAGE_KEY = 'ciip_active_case';
export const ACTIVE_CASE_EVENT = 'ciip_active_case_changed';

export function getActiveCase(): ActiveCaseContext {
  if (typeof window === 'undefined') return DEFAULT_ACTIVE_CASE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ACTIVE_CASE;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.id) return parsed;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_ACTIVE_CASE;
}

export function setActiveCase(ctx: ActiveCaseContext): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ctx));
  window.dispatchEvent(new CustomEvent(ACTIVE_CASE_EVENT, { detail: ctx }));
}
