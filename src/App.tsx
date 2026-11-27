import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  Clock,
  LogOut,
  Menu,
  Shield,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPortal } from './components/LandingPortal';
import { DailyAttendanceView } from './components/DailyAttendanceView';
import { StudentsRegistryView } from './components/StudentsRegistryView';
import { HistoryJustificationsView } from './components/HistoryJustificationsView';
import { StaffManagementView } from './components/StaffManagementView';
import { ParentPortalView } from './components/ParentPortalView';
import { ReportsView } from './components/ReportsView';
import { EleveModal } from './components/EleveModal';
import { SuiviDetailModal } from './components/SuiviDetailModal';
import {
  ClasseCode,
  Eleve,
  Suivi,
  TypeSuivi,
} from './types';
import {
  createEleve,
  deleteEleve,
  deleteSuivi,
  EleveInput,
  reviewParentJustification,
  saveSuivi,
  seedSampleStudents,
  subscribeEleves,
  subscribeSuivis,
  SuiviInput,
  updateEleve,
} from './services/schoolService';
import { getTodayIsoDate } from './utils/validation';

type TabKey =
  | 'suivi_quotidien'
  | 'eleves'
  | 'historique'
  | 'rapports'
  | 'equipe'
  | 'espace_parent';

const EMBLEM_SRC = '/src/assets/images/tarbiya_school_emblem_1795299289276.jpg';

