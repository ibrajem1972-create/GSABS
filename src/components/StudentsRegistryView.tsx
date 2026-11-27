import React, { useMemo, useState } from 'react';
import {
  Download,
  Pencil,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { CLASSES_LIST, ClasseCode, Eleve } from '../types';

interface StudentsRegistryViewProps {
  eleves: Eleve[];
  loading: boolean;
  onAddEleve: () => void;
  onEditEleve: (eleve: Eleve) => void;
  onDeleteEleve: (eleveId: string) => Promise<void>;
  onSeedSample?: () => Promise<void>;
  seeding?: boolean;
}

export function StudentsRegistryView({
  eleves,
  loading,
  onAddEleve,
  onEditEleve,
  onDeleteEleve,
  onSeedSample,
  seeding,
}: StudentsRegistryViewProps) {
  const [selectedClasse, setSelectedClasse] = useState<ClasseCode | 'Toutes'>(
    'Toutes'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Eleve | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return eleves.filter((e) => {
      if (!showArchived && e.statut === 'archive') return false;
      if (selectedClasse !== 'Toutes' && e.classe !== selectedClasse) {
        return false;
      }
      if (!q) return true;
      return (
        e.nom.toLowerCase().includes(q) ||
        e.prenom.toLowerCase().includes(q) ||
        e.matricule.toLowerCase().includes(q) ||
        e.parentNom.toLowerCase().includes(q) ||
        e.parentEmail.toLowerCase().includes(q)
      );
    });
  }, [eleves, selectedClasse, searchQuery, showArchived]);

  const classCounts = useMemo(() => {
    const counts: Record<string, number> = { Toutes: 0 };
    CLASSES_LIST.forEach((c) => {
      counts[c] = 0;
    });
    eleves
      .filter((e) => showArchived || e.statut === 'actif')
      .forEach((e) => {
        counts.Toutes += 1;
        counts[e.classe] = (counts[e.classe] || 0) + 1;
      });
    return counts;
  }, [eleves, showArchived]);

  const exportCsv = () => {
    const headers = [
      'Matricule',
      'Nom',
      'Prénom',
      'Classe',
      'Parent',
      'Email Parent',
      'Téléphone',
      'Statut',
    ];
    const rows = filtered.map((e) => [
      e.matricule,
      e.nom,
      e.prenom,
      e.classe,
      e.parentNom,
      e.parentEmail,
      e.parentTelephone,
      e.statut,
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
    link.download = `tarbiya-esselima-eleves-${selectedClasse}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDeleteEleve(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Base des élèves — Tarbiya Esselima
            </h1>
            <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
              {filtered.length} élève{filtered.length > 1 ? 's' : ''} affiché
              {filtered.length > 1 ? 's' : ''} · Classes 1AF–6AF, 1AS–4AS et 5D
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={exportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Exporter CSV
            </button>
            <button
              type="button"
              onClick={onAddEleve}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Nouvel élève
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['Toutes', ...CLASSES_LIST] as const).map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setSelectedClasse(cls)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedClasse === cls
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cls}{' '}
                <span className="font-mono tabular-nums text-slate-400 ml-1">
                  {classCounts[cls] ?? 0}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-800 focus:ring-emerald-700"
              />
              Inclure archivés
            </label>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nom, matricule, email parent..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Students Table */}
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
        ) : eleves.length === 0 ? (
          <div className="p-10 text-center max-w-lg mx-auto">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Base des élèves vide
            </h2>
            <p className="text-sm text-slate-600 mt-2 mb-6">
              Enregistrez le premier élève (Nom, Prénom, classes 1AF à 6AF, 1AS à
              4AS ou 5D) et associez l'adresse Google de ses parents pour
              activer le suivi.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onAddEleve}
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
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Aucun élève trouvé pour cette recherche.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Matricule</th>
                  <th className="py-3 px-4">Nom & Prénom</th>
                  <th className="py-3 px-4">Classe</th>
                  <th className="py-3 px-4">Responsable / Parent</th>
                  <th className="py-3 px-4">Email Google lié</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((eleve) => (
                  <tr
                    key={eleve.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {eleve.matricule}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {eleve.nom} {eleve.prenom}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-emerald-900 whitespace-nowrap">
                      {eleve.classe}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <div>{eleve.parentNom || '—'}</div>
                      {eleve.parentTelephone && (
                        <div className="font-mono text-slate-500 mt-0.5">
                          {eleve.parentTelephone}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {eleve.parentEmail || (
                        <span className="text-slate-400">Non renseigné</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          eleve.statut === 'actif'
                            ? 'text-emerald-700 font-medium'
                            : 'text-slate-400'
                        }
                      >
                        {eleve.statut === 'actif' ? 'Actif' : 'Archivé'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditEleve(eleve)}
                          className="p-2 text-slate-600 hover:text-emerald-800 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          aria-label={`Modifier ${eleve.nom} ${eleve.prenom}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(eleve)}
                          className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          aria-label={`Supprimer ${eleve.nom} ${eleve.prenom}`}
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

      {/* Confirmation Delete Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Supprimer la fiche élève ?
            </h3>
            <p className="text-sm text-slate-600 mt-2 mb-6">
              Vous êtes sur le point de supprimer{' '}
              <strong>
                {confirmDelete.nom} {confirmDelete.prenom}
              </strong>{' '}
              ({confirmDelete.classe}). Cette action est irréversible.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {deleting ? 'Suppression...' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
