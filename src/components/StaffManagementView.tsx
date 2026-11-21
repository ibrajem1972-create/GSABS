import React, { useEffect, useState } from 'react';
import { Check, Shield, Trash2, X } from 'lucide-react';
import {
  CLASSES_LIST,
  ClasseCode,
  TeacherProfile,
  TeacherRequest,
} from '../types';
import {
  approveTeacherRequest,
  rejectTeacherRequest,
  removeTeacher,
  subscribeAdminStaffData,
  updateTeacherClasses,
} from '../services/schoolService';

interface StaffManagementViewProps {
  adminUid: string;
  onNotify: (message: string) => void;
}

export function StaffManagementView({
  adminUid,
  onNotify,
}: StaffManagementViewProps) {
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [requests, setRequests] = useState<TeacherRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeAdminStaffData(
      (tList) => {
        setTeachers(tList);
        setLoading(false);
      },
      (rList) => {
        setRequests(rList);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  if (error) {
    throw new Error(error);
  }

  const pendingRequests = requests.filter((r) => r.status === 'en_attente');

  const handleApprove = async (req: TeacherRequest) => {
    setBusyUid(req.uid);
    try {
      await approveTeacherRequest(req, [...CLASSES_LIST], adminUid);
      onNotify(`Accès enseignant accordé à ${req.displayName}.`);
    } finally {
      setBusyUid(null);
    }
  };

  const handleReject = async (req: TeacherRequest) => {
    setBusyUid(req.uid);
    try {
      await rejectTeacherRequest(req.uid);
      onNotify(`Demande de ${req.displayName} refusée.`);
    } finally {
      setBusyUid(null);
    }
  };

  const toggleTeacherClass = async (
    teacher: TeacherProfile,
    cls: ClasseCode
  ) => {
    const has = teacher.assignedClasses.includes(cls);
    const next = has
      ? teacher.assignedClasses.filter((c) => c !== cls)
      : [...teacher.assignedClasses, cls];
    setBusyUid(teacher.uid);
    try {
      await updateTeacherClasses(teacher.uid, teacher, next);
      onNotify(`Classes mises à jour pour ${teacher.displayName}.`);
    } finally {
      setBusyUid(null);
    }
  };

  const handleRemoveTeacher = async (teacher: TeacherProfile) => {
    setBusyUid(teacher.uid);
    try {
      await removeTeacher(teacher.uid);
      onNotify(`${teacher.displayName} retiré de l'équipe enseignante.`);
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2.5 text-emerald-800 mb-1">
          <Shield className="w-5 h-5" />
          <h1 className="font-display text-xl font-semibold text-slate-900">
            Équipe enseignante & habilitations
          </h1>
        </div>
        <p className="text-sm text-slate-500">
          Validez les demandes d'accès des enseignants et gérez leurs classes
          assignées (1AF à 6AF).
        </p>
      </div>

      {/* Pending Requests */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Demandes d'accès en attente
          </h2>
          <span className="font-mono tabular-nums text-xs text-slate-500">
            {pendingRequests.length} en attente
          </span>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            <div className="h-10 bg-slate-100 rounded animate-pulse" />
          </div>
        ) : pendingRequests.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            Aucune demande d'accès enseignant en attente. Lorsqu'un enseignant
            se connecte avec son compte Google pour la première fois, il peut
            soumettre une demande depuis son écran d'accueil.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {pendingRequests.map((req) => (
              <div
                key={req.uid}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="font-medium text-slate-900">
                    {req.displayName}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {req.email}
                    {req.note ? ` · « ${req.note} »` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyUid === req.uid}
                    onClick={() => handleApprove(req)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approuver
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === req.uid}
                    onClick={() => handleReject(req)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Teachers */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Enseignants habilités
          </h2>
          <span className="font-mono tabular-nums text-xs text-slate-500">
            {teachers.length} actif{teachers.length > 1 ? 's' : ''}
          </span>
        </div>

        {teachers.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            Aucun enseignant supplémentaire enregistré pour le moment.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {teachers.map((t) => (
              <div
                key={t.uid}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div>
                  <div className="font-medium text-slate-900">
                    {t.displayName}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{t.email}</div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    {CLASSES_LIST.map((cls) => {
                      const active = t.assignedClasses.includes(cls);
                      return (
                        <button
                          key={cls}
                          type="button"
                          disabled={busyUid === t.uid}
                          onClick={() => toggleTeacherClass(t, cls)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-800 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {cls}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={busyUid === t.uid}
                    onClick={() => handleRemoveTeacher(t)}
                    className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    aria-label={`Retirer ${t.displayName}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
