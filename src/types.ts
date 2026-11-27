import { Timestamp } from 'firebase/firestore';

export type ClasseCode =
  | '6AF'
  | '5AF'
  | '4AF'
  | '3AF'
  | '2AF'
  | '1AF'
  | '1AS'
  | '2AS'
  | '3AS'
  | '4AS'
  | '5D';

export const CLASSES_LIST: ClasseCode[] = [
  '6AF',
  '5AF',
  '4AF',
  '3AF',
  '2AF',
  '1AF',
  '1AS',
  '2AS',
  '3AS',
  '4AS',
  '5D',
];

export type StatutEleve = 'actif' | 'archive';

export type TypeSuivi = 'present' | 'absent' | 'retard' | 'depart_anticipe';

export type StatutJustification = 'non_soumis' | 'en_attente' | 'valide' | 'refuse';

export type RequestStatus = 'en_attente' | 'approuve' | 'refuse';

export type UserRole = 'admin' | 'teacher' | 'parent';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ibrajem1972@gmail.com';

export const OBSERVATIONS_ABSENCE_PRESETS: readonly string[] = [
  'Absence non signalée (à vérifier)',
  'Maladie signalée par les parents',
  'Rendez-vous médical',
  'Motif familial',
  'Appel téléphonique des parents',
  'Problème de transport / intempéries',
  'Convocation / démarche administrative',
  'Dispense exceptionnelle (direction)',
] as const;

export const OBSERVATIONS_RETARD_PRESETS: readonly string[] = [
  'Transport / embouteillage',
  'Réveil tardif',
  'Rendez-vous médical matinal',
  'Motif familial',
] as const;

export const OBSERVATIONS_DEPART_PRESETS: readonly string[] = [
  'Rendez-vous médical',
  'Récupéré par le parent / tuteur',
  'Malaise en classe',
  'Urgence familiale',
] as const;

export const JUSTIFICATIFS_PRESETS: readonly string[] = [
  'Certificat médical',
  'Ordonnance / attestation médicale',
  'Motif familial justifié par les parents',
  'Mot écrit / carnet de correspondance',
  'Convocation / pièce administrative',
  'Accord de la direction',
] as const;

export const BLUEPRINT_LIMITS = {
  UID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 150,
  NOM_MAX: 80,
  PRENOM_MAX: 80,
  MATRICULE_MAX: 32,
  TELEPHONE_MAX: 30,
  HEURE_MAX: 10,
  MOTIF_MAX: 500,
  NOTE_MAX: 300,
  DUREE_MAX: 600,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminMarker {
  uid: string;
  displayName: string;
  email: string;
  createdAt?: Timestamp;
}

export interface TeacherProfile {
  uid: string;
  displayName: string;
  email: string;
  assignedClasses: ClasseCode[];
  addedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TeacherRequest {
  uid: string;
  displayName: string;
  email: string;
  note: string;
  status: RequestStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Eleve {
  id: string;
  nom: string;
  prenom: string;
  classe: ClasseCode;
  matricule: string;
  parentNom: string;
  parentEmail: string;
  parentTelephone: string;
  statut: StatutEleve;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Suivi {
  id: string;
  eleveId: string;
  eleveNom: string;
  elevePrenom: string;
  classe: ClasseCode;
  parentEmail: string;
  date: string;
  type: TypeSuivi;
  heureEvenement: string;
  dureeMinutes: number;
  motif: string;
  justifie: boolean;
  justificationParent: string;
  statutJustification: StatutJustification;
  enregistreParUid: string;
  enregistreParNom: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
