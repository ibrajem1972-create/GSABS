import { Timestamp } from 'firebase/firestore';

export type ClasseCode = '6AF' | '5AF' | '4AF' | '3AF' | '2AF' | '1AF';

export const CLASSES_LIST: ClasseCode[] = ['6AF', '5AF', '4AF', '3AF', '2AF', '1AF'];

export type StatutEleve = 'actif' | 'archive';

export type TypeSuivi = 'present' | 'absent' | 'retard' | 'depart_anticipe';

export type StatutJustification = 'non_soumis' | 'en_attente' | 'valide' | 'refuse';

export type RequestStatus = 'en_attente' | 'approuve' | 'refuse';

export type UserRole = 'admin' | 'teacher' | 'parent';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ibrajem1972@gmail.com';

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
