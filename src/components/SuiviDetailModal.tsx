import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BLUEPRINT_LIMITS, Eleve, Suivi, TypeSuivi } from '../types';
import {
  computeLateMinutes,
  getCurrentTimeHHMM,
  sanitizeText,
} from '../utils/validation';

interface SuiviDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  eleve: Eleve | null;
  date: string;
  initialType: TypeSuivi;
  existingSuivi?: Suivi;
  allowSeparateDoc?: boolean;
  onSave: (payload: {
    eleve: Eleve;
    date: string;
    type: TypeSuivi;
    heureEvenement: string;
    dureeMinutes: number;
    motif: string;
    justifie: boolean;
    existingSuivi?: Suivi;
    allowSeparateDoc?: boolean;
  }) => Promise<void>;
}

const TYPE_OPTIONS: Array<{ value: TypeSuivi; label: string }> = [
  { value: 'present', label: 'Présent' },
  { value: 'absent', label: 'Absent' },
  { value: 'retard', label: 'Retard' },
  { value: 'depart_anticipe', label: 'Départ anticipé' },
];

export function SuiviDetailModal({
  isOpen,
  onClose,
  eleve,
  date,
  initialType,
  existingSuivi,
  allowSeparateDoc = false,
  onSave,
}: SuiviDetailModalProps) {
  const [type, setType] = useState<TypeSuivi>(initialType);
  const [heureEvenement, setHeureEvenement] = useState('');
  const [dureeMinutes, setDureeMinutes] = useState(0);
  const [motif, setMotif] = useState('');
  const [justifie, setJustifie] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setType(initialType);
    const defaultTime =
      existingSuivi && !allowSeparateDoc && existingSuivi.heureEvenement
        ? existingSuivi.heureEvenement
        : getCurrentTimeHHMM();
    setHeureEvenement(
      initialType === 'retard' || initialType === 'depart_anticipe'
        ? defaultTime
        : ''
    );
    if (existingSuivi && !allowSeparateDoc) {
      setDureeMinutes(existingSuivi.dureeMinutes);
      setMotif(existingSuivi.motif);
      setJustifie(existingSuivi.justifie);
    } else {
      setDureeMinutes(
        initialType === 'retard' ? computeLateMinutes(defaultTime) : 0
      );
      setMotif('');
      setJustifie(false);
    }
    setError(null);
  }, [isOpen, initialType, existingSuivi, allowSeparateDoc]);

  if (!isOpen || !eleve) return null;

  const handleTypeChange = (nextType: TypeSuivi) => {
    setType(nextType);
    if (nextType === 'retard') {
      const time = heureEvenement || getCurrentTimeHHMM();
      setHeureEvenement(time);
      setDureeMinutes(computeLateMinutes(time));
    } else if (nextType === 'depart_anticipe') {
      setHeureEvenement(heureEvenement || getCurrentTimeHHMM());
      setDureeMinutes(0);
    } else {
      setHeureEvenement('');
      setDureeMinutes(0);
    }
  };

  const handleTimeChange = (val: string) => {
    setHeureEvenement(val);
    if (type === 'retard' && val) {
      setDureeMinutes(computeLateMinutes(val));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave({
        eleve,
        date,
        type,
        heureEvenement:
          type === 'retard' || type === 'depart_anticipe'
            ? sanitizeText(heureEvenement, BLUEPRINT_LIMITS.HEURE_MAX)
            : '',
        dureeMinutes:
          type === 'retard'
            ? Math.max(0, Math.min(BLUEPRINT_LIMITS.DUREE_MAX, Number(dureeMinutes) || 0))
            : 0,
        motif: sanitizeText(motif, BLUEPRINT_LIMITS.MOTIF_MAX),
        justifie,
        existingSuivi: allowSeparateDoc ? undefined : existingSuivi,
        allowSeparateDoc,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erreur lors de l'enregistrement du suivi."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="suivi-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2
              id="suivi-modal-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              {allowSeparateDoc
                ? 'Ajouter un événement complémentaire'
                : 'Détail du suivi quotidien'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {eleve.nom} {eleve.prenom} · {eleve.classe} · {date}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              {error}
            </div>
          )}

          <div>
            <span className="block text-sm font-medium text-slate-700 mb-2">
              Nature de l'enregistrement
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleTypeChange(opt.value)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    type === opt.value
                      ? 'bg-emerald-800 text-white border-emerald-800'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {(type === 'retard' || type === 'depart_anticipe') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="suivi-heure"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {type === 'retard' ? "Heure d'arrivée" : 'Heure de départ'}
                </label>
                <input
                  id="suivi-heure"
                  type="time"
                  required
                  value={heureEvenement}
                  onChange={(e) => handleTimeChange(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />
              </div>

              {type === 'retard' && (
                <div>
                  <label
                    htmlFor="suivi-duree"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Durée du retard (minutes)
                  </label>
                  <input
                    id="suivi-duree"
                    type="number"
                    min={0}
                    max={BLUEPRINT_LIMITS.DUREE_MAX}
                    value={dureeMinutes}
                    onChange={(e) => setDureeMinutes(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="suivi-motif"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              {type === 'depart_anticipe'
                ? 'Motif & personne autorisée venue chercher l’élève'
                : 'Observation / motif'}
            </label>
            <textarea
              id="suivi-motif"
              rows={3}
              maxLength={BLUEPRINT_LIMITS.MOTIF_MAX}
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              placeholder={
                type === 'depart_anticipe'
                  ? 'Ex. Rendez-vous médical, récupéré par la mère avec pièce d’identité...'
                  : 'Ex. Appel téléphonique des parents, certificat médical...'
              }
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
            />
          </div>

          {type !== 'present' && (
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={justifie}
                onChange={(e) => setJustifie(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-800 focus:ring-emerald-700"
              />
              <span>Marquer comme déjà justifié par l'administration / enseignant</span>
            </label>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
