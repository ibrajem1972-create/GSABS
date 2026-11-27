import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  LogOut,
  Pencil,
  Plus,
  Search,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  CLASSES_LIST,
  ClasseCode,
  Eleve,
  Suivi,
  TypeSuivi,
} from '../types';
import { formatFrenchDate, getTodayIsoDate } from '../utils/validation';

interface DailyAttendanceViewProps {
  eleves: Eleve[];
  suivis: Suivi[];
  loading: boolean;
  selectedDate: string;
  onDateChange: (date: string) => void;
  selectedClasse: ClasseCode | 'Toutes';
  onClasseChange: (classe: ClasseCode | 'Toutes') => void;
  onQuickMarkPresent: (eleve: Eleve, existing?: Suivi) => Promise<void>;
  onQuickMarkAbsent: (eleve: Eleve, existing?: Suivi) => Promise<void>;
  onOpenDetailModal: (
    eleve: Eleve,
    type: TypeSuivi,
    existing?: Suivi,
    allowSeparateDoc?: boolean
  ) => void;
  onOpenNewEleve: () => void;
  onSeedSample?: () => Promise<void>;
  seeding?: boolean;
}

export function DailyAttendanceView({
  eleves,
  suivis,
  loading,
  selectedDate,
  onDateChange,
  selectedClasse,
  onClasseChange,
  onQuickMarkPresent,
  onQuickMarkAbsent,
  onOpenDetailModal,
  onOpenNewEleve,
  onSeedSample,
  seeding,
}: DailyAttendanceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | TypeSuivi | 'non_saisi'
  >('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeEleves = useMemo(
    () => eleves.filter((e) => e.statut === 'actif'),
    [eleves]
  );

  // Map primary daily record + extra same-day incidents by eleveId
  const dailyMap = useMemo(() => {
    const map = new Map<string, Suivi[]>();
    suivis
      .filter((s) => s.date === selectedDate)
      .forEach((s) => {
        const list = map.get(s.eleveId) || [];
        list.push(s);
        map.set(s.eleveId, list);
      });
    return map;
  }, [suivis, selectedDate]);

  const classFilteredEleves = useMemo(() => {
    return activeEleves.filter((e) =>
      selectedClasse === 'Toutes' ? true : e.classe === selectedClasse
    );
  }, [activeEleves, selectedClasse]);

  const summary = useMemo(() => {
    let presents = 0;
    let absents = 0;
    let retards = 0;
    let departs = 0;
    let nonSaisis = 0;

    classFilteredEleves.forEach((e) => {
      const records = dailyMap.get(e.id) || [];
      if (records.length === 0) {
        nonSaisis += 1;
        return;
      }
      const primary = records[0];
      if (primary.type === 'present') presents += 1;
      if (records.some((r) => r.type === 'absent')) absents += 1;
      if (records.some((r) => r.type === 'retard')) retards += 1;
      if (records.some((r) => r.type === 'depart_anticipe')) departs += 1;
    });

    return {
      total: classFilteredEleves.length,
      presents,
      absents,
      retards,
      departs,
      nonSaisis,
    };
  }, [classFilteredEleves, dailyMap]);

  const displayedEleves = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classFilteredEleves.filter((e) => {
      const matchesSearch =
        !q ||
        e.nom.toLowerCase().includes(q) ||
        e.prenom.toLowerCase().includes(q) ||
        e.matricule.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      const records = dailyMap.get(e.id) || [];
      if (statusFilter === 'all') return true;
      if (statusFilter === 'non_saisi') return records.length === 0;
      return records.some((r) => r.type === statusFilter);
    });
  }, [classFilteredEleves, searchQuery, statusFilter, dailyMap]);

  const shiftDate = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    onDateChange(`${yy}-${mm}-${dd}`);
  };

  const handleQuickAction = async (
    eleve: Eleve,
    action: 'present' | 'absent',
    existing?: Suivi
  ) => {
    setBusyId(eleve.id);
    try {
      if (action === 'present') {
        await onQuickMarkPresent(eleve, existing);
      } else {
        await onQuickMarkAbsent(eleve, existing);
      }
    } finally {
      setBusyId(null);
    }
  };

  const renderStatusText = (records: Suivi[]) => {
    if (records.length === 0) {
      return <span className="text-slate-400">Non saisi</span>;
    }

    return (
      <div className="space-y-1">
        {records.map((r) => {
          if (r.type === 'present') {
            return (
              <div
                key={r.id}
                className="flex items-center gap-1.5 text-emerald-700 font-medium"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>Présent</span>
              </div>
            );
          }
          if (r.type === 'absent') {
            return (
              <div
                key={r.id}
                className="flex items-center gap-1.5 text-red-700 font-medium"
              >
                <XCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Absent
                  {r.justifie ? ' · Justifié' : ' · Non justifié'}
                </span>
              </div>
            );
          }
          if (r.type === 'retard') {
            return (
              <div
                key={r.id}
                className="flex items-center gap-1.5 text-amber-700 font-medium"
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Retard
                  {r.heureEvenement ? ` · ${r.heureEvenement}` : ''}
                  {r.dureeMinutes > 0 ? ` (${r.dureeMinutes} min)` : ''}
                </span>
              </div>
            );
          }
          return (
            <div
              key={r.id}
              className="flex items-center gap-1.5 text-sky-700 font-medium"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>
                Départ anticipé
                {r.heureEvenement ? ` · ${r.heureEvenement}` : ''}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Date & Class Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Suivi quotidien des présences
            </h1>
            <p className="text-sm text-slate-500 capitalize mt-0.5">
              {formatFrenchDate(selectedDate)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => shiftDate(-1)}
              className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer"
              aria-label="Jour précédent"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="relative flex items-center">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) =>
                  e.target.value && onDateChange(e.target.value)
                }
                aria-label="Date du suivi"
                className="pl-9 pr-3 py-1.5 text-sm font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
            </div>
            <button
              type="button"
              onClick={() => shiftDate(1)}
              className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer"
              aria-label="Jour suivant"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {selectedDate !== getTodayIsoDate() && (
              <button
                type="button"
                onClick={() => onDateChange(getTodayIsoDate())}
                className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Aujourd'hui
              </button>
            )}
          </div>
        </div>

        {/* Class Segmented Control + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="tablist"
            aria-label="Filtrer par classe"
          >
            {(['Toutes', ...CLASSES_LIST] as const).map((cls) => (
              <button
                key={cls}
                type="button"
                role="tab"
                aria-selected={selectedClasse === cls}
                onClick={() => onClasseChange(cls)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedClasse === cls
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher nom, prénom, matricule..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
            />
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`text-left bg-white border rounded-xl p-4 transition-colors cursor-pointer ${
            statusFilter === 'all'
              ? 'border-emerald-700 ring-1 ring-emerald-700/20'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500">Effectif affiché</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {summary.total}
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === 'present' ? 'all' : 'present')
          }
          className={`text-left bg-white border rounded-xl p-4 transition-colors cursor-pointer ${
            statusFilter === 'present'
              ? 'border-emerald-700 ring-1 ring-emerald-700/20'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500">Présents</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 mt-1">
            {summary.presents}
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === 'absent' ? 'all' : 'absent')
          }
          className={`text-left bg-white border rounded-xl p-4 transition-colors cursor-pointer ${
            statusFilter === 'absent'
              ? 'border-red-600 ring-1 ring-red-600/20'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500">Absences</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-red-700 mt-1">
            {summary.absents}
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === 'retard' ? 'all' : 'retard')
          }
          className={`text-left bg-white border rounded-xl p-4 transition-colors cursor-pointer ${
            statusFilter === 'retard'
              ? 'border-amber-600 ring-1 ring-amber-600/20'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500">Retards</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-amber-700 mt-1">
            {summary.retards}
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(
              statusFilter === 'depart_anticipe' ? 'all' : 'depart_anticipe'
            )
          }
          className={`text-left bg-white border rounded-xl p-4 transition-colors col-span-2 lg:col-span-1 cursor-pointer ${
            statusFilter === 'depart_anticipe'
              ? 'border-sky-600 ring-1 ring-sky-600/20'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="text-xs text-slate-500">Départs anticipés</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-sky-700 mt-1">
            {summary.departs}
          </div>
        </button>
      </div>

      {/* Attendance Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-11 bg-slate-100 rounded animate-pulse"
              />
            ))}
          </div>
        ) : activeEleves.length === 0 ? (
          <div className="p-10 text-center max-w-lg mx-auto">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Aucun élève enregistré dans la base
            </h2>
            <p className="text-sm text-slate-600 mt-2 mb-6">
              Commencez par enregistrer les élèves de l'école Tarbiya Esselima
              (classes 1AF à 6AF, 1AS à 4AS et 5D) pour effectuer l'appel et le
              suivi quotidien.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenNewEleve}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Enregistrer un élève
              </button>
              {onSeedSample && (
                <button
                  type="button"
                  onClick={onSeedSample}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {seeding
                    ? 'Initialisation...'
                    : 'Charger des élèves d’exemple (1AF–5D)'}
                </button>
              )}
            </div>
          </div>
        ) : displayedEleves.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">
              Aucun élève ne correspond aux filtres sélectionnés.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                onClasseChange('Toutes');
              }}
              className="mt-3 text-sm font-medium text-emerald-800 hover:underline cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Élève</th>
                  <th className="py-3 px-4">Classe</th>
                  <th className="py-3 px-4">Suivi du jour</th>
                  <th className="py-3 px-4">Motif / Observation</th>
                  <th className="py-3 px-4 text-right">Actions rapides</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {displayedEleves.map((eleve) => {
                  const records = dailyMap.get(eleve.id) || [];
                  const primary = records.find(
                    (r) => r.id === `${eleve.id}_${selectedDate}`
                  ) || records[0];
                  const isBusy = busyId === eleve.id;

                  return (
                    <tr
                      key={eleve.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-4 align-top">
                        <div className="font-medium text-slate-900">
                          {eleve.nom} {eleve.prenom}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {eleve.matricule}
                          {eleve.parentNom ? ` · ${eleve.parentNom}` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-top font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {eleve.classe}
                      </td>

                      <td className="py-3 px-4 align-top text-xs whitespace-nowrap">
                        {renderStatusText(records)}
                      </td>

                      <td className="py-3 px-4 align-top text-xs text-slate-600 max-w-xs">
                        {records.length === 0 ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <div className="space-y-1.5">
                            {records.map((r) => (
                              <div key={r.id} className="space-y-1">
                                <div>
                                  {r.motif ? (
                                    <span className="text-slate-800">{r.motif}</span>
                                  ) : r.justificationParent ? (
                                    <span className="text-slate-700">
                                      Parent : {r.justificationParent}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">
                                      {r.type === 'present'
                                        ? '—'
                                        : 'Sans observation'}
                                    </span>
                                  )}
                                </div>
                                {r.type !== 'present' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenDetailModal(eleve, r.type, r)
                                    }
                                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:text-emerald-950 hover:underline cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3 shrink-0" />
                                    <span>
                                      {r.motif || r.justifie
                                        ? 'Modifier obs. / justif.'
                                        : 'Choisir / saisir obs. & justif.'}
                                    </span>
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 align-top text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleQuickAction(eleve, 'present', primary)
                            }
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                              primary?.type === 'present'
                                ? 'bg-emerald-800 text-white border-emerald-800'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            Présent
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              if (primary?.type === 'absent') {
                                onOpenDetailModal(eleve, 'absent', primary);
                              } else {
                                handleQuickAction(eleve, 'absent', primary);
                              }
                            }}
                            title={
                              primary?.type === 'absent'
                                ? 'Saisir ou modifier observation et justificatif'
                                : 'Marquer absent'
                            }
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                              primary?.type === 'absent'
                                ? 'bg-red-700 text-white border-red-700'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-red-50 hover:text-red-800 hover:border-red-300'
                            }`}
                          >
                            Absent
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              onOpenDetailModal(eleve, 'retard', primary)
                            }
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                              primary?.type === 'retard'
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300'
                            }`}
                          >
                            Retard
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              onOpenDetailModal(
                                eleve,
                                'depart_anticipe',
                                primary
                              )
                            }
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                              primary?.type === 'depart_anticipe'
                                ? 'bg-sky-700 text-white border-sky-700'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50 hover:text-sky-800 hover:border-sky-300'
                            }`}
                          >
                            Départ
                          </button>

                          {primary && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenDetailModal(
                                  eleve,
                                  'depart_anticipe',
                                  undefined,
                                  true
                                )
                              }
                              title="Ajouter un événement complémentaire ce jour"
                              className="p-1.5 text-slate-500 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-md transition-colors cursor-pointer"
                              aria-label="Ajouter un événement complémentaire"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
