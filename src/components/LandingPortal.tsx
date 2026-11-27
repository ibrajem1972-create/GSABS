import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Clock,
  LogOut,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { CLASSES_LIST } from '../types';

interface LandingPortalProps {
  onSignIn: () => Promise<void>;
  authError: string | null;
}

const EMBLEM_SRC = '/src/assets/images/tarbiya_school_emblem_1795299289276.jpg';

export function LandingPortal({ onSignIn, authError }: LandingPortalProps) {
  const [imgError, setImgError] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#accueil"
            className="font-display text-lg font-bold tracking-tight text-emerald-950 whitespace-nowrap shrink-0"
          >
            Tarbiya Esselima
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#presentation"
              className="hover:text-emerald-900 transition-colors whitespace-nowrap shrink-0"
            >
              Présentation
            </a>
            <a
              href="#enseignants"
              className="hover:text-emerald-900 transition-colors whitespace-nowrap shrink-0"
            >
              Enseignants
            </a>
            <a
              href="#parents"
              className="hover:text-emerald-900 transition-colors whitespace-nowrap shrink-0"
            >
              Parents
            </a>
            <a
              href="#classes"
              className="hover:text-emerald-900 transition-colors whitespace-nowrap shrink-0"
            >
              Classes 1AF–6AF · 1AS–4AS · 5D
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleLogin}
              disabled={signingIn}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {signingIn ? 'Connexion...' : 'Connexion Google'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="accueil" className="flex-1">
        {/* Hero Split */}
        <section
          id="presentation"
          className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch"
        >
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm font-medium text-emerald-800 mb-3">
              École Tarbiya Esselima · Fondamental & Secondaire
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.15] text-balance mb-5">
              Suivi quotidien des absences, retards et départs anticipés
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl mb-8">
              Registre scolaire unifié pour les classes 1AF à 6AF, 1AS à 4AS et
              5D. Les enseignants enregistrent les présences et incidents en
              quelques secondes, avec rapports détaillés par classe et par élève.
            </p>

            {authError && (
              <div className="mb-6 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 max-w-xl">
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleLogin}
                disabled={signingIn}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>
                  {signingIn
                    ? 'Ouverture de Google...'
                    : 'Accéder au portail avec Google'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-500">
                Accès sécurisé · Enseignants, Direction et Parents
              </span>
            </div>

            <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-3 gap-6 max-w-xl">
              <div>
                <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                  11 classes
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  1AF–6AF, 1AS–4AS et 5D
                </div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                  4 états
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Présent, absent, retard, départ
                </div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                  Temps réel
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Synchronisé enseignants-parents
                </div>
              </div>
            </div>
          </div>

          {/* Right Crest Card */}
          <div className="lg:col-span-5 flex">
            <div className="w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
              <div className="aspect-square max-h-72 mx-auto w-full rounded-lg overflow-hidden bg-emerald-950 flex items-center justify-center">
                {!imgError ? (
                  <img
                    src={EMBLEM_SRC}
                    alt="Emblème de l'école Tarbiya Esselima"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-amber-100 p-6 text-center">
                    <BookOpen className="w-14 h-14 mb-3 text-amber-200" />
                    <span className="font-display text-lg font-semibold">
                      Tarbiya Esselima
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-6 border-t border-slate-200">
                <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
                  Points de contrôle quotidiens
                </h2>
                <ul className="space-y-2.5 text-sm text-slate-600">
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <CalendarCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                      Appel journalier par classe
                    </span>
                    <span className="font-mono tabular-nums text-xs text-slate-500">
                      1AF–6AF · 1AS–5D
                    </span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                      Horodatage précis des retards
                    </span>
                    <span className="font-mono tabular-nums text-xs text-slate-500">
                      HH:MM + min
                    </span>
                  </li>
                  <li className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <LogOut className="w-4 h-4 text-sky-700 shrink-0" />
                      Suivi des départs anticipés
                    </span>
                    <span className="font-mono tabular-nums text-xs text-slate-500">
                      Motif & heure
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Teacher & Parent Roles Clarity */}
        <section className="max-w-7xl mx-auto px-6 py-10 border-t border-slate-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div
              id="enseignants"
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
            >
              <div className="flex items-center gap-2.5 text-emerald-800 mb-3">
                <Users className="w-5 h-5" />
                <span className="text-sm font-semibold">
                  Interface Enseignants & Direction
                </span>
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-900 mb-3">
                Enregistrement des élèves et appel en un clic
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                Créez et tenez à jour la base des élèves (Nom, Prénom, classes
                1AF à 6AF, 1AS à 4AS et 5D, coordonnées du parent). Effectuez le
                suivi quotidien et générez vos rapports par classe et par élève.
              </p>
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <span>Base élèves centralisée</span>
                <span aria-hidden="true">·</span>
                <span>Export CSV</span>
                <span aria-hidden="true">·</span>
                <span>Validation des motifs</span>
              </div>
            </div>

            <div
              id="parents"
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
            >
              <div className="flex items-center gap-2.5 text-emerald-800 mb-3">
                <ShieldCheck className="w-5 h-5" />
                <span className="text-sm font-semibold">Interface Parents</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-900 mb-3">
                Consultation sécurisée et justification directe
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                Chaque parent connecté avec son adresse Google liée au dossier
                de son enfant consulte uniquement le suivi de ses enfants :
                absences, retards et départs anticipés, avec possibilité
                d'envoyer un motif explicatif à l'école.
              </p>
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <span>Données isolées par famille</span>
                <span aria-hidden="true">·</span>
                <span>Historique complet</span>
                <span aria-hidden="true">·</span>
                <span>Envoi de justificatif</span>
              </div>
            </div>
          </div>
        </section>

        {/* Classes Strip */}
        <section
          id="classes"
          className="max-w-7xl mx-auto px-6 py-10 border-t border-slate-200"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">
                Niveaux scolaires couverts
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Filtrage instantané, suivi quotidien et rapports structurés pour
                chacune des onze classes.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            {CLASSES_LIST.map((classe) => (
              <div
                key={classe}
                className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between"
              >
                <span className="font-mono text-lg font-semibold text-emerald-900">
                  {classe}
                </span>
                <span className="text-xs text-slate-500 mt-2">
                  {classe.endsWith('AF')
                    ? `${classe[0]}e Année Fond.`
                    : classe.endsWith('AS')
                      ? `${classe[0]}e Année Sec.`
                      : 'Classe 5D'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>École Tarbiya Esselima · Registre des présences et suivi scolaire</span>
          <span>Année scolaire en cours · Classes 1AF–6AF, 1AS–4AS et 5D</span>
        </div>
      </footer>
    </div>
  );
}
