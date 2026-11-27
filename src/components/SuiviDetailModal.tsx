import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  Eleve,
  JUSTIFICATIFS_PRESETS,
  OBSERVATIONS_ABSENCE_PRESETS,
  OBSERVATIONS_DEPART_PRESETS,
  OBSERVATIONS_RETARD_PRESETS,
  Suivi,
  TypeSuivi,
} from '../types';
import {
  composeObservationAndJustificatif,
  computeLateMinutes,
  getCurrentTimeHHMM,
  parseObservationAndJustificatif,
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
  const [observation, setObservation] = useState('');
  const [customObsMode, setCustomObsMode] = useState(false);
  const [justifie, setJustifie] = useState(false);
  const [justificatif, setJustificatif] = useState('');
  const [customJustifMode, setCustomJustifMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const obsInputRef = useRef<HTMLTextAreaElement | null>(null);
  const justifInputRef = useRef<HTMLInputElement | null>(null);

  const observationPresets = useMemo(() => {
    if (type === 'absent') return OBSERVATIONS_ABSENCE_PRESETS;
    if (type === 'retard') return OBSERVATIONS_RETARD_PRESETS;
    if (type === 'depart_anticipe') return OBSERVATIONS_DEPART_PRESETS;
    return [];
  }, [type]);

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
      const parsed = parseObservationAndJustificatif(existingSuivi.motif);
      setObservation(parsed.observation);
      setJustificatif(parsed.justificatif);
      setJustifie(existingSuivi.justifie);
      setCustomObsMode(
        Boolean(parsed.observation) &&
          !OBSERVATIONS_ABSENCE_PRESETS.includes(parsed.observation) &&
          !OBSERVATIONS_RETARD_PRESETS.includes(parsed.observation) &&
          !OBSERVATIONS_DEPART_PRESETS.includes(parsed.observation)
      );
      setCustomJustifMode(
        Boolean(parsed.justificatif) &&
          !JUSTIFICATIFS_PRESETS.includes(parsed.justificatif)
      );
    } else {
      setDureeMinutes(
        initialType === 'retard' ? computeLateMinutes(defaultTime) : 0
      );
      setObservation('');
      setJustificatif('');
      setJustifie(false);
      setCustomObsMode(false);
      setCustomJustifMode(false);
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

  const handleSelectObsPreset = (preset: string) => {
    setCustomObsMode(false);
    setObservation((prev) => (prev === preset ? '' : preset));
  };

  const handleEnableCustomObs = () => {
    setCustomObsMode(true);
    if (observationPresets.includes(observation)) {
      setObservation('');
    }
    setTimeout(() => obsInputRef.current?.focus(), 0);
  };

  const handleSelectJustifPreset = (preset: string) => {
    setCustomJustifMode(false);
    setJustifie(true);
    setJustificatif((prev) => (prev === preset ? '' : preset));
  };

  const handleEnableCustomJustif = () => {
    setCustomJustifMode(true);
    setJustifie(true);
    if (JUSTIFICATIFS_PRESETS.includes(justificatif)) {
      setJustificatif('');
    }
    setTimeout(() => justifInputRef.current?.focus(), 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const composedMotif =
        type === 'present'
          ? ''
          : composeObservationAndJustificatif(
              observation,
              justifie,
              justificatif
            );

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
            ? Math.max(
                0,
                Math.min(BLUEPRINT_LIMITS.DUREE_MAX, Number(dureeMinutes) || 0)
              )
            : 0,
        motif: composedMotif,
        justifie: type === 'present' ? true : justifie,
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
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2
              id="suivi-modal-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              {allowSeparateDoc
                ? 'Ajouter un événement complémentaire'
                : type === 'absent'
                  ? 'Observation & justificatif d’absence'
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

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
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

          {type !== 'present' && (
            <>
              {/* Observations possibles + saisie libre */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-slate-700">
                    {type === 'absent'
                      ? 'Observations possibles en classe'
                      : 'Observation / motif possible'}
                  </span>
                  <span className="text-xs text-slate-500">
                    Sélection rapide ou saisie libre
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {observationPresets.map((preset) => {
                    const active = !customObsMode && observation === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleSelectObsPreset(preset)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer text-left ${
                          active
                            ? 'bg-emerald-800 text-white border-emerald-800'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{preset}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={handleEnableCustomObs}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      customObsMode
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
                    }`}
                  >
                    Autre observation (saisir)
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="suivi-motif"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    {type === 'depart_anticipe'
                      ? 'Précision & personne autorisée venue chercher l’élève'
                      : 'Saisie libre ou complément d’observation'}
                  </label>
                  <textarea
                    ref={obsInputRef}
                    id="suivi-motif"
                    rows={2}
                    maxLength={BLUEPRINT_LIMITS.MOTIF_MAX}
                    value={observation}
                    onChange={(e) => {
                      setObservation(e.target.value);
                      if (!observationPresets.includes(e.target.value)) {
                        setCustomObsMode(true);
                      }
                    }}
                    placeholder={
                      type === 'depart_anticipe'
                        ? 'Ex. Récupéré par la mère avec pièce d’identité à 10h30...'
                        : 'Saisir une observation personnalisée si aucune option ci-dessus ne convient...'
                    }
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  />
                </div>
              </div>

              {/* Justificatifs possibles + saisie libre */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={justifie}
                    onChange={(e) => setJustifie(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-emerald-800 focus:ring-emerald-700"
                  />
                  <span>
                    {type === 'absent'
                      ? 'Absence justifiée (justificatif fourni ou validé)'
                      : 'Événement justifié par l’école / administration'}
                  </span>
                </label>

                {justifie && (
                  <div className="space-y-2.5 pl-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-medium text-slate-700">
                        Justificatifs possibles
                      </span>
                      <span className="text-xs text-slate-500">
                        Choisir ou saisir
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {JUSTIFICATIFS_PRESETS.map((preset) => {
                        const active =
                          !customJustifMode && justificatif === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleSelectJustifPreset(preset)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer text-left ${
                              active
                                ? 'bg-emerald-800 text-white border-emerald-800'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                            <span>{preset}</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={handleEnableCustomJustif}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          customJustifMode
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
                        }`}
                      >
                        Autre justificatif (saisir)
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="suivi-justificatif"
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Détail du justificatif (saisie libre possible)
                      </label>
                      <input
                        ref={justifInputRef}
                        id="suivi-justificatif"
                        type="text"
                        maxLength={200}
                        value={justificatif}
                        onChange={(e) => {
                          setJustificatif(e.target.value);
                          if (!JUSTIFICATIFS_PRESETS.includes(e.target.value)) {
                            setCustomJustifMode(true);
                          }
                        }}
                        placeholder="Ex. Certificat médical valable 2 jours, mot signé..."
                        className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                      />
                    </div>
                  </div>
                )}

                {existingSuivi?.justificationParent && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                    <span className="font-medium text-slate-900">
                      Justification transmise par le parent :{' '}
                    </span>
                    « {existingSuivi.justificationParent} »
                  </div>
                )}
              </div>
            </>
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
