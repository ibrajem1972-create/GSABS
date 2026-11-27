import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  LogOut,
  MessageSquarePlus,
  Send,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BLUEPRINT_LIMITS,
  Eleve,
  JUSTIFICATIFS_PRESETS,
  StatutJustification,
  Suivi,
  TeacherRequest,
  TypeSuivi,
  UserRole,
} from '../types';
import {
  submitParentJustification,
  submitTeacherRequest,
  subscribeOwnTeacherRequest,
} from '../services/schoolService';
import { getTodayIsoDate, sanitizeText } from '../utils/validation';

interface ParentPortalViewProps {
  user: User;
  role: UserRole;
  eleves: Eleve[];
  suivis: Suivi[];
  loading: boolean;
  onNotify: (msg: string) => void;
}

const TYPE_LABEL: Record<TypeSuivi, string> = {
  present: 'Présent',
  absent: 'Absence',
  retard: 'Retard',
  depart_anticipe: 'Départ anticipé',
};

const JUSTIF_LABEL: Record<StatutJustification, string> = {
  non_soumis: 'À justifier',
  en_attente: 'En attente de validation',
  valide: 'Justifié',
  refuse: 'Refusé par l’école',
};

export function ParentPortalView({
  user,
  role,
  eleves,
  suivis,
  loading,
  onNotify,
}: ParentPortalViewProps) {
  const today = getTodayIsoDate();
  const userEmail = (user.email || '').trim().toLowerCase();

  const myChildren = useMemo(() => {
    // If staff previews Parent View, show children matching their email OR all active if none
    const matched = eleves.filter(
      (e) => e.statut === 'actif' && e.parentEmail === userEmail
    );
    return matched;
  }, [eleves, userEmail]);

  const myChildIds = useMemo(
    () => new Set(myChildren.map((c) => c.id)),
    [myChildren]
  );

  const mySuivis = useMemo(
    () => suivis.filter((s) => myChildIds.has(s.eleveId)),
    [suivis, myChildIds]
  );

  const myIncidents = useMemo(
    () => mySuivis.filter((s) => s.type !== 'present'),
    [mySuivis]
  );

  // Modal state for parent submitting justification
  const [justifyingSuivi, setJustifyingSuivi] = useState<Suivi | null>(null);
  const [justifText, setJustifText] = useState('');
  const [savingJustif, setSavingJustif] = useState(false);

  // Teacher access request state (for non-staff users)
  const [teacherReq, setTeacherReq] = useState<TeacherRequest | null>(null);
  const [reqNote, setReqNote] = useState('');
  const [sendingReq, setSendingReq] = useState(false);
  const [showReqForm, setShowReqForm] = useState(false);

  useEffect(() => {
    if (role !== 'parent') return;
    const unsub = subscribeOwnTeacherRequest(
      user.uid,
      (req) => setTeacherReq(req),
      () => {
        // Ignore non-critical error
      }
    );
    return () => unsub();
  }, [role, user.uid]);

  const openJustifyModal = (s: Suivi) => {
    setJustifyingSuivi(s);
    setJustifText(s.justificationParent || '');
  };

  const handleSubmitJustif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!justifyingSuivi) return;
    const clean = sanitizeText(justifText, BLUEPRINT_LIMITS.MOTIF_MAX);
    if (!clean) return;
    setSavingJustif(true);
    try {
      await submitParentJustification(justifyingSuivi.id, clean);
      onNotify("Justification envoyée à l'équipe enseignante.");
      setJustifyingSuivi(null);
    } finally {
      setSavingJustif(false);
    }
  };

  const handleRequestTeacherAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingReq(true);
    try {
      await submitTeacherRequest(user, reqNote);
      onNotify("Demande d'accès enseignant envoyée à la direction.");
      setShowReqForm(false);
    } finally {
      setSendingReq(false);
    }
  };

  const getTodayStatusForChild = (eleveId: string) => {
    const todays = mySuivis.filter(
      (s) => s.eleveId === eleveId && s.date === today
    );
    if (todays.length === 0) {
      return (
        <span className="text-slate-500">
          Appel du jour non encore saisi
        </span>
      );
    }
    const r = todays[0];
    if (r.type === 'present') {
      return (
        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
          <Check className="w-4 h-4" />
          Présent en classe aujourd'hui
        </span>
      );
    }
    if (r.type === 'absent') {
      return (
        <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
          <XCircle className="w-4 h-4" />
          Absence signalée aujourd'hui
        </span>
      );
    }
    if (r.type === 'retard') {
      return (
        <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
          <Clock className="w-4 h-4" />
          Retard enregistré à {r.heureEvenement || '—'}
          {r.dureeMinutes > 0 ? ` (${r.dureeMinutes} min)` : ''}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-sky-700 font-medium">
        <LogOut className="w-4 h-4" />
        Départ anticipé à {r.heureEvenement || '—'}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h1 className="font-display text-xl font-semibold text-slate-900">
          Espace Parent — Suivi scolaire
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Connecté avec{' '}
          <span className="font-medium text-slate-900">{userEmail}</span> ·
          Consultez l'assiduité quotidienne de vos enfants et transmettez vos
          justificatifs.
        </p>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="h-12 bg-slate-100 rounded animate-pulse" />
          <div className="h-12 bg-slate-100 rounded animate-pulse" />
        </div>
      ) : myChildren.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-2xl">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Aucun élève associé à cette adresse Google
          </h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            L'administration ou l'enseignant de votre enfant doit renseigner
            votre adresse email (<span className="font-mono">{userEmail}</span>)
            dans la fiche de l'élève (classes 1AF à 6AF) pour qu'il apparaisse
            automatiquement ici.
          </p>

          {role === 'parent' && (
            <div className="mt-6 pt-6 border-t border-slate-200">
              {teacherReq ? (
                <div className="text-sm text-slate-700">
                  <span className="font-medium">
                    Demande d'accès enseignant :{' '}
                  </span>
                  {teacherReq.status === 'en_attente' && (
                    <span className="text-amber-700 font-medium">
                      En attente de validation par la direction
                    </span>
                  )}
                  {teacherReq.status === 'refuse' && (
                    <span className="text-red-700 font-medium">
                      Refusée par l'administration
                    </span>
                  )}
                  {teacherReq.status === 'approuve' && (
                    <span className="text-emerald-700 font-medium">
                      Approuvée — rechargez la page pour ouvrir l'espace
                      enseignant.
                    </span>
                  )}
                </div>
              ) : showReqForm ? (
                <form
                  onSubmit={handleRequestTeacherAccess}
                  className="space-y-3 max-w-md"
                >
                  <label
                    htmlFor="teacher-req-note"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Vous êtes enseignant à Tarbiya Esselima ? Indiquez vos
                    classes :
                  </label>
                  <input
                    id="teacher-req-note"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.NOTE_MAX}
                    value={reqNote}
                    onChange={(e) => setReqNote(e.target.value)}
                    placeholder="Ex. Enseignant de 4AF et 5AF"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={sendingReq}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      {sendingReq ? 'Envoi...' : 'Envoyer la demande'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowReqForm(false)}
                      className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowReqForm(true)}
                  className="inline-flex items-center gap-2 text-sm font-medium text-emerald-800 hover:underline cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  Vous êtes enseignant ? Demander l'accès à l'espace équipe
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Children Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myChildren.map((child) => {
              const childIncidents = myIncidents.filter(
                (s) => s.eleveId === child.id
              );
              const absCount = childIncidents.filter(
                (s) => s.type === 'absent'
              ).length;
              const retCount = childIncidents.filter(
                (s) => s.type === 'retard'
              ).length;
              const depCount = childIncidents.filter(
                (s) => s.type === 'depart_anticipe'
              ).length;

              return (
                <div
                  key={child.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-4">
                      <h2 className="font-display text-lg font-semibold text-slate-900">
                        {child.nom} {child.prenom}
                      </h2>
                      <span className="font-mono text-sm font-semibold text-emerald-900">
                        {child.classe}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-mono mt-0.5">
                      Matricule {child.matricule}
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-200 text-sm">
                      {getTodayStatusForChild(child.id)}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-200 text-xs">
                    <div>
                      <div className="text-slate-500">Absences</div>
                      <div className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-0.5">
                        {absCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Retards</div>
                      <div className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-0.5">
                        {retCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Départs ant.</div>
                      <div className="font-mono tabular-nums text-base font-semibold text-slate-900 mt-0.5">
                        {depCount}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Chronological Incidents & Justifications */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Historique des absences, retards et départs anticipés
              </h2>
            </div>

            {myIncidents.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Aucune absence, aucun retard ni départ anticipé enregistré pour
                le moment.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Élève</th>
                      <th className="py-3 px-4">Événement</th>
                      <th className="py-3 px-4">Observation & Motifs</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-4 text-right">Justification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {myIncidents.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                          {s.date}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {s.eleveNom} {s.elevePrenom} ·{' '}
                          <span className="font-mono text-xs text-slate-500">
                            {s.classe}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <span
                            className={`font-medium ${
                              s.type === 'absent'
                                ? 'text-red-700'
                                : s.type === 'retard'
                                  ? 'text-amber-700'
                                  : 'text-sky-700'
                            }`}
                          >
                            {TYPE_LABEL[s.type]}
                          </span>
                          {s.heureEvenement && (
                            <span className="font-mono text-slate-500 ml-1.5 tabular-nums">
                              · {s.heureEvenement}
                              {s.dureeMinutes > 0
                                ? ` (${s.dureeMinutes} min)`
                                : ''}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 max-w-sm">
                          {s.motif && <div>École : {s.motif}</div>}
                          {s.justificationParent && (
                            <div className="text-slate-900 mt-1">
                              Votre motif : « {s.justificationParent} »
                            </div>
                          )}
                          {!s.motif && !s.justificationParent && (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <span
                            className={`font-medium ${
                              s.statutJustification === 'valide'
                                ? 'text-emerald-700'
                                : s.statutJustification === 'en_attente'
                                  ? 'text-amber-700'
                                  : s.statutJustification === 'refuse'
                                    ? 'text-red-700'
                                    : 'text-slate-500'
                            }`}
                          >
                            {JUSTIF_LABEL[s.statutJustification]}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {s.statutJustification !== 'valide' ? (
                            <button
                              type="button"
                              onClick={() => openJustifyModal(s)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors cursor-pointer"
                            >
                              <MessageSquarePlus className="w-3.5 h-3.5" />
                              {s.justificationParent ? 'Modifier' : 'Justifier'}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">
                              Clôturé
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Parent Justification Modal */}
      {justifyingSuivi && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Justifier l'événement
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {justifyingSuivi.eleveNom} {justifyingSuivi.elevePrenom} ·{' '}
                  {justifyingSuivi.date}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJustifyingSuivi(null)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitJustif} className="p-6 space-y-4">
              <div>
                <span className="block text-sm font-medium text-slate-700 mb-2">
                  Justificatifs possibles
                </span>
                <div className="flex flex-wrap gap-2">
                  {JUSTIFICATIFS_PRESETS.map((preset) => {
                    const active = justifText === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setJustifText(preset)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer text-left ${
                          active
                            ? 'bg-emerald-800 text-white border-emerald-800'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{preset}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="parent-justif-input"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Motif communiqué à l'école (ou saisie libre)
                </label>
                <textarea
                  id="parent-justif-input"
                  required
                  rows={3}
                  maxLength={BLUEPRINT_LIMITS.MOTIF_MAX}
                  value={justifText}
                  onChange={(e) => setJustifText(e.target.value)}
                  placeholder="Sélectionnez un justificatif ci-dessus ou saisissez votre motif..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setJustifyingSuivi(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingJustif}
                  className="px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {savingJustif ? 'Envoi...' : 'Envoyer à l’école'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