function WorkspaceApp() {
  const { user, role, loading: authLoading, authError, signInWithGoogle, logout } =
    useAuth();

  const isStaff = role === 'admin' || role === 'teacher';
  const [activeTab, setActiveTab] = useState<TabKey>('suivi_quotidien');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  const [eleves, setEleves] = useState<Eleve[]>([]);
  const [suivis, setSuivis] = useState<Suivi[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [selectedDate, setSelectedDate] = useState(getTodayIsoDate());
  const [selectedClasse, setSelectedClasse] = useState<ClasseCode | 'Toutes'>(
    'Toutes'
  );

  // Modals
  const [eleveModalOpen, setEleveModalOpen] = useState(false);
  const [editingEleve, setEditingEleve] = useState<Eleve | null>(null);

  const [suiviModalState, setSuiviModalState] = useState<{
    isOpen: boolean;
    eleve: Eleve | null;
    date?: string;
    type: TypeSuivi;
    existingSuivi?: Suivi;
    allowSeparateDoc?: boolean;
  }>({
    isOpen: false,
    eleve: null,
    type: 'retard',
  });

  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Adjust default tab when role resolves
  useEffect(() => {
    if (!user) return;
    if (role === 'parent') {
      setActiveTab('espace_parent');
    } else if (activeTab === 'espace_parent') {
      setActiveTab('suivi_quotidien');
    }
  }, [user, role]);

  // Subscribe to Firestore only when authenticated
  useEffect(() => {
    if (!user || authLoading) {
      setEleves([]);
      setSuivis([]);
      return;
    }

    setDataLoading(true);
    let loadedEleves = false;
    let loadedSuivis = false;

    const unsubEleves = subscribeEleves(
      role,
      user.email || '',
      (data) => {
        setEleves(data);
        loadedEleves = true;
        if (loadedSuivis) setDataLoading(false);
      },
      (err) => setFatalError(err)
    );

    const unsubSuivis = subscribeSuivis(
      role,
      user.email || '',
      (data) => {
        setSuivis(data);
        loadedSuivis = true;
        if (loadedEleves) setDataLoading(false);
      },
      (err) => setFatalError(err)
    );

    return () => {
      unsubEleves();
      unsubSuivis();
    };
  }, [user, role, authLoading]);

  if (fatalError) {
    throw fatalError;
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAF9] flex items-center justify-center">
        <div className="text-sm text-slate-600">
          Chargement de l'espace Tarbiya Esselima...
        </div>
      </div>
    );
  }

  if (!user) {
    return <LandingPortal onSignIn={signInWithGoogle} authError={authError} />;
  }

  const staffIdentity = {
    uid: user.uid,
    displayName: user.displayName || user.email || 'Enseignant',
  };

  const handleSaveEleve = async (input: EleveInput) => {
    if (editingEleve) {
      await updateEleve(editingEleve.id, input, staffIdentity);
      notify(`Fiche de ${input.nom} ${input.prenom} mise à jour.`);
    } else {
      await createEleve(input, user.uid, eleves.length + 1);
      notify(`Élève ${input.nom} ${input.prenom} (${input.classe}) enregistré.`);
    }
  };

  const handleDeleteEleve = async (eleveId: string) => {
    await deleteEleve(eleveId);
    notify('Fiche élève supprimée.');
  };

  const handleQuickPresent = async (eleve: Eleve, existing?: Suivi) => {
    await saveSuivi(
      {
        eleve,
        date: selectedDate,
        type: 'present',
        heureEvenement: '',
        dureeMinutes: 0,
        motif: '',
        justifie: true,
        existingSuivi: existing,
      },
      staffIdentity
    );
  };

  const handleQuickAbsent = async (eleve: Eleve, existing?: Suivi) => {
    await saveSuivi(
      {
        eleve,
        date: selectedDate,
        type: 'absent',
        heureEvenement: '',
        dureeMinutes: 0,
        motif: existing?.motif || '',
        justifie: false,
        existingSuivi: existing,
      },
      staffIdentity
    );
  };

  const handleSaveSuiviDetail = async (payload: SuiviInput) => {
    await saveSuivi(payload, staffIdentity);
    notify(
      `Suivi enregistré pour ${payload.eleve.nom} ${payload.eleve.prenom}.`
    );
  };

  const handleReviewJustification = async (
    suiviId: string,
    decision: 'valide' | 'refuse'
  ) => {
    await reviewParentJustification(suiviId, decision, staffIdentity);
    notify(
      decision === 'valide'
        ? 'Justification validée.'
        : 'Justification refusée.'
    );
  };

  const handleDeleteSuivi = async (suiviId: string) => {
    await deleteSuivi(suiviId);
    notify('Enregistrement supprimé.');
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      const count = await seedSampleStudents(user.uid, user.email || '');
      notify(`${count} élèves d'exemple ajoutés (1AF–6AF, 1AS–4AS, 5D).`);
    } finally {
      setSeeding(false);
    }
  };

  const navItems: Array<{
    key: TabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    {
      key: 'suivi_quotidien',
      label: 'Suivi quotidien',
      icon: CalendarCheck,
      visible: isStaff,
    },
    {
      key: 'eleves',
      label: 'Base des élèves',
      icon: Users,
      visible: isStaff,
    },
    {
      key: 'historique',
      label: 'Justifications & historique',
      icon: Clock,
      visible: isStaff,
    },
    {
      key: 'rapports',
      label: 'Rapports par classe & élève',
      icon: BarChart3,
      visible: isStaff,
    },
    {
      key: 'equipe',
      label: 'Équipe & accès',
      icon: Shield,
      visible: role === 'admin',
    },
    {
      key: 'espace_parent',
      label: isStaff ? 'Aperçu Espace Parent' : 'Suivi de mes enfants',
      icon: UserCheck,
      visible: true,
    },
  ];

  const activeLabel =
    navItems.find((n) => n.key === activeTab)?.label || 'Tarbiya Esselima';

  const roleLabel =
    role === 'admin'
      ? 'Direction / Admin'
      : role === 'teacher'
        ? 'Enseignant'
        : 'Parent';

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-slate-900 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg overflow-hidden bg-emerald-950 shrink-0 flex items-center justify-center">
            {!imgError ? (
              <img
                src={EMBLEM_SRC}
                alt="Tarbiya Esselima"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <BookOpen className="w-5 h-5 text-amber-200" />
            )}
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-slate-900 truncate">
              Tarbiya Esselima
            </div>
            <div className="text-xs text-slate-500 truncate">{roleLabel}</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Navigation principale">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-emerald-900/10 text-emerald-950'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-emerald-800' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="text-xs font-medium text-slate-900 truncate">
            {user.displayName || 'Utilisateur'}
          </div>
          <div className="text-xs text-slate-500 truncate mt-0.5">
            {user.email}
          </div>
          <button
            type="button"
            onClick={logout}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-full bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display text-base font-bold text-emerald-950">
                Tarbiya Esselima
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Fermer le menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems
                .filter((item) => item.visible)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.key);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg text-left ${
                        active
                          ? 'bg-emerald-900/10 text-emerald-950'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <div className="text-xs font-medium text-slate-900 truncate">
                {user.displayName}
              </div>
              <div className="text-xs text-slate-500 truncate">
                {user.email}
              </div>
              <button
                type="button"
                onClick={logout}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Déconnexion
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Workspace Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                Tarbiya Esselima
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-medium text-slate-900 truncate">
                {activeLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isStaff && activeTab !== 'espace_parent' && (
              <button
                type="button"
                onClick={() => {
                  setEditingEleve(null);
                  setEleveModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Nouvel élève</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'suivi_quotidien' && isStaff && (
            <DailyAttendanceView
              eleves={eleves}
              suivis={suivis}
              loading={dataLoading}
              selectedDate={selectedDate}
              onDateChange={setSelectedDate}
              selectedClasse={selectedClasse}
              onClasseChange={setSelectedClasse}
              onQuickMarkPresent={handleQuickPresent}
              onQuickMarkAbsent={handleQuickAbsent}
              onOpenDetailModal={(eleve, type, existing, allowSeparateDoc) =>
                setSuiviModalState({
                  isOpen: true,
                  eleve,
                  type,
                  existingSuivi: existing,
                  allowSeparateDoc,
                })
              }
              onOpenNewEleve={() => {
                setEditingEleve(null);
                setEleveModalOpen(true);
              }}
              onSeedSample={handleSeedSample}
              seeding={seeding}
            />
          )}

          {activeTab === 'eleves' && isStaff && (
            <StudentsRegistryView
              eleves={eleves}
              loading={dataLoading}
              onAddEleve={() => {
                setEditingEleve(null);
                setEleveModalOpen(true);
              }}
              onEditEleve={(el) => {
                setEditingEleve(el);
                setEleveModalOpen(true);
              }}
              onDeleteEleve={handleDeleteEleve}
              onSeedSample={handleSeedSample}
              seeding={seeding}
            />
          )}

          {activeTab === 'historique' && isStaff && (
            <HistoryJustificationsView
              suivis={suivis}
              loading={dataLoading}
              onEditSuivi={(suivi) => {
                const matchedEleve = eleves.find(
                  (el) => el.id === suivi.eleveId
                ) || {
                  id: suivi.eleveId,
                  nom: suivi.eleveNom,
                  prenom: suivi.elevePrenom,
                  classe: suivi.classe,
                  matricule: '',
                  parentNom: '',
                  parentEmail: suivi.parentEmail,
                  parentTelephone: '',
                  statut: 'actif',
                  createdBy: suivi.enregistreParUid,
                };
                setSuiviModalState({
                  isOpen: true,
                  eleve: matchedEleve,
                  date: suivi.date,
                  type: suivi.type,
                  existingSuivi: suivi,
                  allowSeparateDoc: false,
                });
              }}
              onReviewJustification={handleReviewJustification}
              onDeleteSuivi={handleDeleteSuivi}
            />
          )}

          {activeTab === 'rapports' && isStaff && (
            <ReportsView
              eleves={eleves}
              suivis={suivis}
              loading={dataLoading}
            />
          )}

          {activeTab === 'equipe' && role === 'admin' && (
            <StaffManagementView adminUid={user.uid} onNotify={notify} />
          )}

          {activeTab === 'espace_parent' && (
            <ParentPortalView
              user={user}
              role={role}
              eleves={eleves}
              suivis={suivis}
              loading={dataLoading}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <EleveModal
        isOpen={eleveModalOpen}
        onClose={() => {
          setEleveModalOpen(false);
          setEditingEleve(null);
        }}
        onSave={handleSaveEleve}
        initialEleve={editingEleve}
        defaultClasse={selectedClasse === 'Toutes' ? '6AF' : selectedClasse}
        nextIndexHint={eleves.length + 1}
      />

      <SuiviDetailModal
        isOpen={suiviModalState.isOpen}
        onClose={() =>
          setSuiviModalState((prev) => ({ ...prev, isOpen: false }))
        }
        eleve={suiviModalState.eleve}
        date={suiviModalState.date || selectedDate}
        initialType={suiviModalState.type}
        existingSuivi={suiviModalState.existingSuivi}
        allowSeparateDoc={suiviModalState.allowSeparateDoc}
        onSave={handleSaveSuiviDetail}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-sm px-4 py-3 rounded-lg shadow-lg border border-slate-700"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
