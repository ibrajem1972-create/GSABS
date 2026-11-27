import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  ClasseCode,
  CLASSES_LIST,
  Eleve,
  StatutEleve,
  StatutJustification,
  Suivi,
  TeacherProfile,
  TeacherRequest,
  TypeSuivi,
  UserRole,
} from '../types';
import {
  generateMatricule,
  sanitizeEmail,
  sanitizeText,
} from '../utils/validation';

export async function syncUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const email = sanitizeEmail(user.email || '');
  const displayName = sanitizeText(
    user.displayName || email.split('@')[0] || 'Utilisateur',
    BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
  );

  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      if (existing.displayName !== displayName) {
        await updateDoc(ref, {
          displayName,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function detectUserRole(user: User): Promise<{
  role: UserRole;
  teacherProfile: TeacherProfile | null;
}> {
  const email = sanitizeEmail(user.email || '');
  if (email === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified) {
    return { role: 'admin', teacherProfile: null };
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) {
      return { role: 'admin', teacherProfile: null };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admins/${user.uid}`);
  }

  try {
    const teacherSnap = await getDoc(doc(db, 'teachers', user.uid));
    if (teacherSnap.exists()) {
      return {
        role: 'teacher',
        teacherProfile: teacherSnap.data() as TeacherProfile,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `teachers/${user.uid}`);
  }

  return { role: 'parent', teacherProfile: null };
}

export function subscribeEleves(
  role: UserRole,
  userEmail: string,
  onData: (eleves: Eleve[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const normalizedEmail = sanitizeEmail(userEmail);
  const q =
    role === 'admin' || role === 'teacher'
      ? query(collection(db, 'eleves'), orderBy('nom'))
      : query(
          collection(db, 'eleves'),
          where('parentEmail', '==', normalizedEmail)
        );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Eleve[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Eleve, 'id'>),
      }));
      list.sort((a, b) => {
        const idxA = CLASSES_LIST.indexOf(a.classe);
        const idxB = CLASSES_LIST.indexOf(b.classe);
        if (idxA !== idxB) return idxA - idxB;
        const nomCmp = a.nom.localeCompare(b.nom, 'fr');
        if (nomCmp !== 0) return nomCmp;
        return a.prenom.localeCompare(b.prenom, 'fr');
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'eleves');
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeSuivis(
  role: UserRole,
  userEmail: string,
  onData: (suivis: Suivi[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const normalizedEmail = sanitizeEmail(userEmail);
  const q =
    role === 'admin' || role === 'teacher'
      ? query(collection(db, 'suivis'), orderBy('date', 'desc'), limit(500))
      : query(
          collection(db, 'suivis'),
          where('parentEmail', '==', normalizedEmail)
        );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Suivi[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Suivi, 'id'>),
      }));
      list.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.eleveNom.localeCompare(b.eleveNom, 'fr');
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'suivis');
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export interface EleveInput {
  nom: string;
  prenom: string;
  classe: ClasseCode;
  matricule?: string;
  parentNom: string;
  parentEmail: string;
  parentTelephone: string;
  statut?: StatutEleve;
}

export async function createEleve(
  input: EleveInput,
  createdByUid: string,
  nextIndexHint: number
): Promise<string> {
  const newRef = doc(collection(db, 'eleves'));
  const nom = sanitizeText(input.nom, BLUEPRINT_LIMITS.NOM_MAX).toUpperCase();
  const prenom = sanitizeText(input.prenom, BLUEPRINT_LIMITS.PRENOM_MAX);
  const matricule = sanitizeText(
    input.matricule || generateMatricule(input.classe, nextIndexHint),
    BLUEPRINT_LIMITS.MATRICULE_MAX
  );

  const payload = {
    nom,
    prenom,
    classe: input.classe,
    matricule,
    parentNom: sanitizeText(input.parentNom, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
    parentEmail: sanitizeEmail(input.parentEmail),
    parentTelephone: sanitizeText(
      input.parentTelephone,
      BLUEPRINT_LIMITS.TELEPHONE_MAX
    ),
    statut: input.statut || 'actif',
    createdBy: createdByUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(newRef, payload);
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `eleves/${newRef.id}`);
  }
}

export async function updateEleve(
  eleveId: string,
  input: EleveInput,
  staffUser: { uid: string; displayName: string }
): Promise<void> {
  const nom = sanitizeText(input.nom, BLUEPRINT_LIMITS.NOM_MAX).toUpperCase();
  const prenom = sanitizeText(input.prenom, BLUEPRINT_LIMITS.PRENOM_MAX);
  const parentEmail = sanitizeEmail(input.parentEmail);
  const matricule = sanitizeText(
    input.matricule || '',
    BLUEPRINT_LIMITS.MATRICULE_MAX
  );

  try {
    await updateDoc(doc(db, 'eleves', eleveId), {
      nom,
      prenom,
      classe: input.classe,
      matricule,
      parentNom: sanitizeText(input.parentNom, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      parentEmail,
      parentTelephone: sanitizeText(
        input.parentTelephone,
        BLUEPRINT_LIMITS.TELEPHONE_MAX
      ),
      statut: input.statut || 'actif',
      updatedAt: serverTimestamp(),
    });

    // Synchronize denormalized student fields on existing attendance logs
    const suivisSnap = await getDocs(
      query(collection(db, 'suivis'), where('eleveId', '==', eleveId))
    );
    if (!suivisSnap.empty) {
      const batch = writeBatch(db);
      suivisSnap.docs.forEach((sDoc) => {
        batch.update(sDoc.ref, {
          eleveNom: nom,
          elevePrenom: prenom,
          classe: input.classe,
          parentEmail,
          enregistreParUid: staffUser.uid,
          enregistreParNom: sanitizeText(
            staffUser.displayName,
            BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
          ),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `eleves/${eleveId}`);
  }
}

export async function deleteEleve(eleveId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'eleves', eleveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `eleves/${eleveId}`);
  }
}

export interface SuiviInput {
  eleve: Eleve;
  date: string;
  type: TypeSuivi;
  heureEvenement: string;
  dureeMinutes: number;
  motif: string;
  justifie: boolean;
  existingSuivi?: Suivi;
  allowSeparateDoc?: boolean;
}

export async function saveSuivi(
  input: SuiviInput,
  staffUser: { uid: string; displayName: string }
): Promise<void> {
  const { eleve, date, type } = input;
  const docId = input.allowSeparateDoc
    ? doc(collection(db, 'suivis')).id
    : `${eleve.id}_${date}`;
  const path = `suivis/${docId}`;

  const enregistreParNom = sanitizeText(
    staffUser.displayName || 'Enseignant',
    BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
  );
  const heureEvenement = sanitizeText(
    input.heureEvenement,
    BLUEPRINT_LIMITS.HEURE_MAX
  );
  const dureeMinutes = Math.max(
    0,
    Math.min(BLUEPRINT_LIMITS.DUREE_MAX, Math.round(input.dureeMinutes || 0))
  );
  const motif = sanitizeText(input.motif, BLUEPRINT_LIMITS.MOTIF_MAX);
  const statutJustification: StatutJustification = input.justifie
    ? 'valide'
    : input.existingSuivi?.statutJustification === 'en_attente'
      ? 'en_attente'
      : 'non_soumis';

  try {
    if (input.existingSuivi && !input.allowSeparateDoc) {
      await updateDoc(doc(db, 'suivis', input.existingSuivi.id), {
        eleveNom: eleve.nom,
        elevePrenom: eleve.prenom,
        classe: eleve.classe,
        parentEmail: sanitizeEmail(eleve.parentEmail),
        type,
        heureEvenement,
        dureeMinutes,
        motif,
        justifie: input.justifie,
        statutJustification,
        enregistreParUid: staffUser.uid,
        enregistreParNom,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'suivis', docId), {
        eleveId: eleve.id,
        eleveNom: eleve.nom,
        elevePrenom: eleve.prenom,
        classe: eleve.classe,
        parentEmail: sanitizeEmail(eleve.parentEmail),
        date,
        type,
        heureEvenement,
        dureeMinutes,
        motif,
        justifie: input.justifie,
        justificationParent: '',
        statutJustification,
        enregistreParUid: staffUser.uid,
        enregistreParNom,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSuivi(suiviId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'suivis', suiviId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `suivis/${suiviId}`);
  }
}

export async function submitParentJustification(
  suiviId: string,
  justificationText: string
): Promise<void> {
  const cleanNote = sanitizeText(justificationText, BLUEPRINT_LIMITS.MOTIF_MAX);
  try {
    await updateDoc(doc(db, 'suivis', suiviId), {
      justificationParent: cleanNote,
      statutJustification: 'en_attente',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `suivis/${suiviId}`);
  }
}

export async function reviewParentJustification(
  suiviId: string,
  decision: 'valide' | 'refuse',
  staffUser: { uid: string; displayName: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'suivis', suiviId), {
      justifie: decision === 'valide',
      statutJustification: decision,
      enregistreParUid: staffUser.uid,
      enregistreParNom: sanitizeText(
        staffUser.displayName,
        BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `suivis/${suiviId}`);
  }
}

// Teacher access requests & Admin management
export async function submitTeacherRequest(
  user: User,
  note: string
): Promise<void> {
  const email = sanitizeEmail(user.email || '');
  const displayName = sanitizeText(
    user.displayName || email.split('@')[0] || 'Enseignant',
    BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
  );
  try {
    await setDoc(doc(db, 'teacher_requests', user.uid), {
      uid: user.uid,
      displayName,
      email,
      note: sanitizeText(note, BLUEPRINT_LIMITS.NOTE_MAX),
      status: 'en_attente',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `teacher_requests/${user.uid}`
    );
  }
}

export function subscribeOwnTeacherRequest(
  uid: string,
  onData: (req: TeacherRequest | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'teacher_requests', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as TeacherRequest) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `teacher_requests/${uid}`);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeAdminStaffData(
  onTeachers: (teachers: TeacherProfile[]) => void,
  onRequests: (requests: TeacherRequest[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const unsub1 = onSnapshot(
    collection(db, 'teachers'),
    (snap) => {
      onTeachers(snap.docs.map((d) => d.data() as TeacherProfile));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'teachers');
      } catch (e) {
        onError(e as Error);
      }
    }
  );

  const unsub2 = onSnapshot(
    collection(db, 'teacher_requests'),
    (snap) => {
      onRequests(snap.docs.map((d) => d.data() as TeacherRequest));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'teacher_requests');
      } catch (e) {
        onError(e as Error);
      }
    }
  );

  return () => {
    unsub1();
    unsub2();
  };
}

export async function approveTeacherRequest(
  request: TeacherRequest,
  assignedClasses: ClasseCode[],
  adminUid: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'teachers', request.uid), {
      uid: request.uid,
      displayName: request.displayName,
      email: sanitizeEmail(request.email),
      assignedClasses: assignedClasses.slice(0, 11),
      addedBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'teacher_requests', request.uid), {
      status: 'approuve',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `teachers/${request.uid}`
    );
  }
}

export async function rejectTeacherRequest(requestUid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'teacher_requests', requestUid), {
      status: 'refuse',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `teacher_requests/${requestUid}`
    );
  }
}

export async function updateTeacherClasses(
  teacherUid: string,
  teacher: TeacherProfile,
  assignedClasses: ClasseCode[]
): Promise<void> {
  try {
    await updateDoc(doc(db, 'teachers', teacherUid), {
      displayName: teacher.displayName,
      email: sanitizeEmail(teacher.email),
      assignedClasses: assignedClasses.slice(0, 11),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teachers/${teacherUid}`);
  }
}

export async function removeTeacher(teacherUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teachers', teacherUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teachers/${teacherUid}`);
  }
}

export async function seedSampleStudents(
  staffUid: string,
  adminEmail: string
): Promise<number> {
  const sample: Array<{
    nom: string;
    prenom: string;
    classe: ClasseCode;
    parentNom: string;
    parentEmail: string;
    parentTelephone: string;
  }> = [
    { nom: 'BENALI', prenom: 'Yasmine', classe: '6AF', parentNom: 'Karim Benali', parentEmail: sanitizeEmail(adminEmail), parentTelephone: '06 12 34 56 78' },
    { nom: 'MANSOUR', prenom: 'Adam', classe: '6AF', parentNom: 'Salma Mansour', parentEmail: 'parent.mansour@exemple.com', parentTelephone: '06 23 45 67 89' },
    { nom: 'EL FASSI', prenom: 'Lina', classe: '5AF', parentNom: 'Rachid El Fassi', parentEmail: 'parent.elfassi@exemple.com', parentTelephone: '06 34 56 78 90' },
    { nom: 'AMRANI', prenom: 'Sami', classe: '5AF', parentNom: 'Nadia Amrani', parentEmail: 'parent.amrani@exemple.com', parentTelephone: '06 45 67 89 01' },
    { nom: 'TAZI', prenom: 'Inès', classe: '4AF', parentNom: 'Omar Tazi', parentEmail: 'parent.tazi@exemple.com', parentTelephone: '06 56 78 90 12' },
    { nom: 'BERRADA', prenom: 'Hamza', classe: '4AF', parentNom: 'Leila Berrada', parentEmail: 'parent.berrada@exemple.com', parentTelephone: '06 67 89 01 23' },
    { nom: 'CHERKAOUI', prenom: 'Nour', classe: '3AF', parentNom: 'Hassan Cherkaoui', parentEmail: sanitizeEmail(adminEmail), parentTelephone: '06 78 90 12 34' },
    { nom: 'KADIRI', prenom: 'Zayd', classe: '3AF', parentNom: 'Meryem Kadiri', parentEmail: 'parent.kadiri@exemple.com', parentTelephone: '06 89 01 23 45' },
    { nom: 'ALAMI', prenom: 'Aya', classe: '2AF', parentNom: 'Tariq Alami', parentEmail: 'parent.alami@exemple.com', parentTelephone: '06 90 12 34 56' },
    { nom: 'IDRISSI', prenom: 'Rayan', classe: '2AF', parentNom: 'Samira Idrissi', parentEmail: 'parent.idrissi@exemple.com', parentTelephone: '06 11 22 33 44' },
    { nom: 'LAHLOU', prenom: 'Malak', classe: '1AF', parentNom: 'Youssef Lahlou', parentEmail: 'parent.lahlou@exemple.com', parentTelephone: '06 22 33 44 55' },
    { nom: 'ZIANI', prenom: 'Ilyas', classe: '1AF', parentNom: 'Fatima Ziani', parentEmail: 'parent.ziani@exemple.com', parentTelephone: '06 33 44 55 66' },
    { nom: 'MOULAY', prenom: 'Salma', classe: '1AS', parentNom: 'Driss Moulay', parentEmail: 'parent.moulay@exemple.com', parentTelephone: '06 44 55 66 77' },
    { nom: 'BARAKAT', prenom: 'Yassine', classe: '2AS', parentNom: 'Khadija Barakat', parentEmail: 'parent.barakat@exemple.com', parentTelephone: '06 55 66 77 88' },
    { nom: 'NACIRI', prenom: 'Hajar', classe: '3AS', parentNom: 'Mohamed Naciri', parentEmail: 'parent.naciri@exemple.com', parentTelephone: '06 66 77 88 99' },
    { nom: 'FILALI', prenom: 'Mehdi', classe: '4AS', parentNom: 'Amina Filali', parentEmail: 'parent.filali@exemple.com', parentTelephone: '06 77 88 99 00' },
    { nom: 'OUAZZANI', prenom: 'Meriem', classe: '5D', parentNom: 'Kamal Ouazzani', parentEmail: 'parent.ouazzani@exemple.com', parentTelephone: '06 88 99 00 11' },
  ];

  try {
    const batch = writeBatch(db);
    sample.forEach((s, idx) => {
      const ref = doc(collection(db, 'eleves'));
      batch.set(ref, {
        nom: s.nom,
        prenom: s.prenom,
        classe: s.classe,
        matricule: generateMatricule(s.classe, idx + 1),
        parentNom: s.parentNom,
        parentEmail: s.parentEmail,
        parentTelephone: s.parentTelephone,
        statut: 'actif',
        createdBy: staffUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return sample.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'eleves');
  }
}
