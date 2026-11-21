import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
    isQuotaError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    const raw = error.message || 'Une erreur inattendue est survenue.';
    const isQuota =
      raw.includes('Quota exceeded') ||
      raw.includes('Free daily read units per project');
    let friendly = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; path?: string; operationType?: string };
      if (parsed && parsed.error) {
        friendly = `${parsed.error}${parsed.path ? ` (collection : ${parsed.path})` : ''}`;
      }
    } catch {
      // Keep original message
    }
    return {
      hasError: true,
      errorMessage: friendly,
      isQuotaError: isQuota,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '', isQuotaError: false });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

      return (
        <div className="min-h-screen bg-[#F8FAF9] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
            <div className="flex items-center gap-3 text-red-700 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-semibold text-slate-900">
                {this.state.isQuotaError
                  ? 'Quota Firestore temporairement atteint'
                  : 'Interruption de session'}
              </h1>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              {this.state.isQuotaError
                ? "La limite quotidienne gratuite de lectures Firestore a été atteinte. Le quota sera réinitialisé demain, ou vous pouvez consulter les limites du plan Spark (Enterprise Edition)."
                : "Une erreur d'accès aux données s'est produite. Vérifiez vos permissions ou rechargez l'application."}
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs font-mono text-slate-700 break-words mb-6">
              {this.state.errorMessage}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Recharger l'application
              </button>
              {this.state.isQuotaError && (
                <a
                  href={upgradeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Console Firebase
                </a>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
