import { BLUEPRINT_LIMITS, CLASSES_LIST, ClasseCode } from '../types';

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLength);
}

export function sanitizeEmail(value: string): string {
  return value.trim().toLowerCase().slice(0, BLUEPRINT_LIMITS.EMAIL_MAX);
}

export function isValidClasse(classe: string): classe is ClasseCode {
  return (CLASSES_LIST as string[]).includes(classe);
}

export function isValidDateStr(date: string): boolean {
  return BLUEPRINT_LIMITS.DATE_PATTERN.test(date);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatFrenchDate(isoDate: string): string {
  if (!isValidDateStr(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function computeLateMinutes(arrivalHHMM: string, startHHMM = '08:00'): number {
  const [ah, am] = arrivalHHMM.split(':').map(Number);
  const [sh, sm] = startHHMM.split(':').map(Number);
  if ([ah, am, sh, sm].some((n) => Number.isNaN(n))) return 0;
  const diff = ah * 60 + am - (sh * 60 + sm);
  return Math.max(0, Math.min(BLUEPRINT_LIMITS.DUREE_MAX, diff));
}

export function generateMatricule(classe: ClasseCode, indexHint: number): string {
  const year = new Date().getFullYear();
  const num = String(Math.max(1, indexHint)).padStart(3, '0');
  return `TE-${year}-${classe}-${num}`.slice(0, BLUEPRINT_LIMITS.MATRICULE_MAX);
}

const JUSTIF_PREFIX = 'Justificatif : ';
const JUSTIF_SEPARATOR = ' · Justificatif : ';

export function composeObservationAndJustificatif(
  observation: string,
  justifie: boolean,
  justificatif: string
): string {
  const cleanObs = sanitizeText(observation, BLUEPRINT_LIMITS.MOTIF_MAX);
  const cleanJustif = justifie
    ? sanitizeText(justificatif, BLUEPRINT_LIMITS.MOTIF_MAX)
    : '';

  if (cleanObs && cleanJustif) {
    return sanitizeText(
      `${cleanObs}${JUSTIF_SEPARATOR}${cleanJustif}`,
      BLUEPRINT_LIMITS.MOTIF_MAX
    );
  }
  if (cleanJustif) {
    return sanitizeText(
      `${JUSTIF_PREFIX}${cleanJustif}`,
      BLUEPRINT_LIMITS.MOTIF_MAX
    );
  }
  return cleanObs;
}

export function parseObservationAndJustificatif(motif: string): {
  observation: string;
  justificatif: string;
} {
  const raw = (motif || '').trim();
  if (!raw) {
    return { observation: '', justificatif: '' };
  }
  const sepIndex = raw.indexOf(JUSTIF_SEPARATOR);
  if (sepIndex !== -1) {
    return {
      observation: raw.slice(0, sepIndex).trim(),
      justificatif: raw.slice(sepIndex + JUSTIF_SEPARATOR.length).trim(),
    };
  }
  if (raw.startsWith(JUSTIF_PREFIX)) {
    return {
      observation: '',
      justificatif: raw.slice(JUSTIF_PREFIX.length).trim(),
    };
  }
  return { observation: raw, justificatif: '' };
}
