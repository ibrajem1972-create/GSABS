import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Pencil,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  CLASSES_LIST,
  ClasseCode,
  StatutJustification,
  Suivi,
  TypeSuivi,
} from '../types';

interface HistoryJustificationsViewProps {
  suivis: Suivi[];
  loading: boolean;
  onEditSuivi: (suivi: Suivi) => void;
  onReviewJustification: (
    suiviId: string,
    decision: 'valide' | 'refuse'
  ) => Promise<void>;
  onDeleteSuivi: (suiviId: string) => Promise<void>;
}

const TYPE_LABEL: Record<TypeSuivi, string> = {
  present: 'Présent',
  absent: 'Absence',
  retard: 'Retard',
  depart_anticipe: 'Départ anticipé',
};

const JUSTIF_LABEL: Record<StatutJustification, string> = {
  non_soumis: 'Non justifié',
  en_attente: 'En attente de validation',
  valide: 'Justifié (validé)',
  refuse: 'Justification refusée',
};

export function HistoryJustificationsView({
  suivis,
  loading,
  onEditSuivi,
  onReviewJustification,
  onDeleteSuivi,
}: HistoryJustificationsViewProps) {
  const [classeFilter, setClasseFilter] = useState<ClasseCode | 'Toutes'>(
    'Toutes'
  );
  const [typeFilter, setTypeFilter] = useState<
    'all' | 'absent' | 'retard' | 'depart_anticipe'
  >('all');
  const [justifFilter, setJustifFilter] = useState<
    'all' | StatutJustification
  >('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const incidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suivis.filter((s) => {
      if (s.type === 'present') return false;
      if (classeFilter !== 'Toutes' && s.classe !== classeFilter) return false;
      if (typeFilter !== 'all' && s.type !== typeFilter) return false;
      if (justifFilter !== 'all' && s.statutJustification !== justifFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.eleveNom.toLowerCase().includes(q) ||
        s.elevePrenom.toLowerCase().includes(q) ||
        s.motif.toLowerCase().includes(q) ||
        s.justificationParent.toLowerCase().includes(q)
      );
    });
  }, [suivis, classeFilter, typeFilter, justifFilter, search]);

  const pendingCount = useMemo(
    () =>
      suivis.filter(
        (s) => s.type !== 'present' && s.statutJustification === 'en_attente'
      ).length,
    [suivis]
  );

  const exportCsv = () => {
    const headers = [
      'Date',
      'Nom',
      'Prénom',
      'Classe',
      'Type',
      'Heure',
      'Durée (min)',
      'Motif école',
      'Justification parent',
      'Statut justification',
    ];
    const rows = incidents.map((s) => [
      s.date,
      s.eleveNom,
      s.elevePrenom,
      s.classe,
      TYPE_LABEL[s.type],
      s.heureEvenement,
      String(s.dureeMinutes),
      s.motif,
      s.justificationParent,
      JUSTIF_LABEL[s.statutJustification],
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) =>
          r.map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`).join(';')
        )
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tarbiya-esselima-incidents.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleReview = async (id: string, decision: 'valide' | 'refuse') => {
    setBusyId(id);
    try {
      await onReviewJustification(id, decision);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeleteSuivi(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Historique & Justifications
            </h1>
            <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
              {incidents.length} événement{incidents.length > 1 ? 's' : ''}{' '}
              enregistré{incidents.length > 1 ? 's' : ''} ·{' '}
              <span
                className={
                  pendingCount > 0
                    ? 'text-amber-700 font-medium'
                    : 'text-slate-500'
                }
              >
                {pendingCount} justification{pendingCount > 1 ? 's' : ''} en
                attente
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={exportCsv}
            disabled={incidents.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exporter CSV
          </button>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-200">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Élève ou motif..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
            />
          </div>

          <select
            value={classeFilter}
            onChange={(e) =>
              setClasseFilter(e.target.value as ClasseCode | 'Toutes')
            }
            aria-label="Filtrer par classe"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
          >
            <option value="Toutes">Toutes les classes</option>
            {CLASSES_LIST.map((c) => (
              <option key={c} value={c}>
                Classe {c}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(
                e.target.value as
                  | 'all'
                  | 'absent'
                  | 'retard'
                  | 'depart_anticipe'
              )
            }
            aria-label="Filtrer par type"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
          >
            <option value="all">Tous les types d'événements</option>
            <option value="absent">Absences uniquement</option>
            <option value="retard">Retards uniquement</option>
            <option value="depart_anticipe">Départs anticipés uniquement</option>
          </select>

          <select
            value={justifFilter}
            onChange={(e) =>
              setJustifFilter(
                e.target.value as 'all' | StatutJustification
              )
            }
            aria-label="Filtrer par statut de justification"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
          >
            <option value="all">Tous les statuts</option>
            <option value="en_attente">En attente de validation</option>
            <option value="non_soumis">Non justifié</option>
            <option value="valide">Justifié (validé)</option>
            <option value="refuse">Justification refusée</option>
          </select>
        </div>
      </div>

      {/* Incidents Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-11 bg-slate-100 rounded animate-pulse"
              />
            ))}
          </div>
        ) : incidents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Aucune absence, aucun retard ni départ anticipé enregistré pour ces
            critères.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Élève</th>
                  <th className="py-3 px-4">Classe</th>
                  <th className="py-3 px-4">Événement</th>
                  <th className="py-3 px-4">Observation & Justification</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {incidents.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      {s.date}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {s.eleveNom} {s.elevePrenom}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {s.classe}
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
                          {s.dureeMinutes > 0 ? ` (${s.dureeMinutes} min)` : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-sm">
                      {s.motif && <div>École : {s.motif}</div>}
                      {s.justificationParent && (
                        <div className="text-slate-900 mt-1">
                          Parent : « {s.justificationParent} »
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
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={() => onEditSuivi(s)}
                          title="Saisir ou modifier observation et justificatif"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Obs. / Justif.
                        </button>
                        {s.statutJustification !== 'valide' && (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => handleReview(s.id, 'valide')}
                            title="Valider la justification"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Valider
                          </button>
                        )}
                        {s.statutJustification === 'en_attente' && (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => handleReview(s.id, 'refuse')}
                            title="Refuser la justification"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md transition-colors cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Refuser
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={() => handleDelete(s.id)}
                          title="Supprimer cet enregistrement"
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          aria-label="Supprimer cet enregistrement"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
