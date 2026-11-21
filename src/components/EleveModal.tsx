import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  CLASSES_LIST,
  ClasseCode,
  Eleve,
  StatutEleve,
} from '../types';
import { EleveInput } from '../services/schoolService';
import { generateMatricule, sanitizeEmail, sanitizeText } from '../utils/validation';

interface EleveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (input: EleveInput) => Promise<void>;
  initialEleve?: Eleve | null;
  defaultClasse?: ClasseCode;
  nextIndexHint: number;
}

export function EleveModal({
  isOpen,
  onClose,
  onSave,
  initialEleve,
  defaultClasse = '6AF',
  nextIndexHint,
}: EleveModalProps) {
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [classe, setClasse] = useState<ClasseCode>(defaultClasse);
  const [matricule, setMatricule] = useState('');
  const [parentNom, setParentNom] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentTelephone, setParentTelephone] = useState('');
  const [statut, setStatut] = useState<StatutEleve>('actif');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialEleve) {
      setNom(initialEleve.nom);
      setPrenom(initialEleve.prenom);
      setClasse(initialEleve.classe);
      setMatricule(initialEleve.matricule);
      setParentNom(initialEleve.parentNom);
      setParentEmail(initialEleve.parentEmail);
      setParentTelephone(initialEleve.parentTelephone);
      setStatut(initialEleve.statut);
    } else {
      setNom('');
      setPrenom('');
      setClasse(defaultClasse);
      setMatricule(generateMatricule(defaultClasse, nextIndexHint));
      setParentNom('');
      setParentEmail('');
      setParentTelephone('');
      setStatut('actif');
    }
    setError(null);
  }, [isOpen, initialEleve, defaultClasse, nextIndexHint]);

  if (!isOpen) return null;

  const handleClasseChange = (newClasse: ClasseCode) => {
    setClasse(newClasse);
    if (!initialEleve) {
      setMatricule(generateMatricule(newClasse, nextIndexHint));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNom = sanitizeText(nom, BLUEPRINT_LIMITS.NOM_MAX);
    const cleanPrenom = sanitizeText(prenom, BLUEPRINT_LIMITS.PRENOM_MAX);
    const cleanMatricule = sanitizeText(matricule, BLUEPRINT_LIMITS.MATRICULE_MAX);

    if (!cleanNom || !cleanPrenom) {
      setError('Le nom et le prénom de l’élève sont obligatoires.');
      return;
    }
    if (!cleanMatricule) {
      setError('Le matricule est obligatoire.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        nom: cleanNom,
        prenom: cleanPrenom,
        classe,
        matricule: cleanMatricule,
        parentNom: sanitizeText(parentNom, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        parentEmail: sanitizeEmail(parentEmail),
        parentTelephone: sanitizeText(
          parentTelephone,
          BLUEPRINT_LIMITS.TELEPHONE_MAX
        ),
        statut,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer la fiche élève."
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
      aria-labelledby="eleve-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2
            id="eleve-modal-title"
            className="font-display text-lg font-semibold text-slate-900"
          >
            {initialEleve ? 'Modifier la fiche élève' : 'Enregistrer un élève'}
          </h2>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="eleve-nom"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Nom *
              </label>
              <input
                id="eleve-nom"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.NOM_MAX}
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex. BENALI"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
            </div>

            <div>
              <label
                htmlFor="eleve-prenom"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Prénom *
              </label>
              <input
                id="eleve-prenom"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.PRENOM_MAX}
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                placeholder="Ex. Yasmine"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="eleve-classe"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Classe *
              </label>
              <select
                id="eleve-classe"
                value={classe}
                onChange={(e) => handleClasseChange(e.target.value as ClasseCode)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              >
                {CLASSES_LIST.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="eleve-matricule"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Matricule *
              </label>
              <input
                id="eleve-matricule"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.MATRICULE_MAX}
                value={matricule}
                onChange={(e) => setMatricule(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Rattachement Parent (accès portail famille)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="parent-nom"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Nom du parent / tuteur
                </label>
                <input
                  id="parent-nom"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
                  value={parentNom}
                  onChange={(e) => setParentNom(e.target.value)}
                  placeholder="Ex. Karim Benali"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />
              </div>

              <div>
                <label
                  htmlFor="parent-tel"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Téléphone
                </label>
                <input
                  id="parent-tel"
                  type="tel"
                  maxLength={BLUEPRINT_LIMITS.TELEPHONE_MAX}
                  value={parentTelephone}
                  onChange={(e) => setParentTelephone(e.target.value)}
                  placeholder="Ex. 06 12 34 56 78"
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="parent-email"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Email Google du parent
              </label>
              <input
                id="parent-email"
                type="email"
                maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
                value={parentEmail}
                onChange={(e) => setParentEmail(e.target.value)}
                placeholder="parent@gmail.com"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              />
              <p className="text-xs text-slate-500 mt-1">
                Permet au parent de consulter le suivi de cet élève en se
                connectant avec ce compte Google.
              </p>
            </div>
          </div>

          {initialEleve && (
            <div className="pt-2">
              <label
                htmlFor="eleve-statut"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Statut du dossier
              </label>
              <select
                id="eleve-statut"
                value={statut}
                onChange={(e) => setStatut(e.target.value as StatutEleve)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              >
                <option value="actif">Actif (affiché dans l'appel)</option>
                <option value="archive">Archivé</option>
              </select>
            </div>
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
              {saving
                ? 'Enregistrement...'
                : initialEleve
                  ? 'Mettre à jour'
                  : 'Enregistrer l’élève'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
