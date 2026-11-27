import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Search,
} from 'lucide-react';
import { CLASSES_LIST, ClasseCode, Eleve, Suivi } from '../types';
import { getTodayIsoDate } from '../utils/validation';

interface ReportsViewProps {
  eleves: Eleve[];
  suivis: Suivi[];
  loading: boolean;
}

type PeriodPreset = 'all' | 'today' | '7d' | '30d' | 'custom';
type StudentSortKey =
  | 'incidents_desc'
  | 'absences_desc'
  | 'retards_desc'
  | 'departs_desc'
  | 'nom_asc';

interface ClassStats {
  classe: ClasseCode;
  effectifActif: number;
  presents: number;
  absences: number;
  absencesNonJustifiees: number;
  retards: number;
  retardMinutes: number;
  departsAnticipes: number;
  totalIncidents: number;
  tauxAssiduite: number | null;
}

interface StudentStats {
  eleve: Eleve;
  presents: number;
  absences: number;
  absencesJustifiees: number;
  absencesNonJustifiees: number;
  retards: number;
  retardMinutes: number;
  departsAnticipes: number;
  totalIncidents: number;
  justifEnAttente: number;
  justifValidees: number;
}

function getIsoDaysAgo(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ReportsView({ eleves, suivis, loading }: ReportsViewProps) {
  const today = getTodayIsoDate();
  const [period, setPeriod] = useState<PeriodPreset>('all');
  const [customStart, setCustomStart] = useState(() => getIsoDaysAgo(30));
  const [customEnd, setCustomEnd] = useState(today);
  const [classeFilter, setClasseFilter] = useState<ClasseCode | 'Toutes'>(
    'Toutes'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<StudentSortKey>('incidents_desc');
  const [onlyWithIncidents, setOnlyWithIncidents] = useState(false);

  const dateBounds = useMemo(() => {
    if (period === 'today') return { start: today, end: today };
    if (period === '7d') return { start: getIsoDaysAgo(6), end: today };
    if (period === '30d') return { start: getIsoDaysAgo(29), end: today };
    if (period === 'custom') return { start: customStart, end: customEnd };
    return { start: '', end: '' };
  }, [period, today, customStart, customEnd]);

  const filteredSuivisByDate = useMemo(() => {
    return suivis.filter((s) => {
      if (dateBounds.start && s.date < dateBounds.start) return false;
      if (dateBounds.end && s.date > dateBounds.end) return false;
      return true;
    });
  }, [suivis, dateBounds]);

  const activeEleves = useMemo(
    () => eleves.filter((e) => e.statut === 'actif'),
    [eleves]
  );

  // Per-class aggregation across all 11 classes
  const classStatsList: ClassStats[] = useMemo(() => {
    return CLASSES_LIST.map((classe) => {
      const classEleves = activeEleves.filter((e) => e.classe === classe);
      const classLogs = filteredSuivisByDate.filter((s) => s.classe === classe);

      let presents = 0;
      let absences = 0;
      let absencesNonJustifiees = 0;
      let retards = 0;
      let retardMinutes = 0;
      let departsAnticipes = 0;

      classLogs.forEach((s) => {
        if (s.type === 'present') presents += 1;
        else if (s.type === 'absent') {
          absences += 1;
          if (!s.justifie) absencesNonJustifiees += 1;
        } else if (s.type === 'retard') {
          retards += 1;
          retardMinutes += s.dureeMinutes || 0;
        } else if (s.type === 'depart_anticipe') {
          departsAnticipes += 1;
        }
      });

      const totalIncidents = absences + retards + departsAnticipes;
      const totalObservations = presents + totalIncidents;
      const tauxAssiduite =
        totalObservations > 0
          ? Math.round((presents / totalObservations) * 1000) / 10
          : null;

      return {
        classe,
        effectifActif: classEleves.length,
        presents,
        absences,
        absencesNonJustifiees,
        retards,
        retardMinutes,
        departsAnticipes,
        totalIncidents,
        tauxAssiduite,
      };
    });
  }, [activeEleves, filteredSuivisByDate]);

  const schoolTotals = useMemo(() => {
    const totals = classStatsList.reduce(
      (acc, row) => ({
        effectifActif: acc.effectifActif + row.effectifActif,
        presents: acc.presents + row.presents,
        absences: acc.absences + row.absences,
        absencesNonJustifiees:
          acc.absencesNonJustifiees + row.absencesNonJustifiees,
        retards: acc.retards + row.retards,
        retardMinutes: acc.retardMinutes + row.retardMinutes,
        departsAnticipes: acc.departsAnticipes + row.departsAnticipes,
        totalIncidents: acc.totalIncidents + row.totalIncidents,
      }),
      {
        effectifActif: 0,
        presents: 0,
        absences: 0,
        absencesNonJustifiees: 0,
        retards: 0,
        retardMinutes: 0,
        departsAnticipes: 0,
        totalIncidents: 0,
      }
    );
    const totalObs = totals.presents + totals.totalIncidents;
    const tauxAssiduite =
      totalObs > 0 ? Math.round((totals.presents / totalObs) * 1000) / 10 : null;
    return { ...totals, tauxAssiduite };
  }, [classStatsList]);

  // Per-student aggregation
  const studentStatsList: StudentStats[] = useMemo(() => {
    const logsByEleve = new Map<string, Suivi[]>();
    filteredSuivisByDate.forEach((s) => {
      const list = logsByEleve.get(s.eleveId) || [];
      list.push(s);
      logsByEleve.set(s.eleveId, list);
    });

    const q = searchQuery.trim().toLowerCase();

    const rows: StudentStats[] = activeEleves
      .filter((e) => {
        if (classeFilter !== 'Toutes' && e.classe !== classeFilter) return false;
        if (!q) return true;
        return (
          e.nom.toLowerCase().includes(q) ||
          e.prenom.toLowerCase().includes(q) ||
          e.matricule.toLowerCase().includes(q)
        );
      })
      .map((eleve) => {
        const logs = logsByEleve.get(eleve.id) || [];
        let presents = 0;
        let absences = 0;
        let absencesJustifiees = 0;
        let absencesNonJustifiees = 0;
        let retards = 0;
        let retardMinutes = 0;
        let departsAnticipes = 0;
        let justifEnAttente = 0;
        let justifValidees = 0;

        logs.forEach((s) => {
          if (s.type === 'present') {
            presents += 1;
            return;
          }
          if (s.type === 'absent') {
            absences += 1;
            if (s.justifie) absencesJustifiees += 1;
            else absencesNonJustifiees += 1;
          } else if (s.type === 'retard') {
            retards += 1;
            retardMinutes += s.dureeMinutes || 0;
          } else if (s.type === 'depart_anticipe') {
            departsAnticipes += 1;
          }

          if (s.statutJustification === 'en_attente') justifEnAttente += 1;
          if (s.statutJustification === 'valide') justifValidees += 1;
        });

        const totalIncidents = absences + retards + departsAnticipes;

        return {
          eleve,
          presents,
          absences,
          absencesJustifiees,
          absencesNonJustifiees,
          retards,
          retardMinutes,
          departsAnticipes,
          totalIncidents,
          justifEnAttente,
          justifValidees,
        };
      })
      .filter((row) => (onlyWithIncidents ? row.totalIncidents > 0 : true));

    rows.sort((a, b) => {
      if (sortKey === 'incidents_desc') {
        if (b.totalIncidents !== a.totalIncidents)
          return b.totalIncidents - a.totalIncidents;
      } else if (sortKey === 'absences_desc') {
        if (b.absences !== a.absences) return b.absences - a.absences;
      } else if (sortKey === 'retards_desc') {
        if (b.retards !== a.retards) return b.retards - a.retards;
      } else if (sortKey === 'departs_desc') {
        if (b.departsAnticipes !== a.departsAnticipes)
          return b.departsAnticipes - a.departsAnticipes;
      }
      const nomCmp = a.eleve.nom.localeCompare(b.eleve.nom, 'fr');
      if (nomCmp !== 0) return nomCmp;
      return a.eleve.prenom.localeCompare(b.eleve.prenom, 'fr');
    });

    return rows;
  }, [
    activeEleves,
    filteredSuivisByDate,
    classeFilter,
    searchQuery,
    onlyWithIncidents,
    sortKey,
  ]);

  const exportClassesCsv = () => {
    const headers = [
      'Classe',
      'Effectif actif',
      'Absences',
      'Absences non justifiées',
      'Retards',
      'Cumul retards (min)',
      'Départs anticipés (Autres)',
      'Total incidents',
      'Présences saisies',
      'Taux assiduité (%)',
    ];
    const rows = classStatsList.map((c) => [
      c.classe,
      String(c.effectifActif),
      String(c.absences),
      String(c.absencesNonJustifiees),
      String(c.retards),
      String(c.retardMinutes),
      String(c.departsAnticipes),
      String(c.totalIncidents),
      String(c.presents),
      c.tauxAssiduite !== null ? String(c.tauxAssiduite) : '',
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tarbiya-esselima-rapport-classes.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportStudentsCsv = () => {
    const headers = [
      'Matricule',
      'Nom',
      'Prénom',
      'Classe',
      'Absences',
      'Absences justifiées',
      'Absences non justifiées',
      'Retards',
      'Cumul retards (min)',
      'Départs anticipés (Autres)',
      'Présences',
      'Total incidents',
    ];
    const rows = studentStatsList.map((s) => [
      s.eleve.matricule,
      s.eleve.nom,
      s.eleve.prenom,
      s.eleve.classe,
      String(s.absences),
      String(s.absencesJustifiees),
      String(s.absencesNonJustifiees),
      String(s.retards),
      String(s.retardMinutes),
      String(s.departsAnticipes),
      String(s.presents),
      String(s.totalIncidents),
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tarbiya-esselima-rapport-eleves-${classeFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxClassIncidents = Math.max(
    1,
    ...classStatsList.map((c) => c.totalIncidents)
  );

  return (
    <div className="space-y-6">
      {/* Header & Period Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-800 mb-1">
              <BarChart3 className="w-5 h-5" />
              <h1 className="font-display text-xl font-semibold text-slate-900">
                Rapports par classe et par élève
              </h1>
            </div>
            <p className="text-sm text-slate-500">
              Analyse des absences, retards et départs anticipés sur toutes les
              classes (1AF–6AF, 1AS–4AS et 5D).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'Tout' },
                  { id: 'today', label: "Aujourd'hui" },
                  { id: '7d', label: '7 jours' },
                  { id: '30d', label: '30 jours' },
                  { id: 'custom', label: 'Personnalisé' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    period === p.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-200 text-sm">
            <label className="flex items-center gap-2 text-slate-600">
              <span>Du</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-3 py-1.5 font-mono text-sm border border-slate-300 rounded-lg bg-white"
              />
            </label>
            <label className="flex items-center gap-2 text-slate-600">
              <span>au</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-3 py-1.5 font-mono text-sm border border-slate-300 rounded-lg bg-white"
              />
            </label>
          </div>
        )}
      </div>

      {/* 4-Column School Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Absences</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-red-700 mt-1">
            {schoolTotals.absences}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            dont {schoolTotals.absencesNonJustifiees} non justifiée
            {schoolTotals.absencesNonJustifiees > 1 ? 's' : ''}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Retards</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-amber-700 mt-1">
            {schoolTotals.retards}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {schoolTotals.retardMinutes} min cumulées
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">
            Départs anticipés (Autres)
          </div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-sky-700 mt-1">
            {schoolTotals.departsAnticipes}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Total incidents : {schoolTotals.totalIncidents}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Taux d'assiduité</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-emerald-800 mt-1">
            {schoolTotals.tauxAssiduite !== null
              ? `${schoolTotals.tauxAssiduite} %`
              : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {schoolTotals.effectifActif} élève
            {schoolTotals.effectifActif > 1 ? 's' : ''} actif
            {schoolTotals.effectifActif > 1 ? 's' : ''}
          </div>
        </div>
      </div>

      {/* Section 1: Rapport par Classe */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Rapport par classe
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cliquez sur une classe pour filtrer le détail par élève
              ci-dessous.
            </p>
          </div>
          <button
            type="button"
            onClick={exportClassesCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exporter CSV (Classes)
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Classe</th>
                  <th className="py-3 px-4 text-right">Élèves</th>
                  <th className="py-3 px-4 text-right">Absences</th>
                  <th className="py-3 px-4 text-right">Retards</th>
                  <th className="py-3 px-4 text-right">Départs ant.</th>
                  <th className="py-3 px-4 text-right">Total incidents</th>
                  <th className="py-3 px-4 w-36">Répartition</th>
                  <th className="py-3 px-4 text-right">Présences</th>
                  <th className="py-3 px-4 text-right">Assiduité</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {classStatsList.map((row) => {
                  const isSelected = classeFilter === row.classe;
                  const barPct = Math.round(
                    (row.totalIncidents / maxClassIncidents) * 100
                  );
                  return (
                    <tr
                      key={row.classe}
                      onClick={() =>
                        setClasseFilter(isSelected ? 'Toutes' : row.classe)
                      }
                      className={`transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-900/5'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-emerald-900 whitespace-nowrap">
                        {row.classe}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.effectifActif}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <span
                          className={
                            row.absences > 0
                              ? 'text-red-700 font-semibold'
                              : 'text-slate-400'
                          }
                        >
                          {row.absences}
                        </span>
                        {row.absencesNonJustifiees > 0 && (
                          <span className="block text-[11px] text-slate-500">
                            {row.absencesNonJustifiees} non just.
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <span
                          className={
                            row.retards > 0
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-400'
                          }
                        >
                          {row.retards}
                        </span>
                        {row.retardMinutes > 0 && (
                          <span className="block text-[11px] text-slate-500">
                            {row.retardMinutes} min
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <span
                          className={
                            row.departsAnticipes > 0
                              ? 'text-sky-700 font-semibold'
                              : 'text-slate-400'
                          }
                        >
                          {row.departsAnticipes}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {row.totalIncidents}
                      </td>
                      <td className="py-3 px-4">
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-700 rounded-full"
                            style={{ width: `${row.totalIncidents > 0 ? Math.max(8, barPct) : 0}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                        {row.presents}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.tauxAssiduite !== null
                          ? `${row.tauxAssiduite} %`
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-sm">
                  <td className="py-3 px-4 text-slate-900">Total École</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                    {schoolTotals.effectifActif}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700">
                    {schoolTotals.absences}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                    {schoolTotals.retards}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-700">
                    {schoolTotals.departsAnticipes}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                    {schoolTotals.totalIncidents}
                  </td>
                  <td className="py-3 px-4" />
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-800">
                    {schoolTotals.presents}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                    {schoolTotals.tauxAssiduite !== null
                      ? `${schoolTotals.tauxAssiduite} %`
                      : '—'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Section 2: Rapport détaillé par Élève */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Rapport détaillé par élève
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {studentStatsList.length} élève
                {studentStatsList.length > 1 ? 's' : ''} affiché
                {studentStatsList.length > 1 ? 's' : ''}
                {classeFilter !== 'Toutes' ? ` · Classe ${classeFilter}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={exportStudentsCsv}
              disabled={studentStatsList.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exporter CSV (Élèves)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nom, prénom ou matricule..."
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
              <option value="Toutes">Toutes les classes (11)</option>
              {CLASSES_LIST.map((c) => (
                <option key={c} value={c}>
                  Classe {c}
                </option>
              ))}
            </select>

            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as StudentSortKey)}
              aria-label="Trier les élèves"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
            >
              <option value="incidents_desc">Trier : Total incidents</option>
              <option value="absences_desc">Trier : Plus d'absences</option>
              <option value="retards_desc">Trier : Plus de retards</option>
              <option value="departs_desc">Trier : Départs anticipés</option>
              <option value="nom_asc">Trier : Nom (A–Z)</option>
            </select>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 px-3 py-2 border border-slate-200 rounded-lg cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyWithIncidents}
                onChange={(e) => setOnlyWithIncidents(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-800 focus:ring-emerald-700"
              />
              <span>Uniquement avec incidents</span>
            </label>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : studentStatsList.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Aucun élève ne correspond aux filtres sélectionnés pour cette
            période.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Élève</th>
                  <th className="py-3 px-4">Classe</th>
                  <th className="py-3 px-4 text-right">Absences</th>
                  <th className="py-3 px-4 text-right">Retards</th>
                  <th className="py-3 px-4 text-right">Départs ant.</th>
                  <th className="py-3 px-4 text-right">Total incidents</th>
                  <th className="py-3 px-4 text-right">Présences</th>
                  <th className="py-3 px-4">Justifications</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {studentStatsList.map((row) => (
                  <tr
                    key={row.eleve.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {row.eleve.nom} {row.eleve.prenom}
                      </div>
                      <div className="text-xs font-mono text-slate-500 tabular-nums">
                        {row.eleve.matricule}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-emerald-900 whitespace-nowrap">
                      {row.eleve.classe}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <span
                        className={
                          row.absences > 0
                            ? 'text-red-700 font-semibold'
                            : 'text-slate-400'
                        }
                      >
                        {row.absences}
                      </span>
                      {row.absences > 0 && (
                        <span className="block text-[11px] text-slate-500">
                          {row.absencesJustifiees} J · {row.absencesNonJustifiees}{' '}
                          NJ
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <span
                        className={
                          row.retards > 0
                            ? 'text-amber-700 font-semibold'
                            : 'text-slate-400'
                        }
                      >
                        {row.retards}
                      </span>
                      {row.retardMinutes > 0 && (
                        <span className="block text-[11px] text-slate-500">
                          {row.retardMinutes} min
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <span
                        className={
                          row.departsAnticipes > 0
                            ? 'text-sky-700 font-semibold'
                            : 'text-slate-400'
                        }
                      >
                        {row.departsAnticipes}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {row.totalIncidents}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {row.presents}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {row.totalIncidents === 0 ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <span>
                          {row.justifValidees} validée
                          {row.justifValidees > 1 ? 's' : ''}
                          {row.justifEnAttente > 0 && (
                            <span className="text-amber-700 font-medium">
                              {' '}
                              · {row.justifEnAttente} en attente
                            </span>
                          )}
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
    </div>
  );
}
