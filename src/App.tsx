import { useState } from "react";
import { CodeFile, CodeReviewResult, GeneratedWorkflow } from "./types";
import { VPN_EXAMPLES } from "./vpnExamples";
import { CodeAnalyzer } from "./components/CodeAnalyzer";
import { WorkflowGenerator } from "./components/WorkflowGenerator";
import { Documentation } from "./components/Documentation";
import { 
  ShieldCheck, 
  GitFork, 
  Settings, 
  BookOpen, 
  Terminal, 
  FileCheck, 
  ArrowLeftRight,
  Globe,
  Cpu
} from "lucide-react";

export default function App() {
  const [activeTab, setActiveTab] = useState<"analyzer" | "workflow" | "docs">("analyzer");
  const [files, setFiles] = useState<CodeFile[]>(VPN_EXAMPLES);
  const [activeFileId, setActiveFileId] = useState<string>("vpn-service");
  const [reviewResult, setReviewResult] = useState<CodeReviewResult | null>(null);
  const [workflowResult, setWorkflowResult] = useState<GeneratedWorkflow | null>(null);

  return (
    <div className="min-h-screen bg-[#0d0d0f] text-zinc-100 flex flex-col font-sans" style={{ colorScheme: "dark" }}>
      {/* Dynamic Grid Background Accent */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:14px_24px] pointer-events-none" />

      {/* Primary Header */}
      <header className="relative bg-[#141416]/90 backdrop-blur-md border-b border-zinc-800/80 px-6 py-4 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Logo / Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 flex items-center justify-center shadow-lg shadow-emerald-500/5">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
            </div>
            <div className="text-right md:text-left">
              <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-zinc-100 to-zinc-400 bg-clip-text text-transparent flex items-center gap-2">
                کانفیگوراتور و آنالیزور VPN اندروید
              </h1>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                تخصصی‌ترین دستیار پیکربندی بیلد اندروید جهت انتشار و بیلد خودکار با گیت‌هاب اکشنز (Bilingual Farsi/English)
              </p>
            </div>
          </div>

          {/* Quick Metrics Cards */}
          <div className="flex items-center gap-4 text-xs">
            <div className="px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg flex items-center gap-2">
              <FileCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-zinc-500">فایل‌های فعال:</span>
              <span className="font-mono text-emerald-400 font-bold">{files.length}</span>
            </div>
            <div className="px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg flex items-center gap-2">
              <Cpu className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-zinc-500">موتور تحلیل:</span>
              <span className="text-zinc-300 font-bold">Gemini 3.5 Flash</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative max-w-7xl w-full mx-auto p-4 md:p-6 flex-1 flex flex-col space-y-6">
        {/* Navigation Tabs */}
        <div className="flex justify-center" dir="rtl">
          <div className="bg-[#141416] border border-zinc-800 p-1 rounded-xl flex gap-1 shadow-inner">
            <button
              onClick={() => setActiveTab("analyzer")}
              className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "analyzer"
                  ? "bg-zinc-800 text-emerald-400 shadow-md border border-zinc-700/50"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Terminal className="w-4 h-4" />
              بررسی‌کننده کدهای VPN
            </button>
            <button
              onClick={() => setActiveTab("workflow")}
              className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "workflow"
                  ? "bg-zinc-800 text-emerald-400 shadow-md border border-zinc-700/50"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Settings className="w-4 h-4" />
              پیکربندی گیت‌هاب اکشنز
            </button>
            <button
              onClick={() => setActiveTab("docs")}
              className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "docs"
                  ? "bg-zinc-800 text-emerald-400 shadow-md border border-zinc-700/50"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <BookOpen className="w-4 h-4" />
              راهنمای راه‌اندازی و کلیدها
            </button>
          </div>
        </div>

        {/* Dynamic Tab View Content */}
        <div className="flex-1">
          {activeTab === "analyzer" && (
            <CodeAnalyzer
              files={files}
              setFiles={setFiles}
              activeFileId={activeFileId}
              setActiveFileId={setActiveFileId}
              reviewResult={reviewResult}
              setReviewResult={setReviewResult}
            />
          )}

          {activeTab === "workflow" && (
            <WorkflowGenerator
              files={files}
              workflowResult={workflowResult}
              setWorkflowResult={setWorkflowResult}
            />
          )}

          {activeTab === "docs" && <Documentation />}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative bg-[#0d0d0f] border-t border-zinc-800/60 py-6 text-center text-xs text-zinc-500 max-w-7xl w-full mx-auto">
        <p className="font-sans">
          Android VPN GitHub Actions Configurator • Created with absolute accuracy for secure VPN deployments.
        </p>
        <p className="mt-1 font-sans text-[10px] text-zinc-600">
          تمامی تحلیل‌ها و تنظیمات تولید شده مطابق با آخرین تغییرات امنیت سیستم‌عامل اندروید و استانداردهای ساخت امن گیت‌هاب است.
        </p>
      </footer>
    </div>
  );
}
