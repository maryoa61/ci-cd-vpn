import React, { useState } from "react";
import { CodeFile, CodeReviewResult, ReviewIssue } from "../types";
import { VPN_EXAMPLES } from "../vpnExamples";
import { 
  FileCode, 
  Plus, 
  Trash2, 
  Sparkles, 
  CheckCircle, 
  AlertTriangle, 
  Info, 
  Loader2, 
  Copy, 
  Upload, 
  FileText,
  Play
} from "lucide-react";

interface CodeAnalyzerProps {
  files: CodeFile[];
  setFiles: React.Dispatch<React.SetStateAction<CodeFile[]>>;
  activeFileId: string;
  setActiveFileId: (id: string) => void;
  reviewResult: CodeReviewResult | null;
  setReviewResult: (result: CodeReviewResult | null) => void;
}

export const CodeAnalyzer: React.FC<CodeAnalyzerProps> = ({
  files,
  setFiles,
  activeFileId,
  setActiveFileId,
  reviewResult,
  setReviewResult,
}) => {
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newFileName, setNewFileName] = useState("");
  const [expandedIssue, setExpandedIssue] = useState<string | null>(null);

  const activeFile = files.find((f) => f.id === activeFileId) || files[0];

  const handleContentChange = (newContent: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === activeFileId ? { ...f, content: newContent } : f))
    );
  };

  const handleAddFile = () => {
    if (!newFileName.trim()) return;
    const extension = newFileName.includes(".") ? "" : ".java";
    const nameWithExt = `${newFileName}${extension}`;
    const newId = `file-${Date.now()}`;
    const newFile: CodeFile = {
      id: newId,
      name: nameWithExt,
      content: `// کد جدید برای فایل ${nameWithExt}\n\n`,
    };
    setFiles((prev) => [...prev, newFile]);
    setActiveFileId(newId);
    setNewFileName("");
  };

  const handleDeleteFile = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (files.length <= 1) {
      alert("حداقل باید یک فایل در پروژه وجود داشته باشد.");
      return;
    }
    const index = files.findIndex((f) => f.id === id);
    const newFiles = files.filter((f) => f.id !== id);
    setFiles(newFiles);
    if (activeFileId === id) {
      const nextActiveIndex = index === 0 ? 0 : index - 1;
      setActiveFileId(newFiles[nextActiveIndex].id);
    }
  };

  const handleLoadExample = () => {
    setFiles(VPN_EXAMPLES);
    setActiveFileId(VPN_EXAMPLES[0].id);
    setReviewResult(null);
  };

  const handleClearAll = () => {
    setFiles([
      {
        id: "default",
        name: "MainActivity.java",
        content: `package com.example.androidvpn;\n\nimport android.os.Bundle;\nimport androidx.appcompat.app.AppCompatActivity;\n\npublic class MainActivity extends AppCompatActivity {\n    @Override\n    protected void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n    }\n}`,
      },
    ]);
    setActiveFileId("default");
    setReviewResult(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files;
    if (!uploadedFiles) return;

    Array.from(uploadedFiles).forEach((rawFile) => {
      const file = rawFile as File;
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        const newFile: CodeFile = {
          id: `file-${Date.now()}-${file.name}`,
          name: file.name,
          content: content || "",
        };
        setFiles((prev) => {
          // Prevent duplicates by name
          const filtered = prev.filter((f) => f.name !== file.name);
          return [...filtered, newFile];
        });
        setActiveFileId(newFile.id);
      };
      reader.readAsText(file);
    });
  };

  const triggerAnalysis = async () => {
    setAnalyzing(true);
    setError(null);
    try {
      const response = await fetch("/api/analyze-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ files }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "خطا در آنالیز کدها");
      }

      const data = await response.json();
      setReviewResult(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "خطایی در اتصال به سرور رخ داده است.");
    } finally {
      setAnalyzing(false);
    }
  };

  const getSeverityBadge = (severity: ReviewIssue["severity"]) => {
    switch (severity) {
      case "Critical":
        return (
          <span className="px-2 py-0.5 text-xs font-medium rounded bg-red-950/40 text-red-400 border border-red-900/50 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" /> بحرانی
          </span>
        );
      case "Warning":
        return (
          <span className="px-2 py-0.5 text-xs font-medium rounded bg-amber-950/40 text-amber-400 border border-amber-900/50 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" /> هشدار
          </span>
        );
      case "Optimization":
        return (
          <span className="px-2 py-0.5 text-xs font-medium rounded bg-emerald-950/40 text-emerald-400 border border-emerald-900/50 flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5" /> بهینه‌سازی
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 text-xs font-medium rounded bg-blue-950/40 text-blue-400 border border-blue-900/50 flex items-center gap-1">
            <Info className="w-3.5 h-3.5" /> راهنما
          </span>
        );
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("کپی شد!");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" dir="rtl">
      {/* Right Column: Code files navigator and editor */}
      <div className="lg:col-span-7 flex flex-col space-y-4">
        <div className="bg-[#18181c] border border-zinc-800 rounded-xl overflow-hidden shadow-xl flex flex-col h-[580px]">
          {/* Editor Header */}
          <div className="bg-[#1f1f23] px-4 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileCode className="w-5 h-5 text-emerald-400" />
              <h3 className="text-zinc-200 font-medium font-sans">کدهای پروژه اندروید</h3>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={handleLoadExample}
                className="px-2.5 py-1 text-xs font-medium bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded border border-emerald-500/20 transition-all flex items-center gap-1"
              >
                بارگذاری کدهای نمونه VPN
              </button>
              <button
                onClick={handleClearAll}
                className="px-2.5 py-1 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded border border-zinc-700 transition-all"
              >
                خالی کردن
              </button>
              <label className="cursor-pointer px-2.5 py-1 text-xs font-medium bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 rounded border border-blue-500/20 transition-all flex items-center gap-1">
                <Upload className="w-3 h-3" />
                آپلود فایل‌ها
                <input
                  type="file"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                  accept=".java,.kt,.gradle,.pro,.txt,.xml,.cpp,.h"
                />
              </label>
            </div>
          </div>

          {/* File Tabs */}
          <div className="bg-[#141416] px-3 py-1.5 border-b border-zinc-800 flex items-center gap-1 overflow-x-auto min-h-[44px]">
            {files.map((file) => (
              <div
                key={file.id}
                onClick={() => setActiveFileId(file.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer flex items-center gap-2 border whitespace-nowrap ${
                  activeFileId === file.id
                    ? "bg-[#1f1f23] text-emerald-400 border-zinc-700 shadow-sm"
                    : "text-zinc-400 border-transparent hover:text-zinc-200 hover:bg-zinc-800/40"
                }`}
              >
                <FileText className="w-3.5 h-3.5 text-zinc-500" />
                <span className="font-mono">{file.name}</span>
                <button
                  onClick={(e) => handleDeleteFile(file.id, e)}
                  className="p-0.5 rounded text-zinc-500 hover:text-red-400 hover:bg-zinc-700/50 transition-all"
                  title="حذف فایل"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* Code Editor Body */}
          <div className="flex-1 relative flex">
            {/* Simple Line Numbers */}
            <div className="w-12 bg-[#121214] border-l border-zinc-800 py-4 flex flex-col items-center select-none text-[10px] text-zinc-600 font-mono text-center">
              {Array.from({ length: Math.max(1, (activeFile?.content || "").split("\n").length) }).map((_, i) => (
                <div key={i} className="leading-6 h-6">{i + 1}</div>
              ))}
            </div>
            
            {/* Textarea */}
            <textarea
              value={activeFile?.content || ""}
              onChange={(e) => handleContentChange(e.target.value)}
              placeholder="// کدهای اندروید خود را اینجا بنویسید یا فایل‌ها را آپلود کنید..."
              className="flex-1 bg-transparent p-4 text-zinc-300 font-mono text-sm leading-6 resize-none focus:outline-none overflow-y-auto h-full text-left"
              style={{ direction: "ltr" }}
            />
          </div>

          {/* Editor Footer / Add File Form */}
          <div className="bg-[#1f1f23] px-4 py-3 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="نام فایل جدید (مثلا MyVpn.kt)"
                className="bg-[#121214] border border-zinc-700 rounded px-2.5 py-1.5 text-xs text-zinc-300 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 font-mono"
              />
              <button
                onClick={handleAddFile}
                className="p-1.5 bg-emerald-500 hover:bg-emerald-600 text-black rounded transition-all"
                title="افزودن فایل"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
              </button>
            </div>

            <button
              onClick={triggerAnalysis}
              disabled={analyzing}
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-semibold text-sm transition-all shadow-lg shadow-emerald-500/10 flex items-center gap-2 cursor-pointer"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-zinc-500" />
                  در حال آنالیز کدهای VPN...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  شروع آنالیز تخصصی کدها
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-950/20 border border-red-900/50 rounded-xl text-red-400 text-sm flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <div>
              <p className="font-semibold">بروز خطا:</p>
              <p className="text-zinc-400 mt-1">{error}</p>
            </div>
          </div>
        )}
      </div>

      {/* Left Column: AI Review Results */}
      <div className="lg:col-span-5 flex flex-col space-y-4">
        <div className="bg-[#18181c] border border-zinc-800 rounded-xl p-5 shadow-xl min-h-[580px] flex flex-col">
          <div className="border-b border-zinc-800 pb-4 mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-400" />
              نتایج بررسی تخصصی پروژه
            </h3>
            {reviewResult && (
              <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${
                reviewResult.isVpnProject 
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                  : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
              }`}>
                {reviewResult.isVpnProject ? "پروژه VPN معتبر" : "عدم شناسایی ساختار VPN"}
              </span>
            )}
          </div>

          {!reviewResult && !analyzing && (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4">
                <Sparkles className="w-8 h-8 text-zinc-600" />
              </div>
              <h4 className="text-zinc-300 font-semibold mb-2">هنوز آنالیزی انجام نشده است</h4>
              <p className="text-zinc-500 text-sm leading-6 max-w-sm">
                کدهای اندروید VPN خود را در ادیتور سمت راست بارگذاری یا پیست کنید، سپس بر روی دکمه <strong className="text-emerald-400">شروع آنالیز تخصصی کدها</strong> کلیک کنید تا توسط هوش مصنوعی بررسی شوند.
              </p>
              <button
                onClick={handleLoadExample}
                className="mt-4 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-sm transition-all border border-zinc-700 flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                امتحان با کدهای نمونه VPN آماده
              </button>
            </div>
          )}

          {analyzing && (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <Loader2 className="w-12 h-12 animate-spin text-emerald-400 mb-4" />
              <h4 className="text-zinc-300 font-semibold mb-2">در حال بررسی کدهای پروژه...</h4>
              <p className="text-zinc-500 text-sm leading-6 max-w-sm animate-pulse">
                هوش مصنوعی در حال بازخوانی ساختارهای امنیتی VPN، بررسی مجوزهای اندروید، بهینه‌سازی کدهای NDK و پروکسی‌های تونلینگ است. این کار چند لحظه زمان می‌برد.
              </p>
            </div>
          )}

          {reviewResult && !analyzing && (
            <div className="flex-1 flex flex-col space-y-4 overflow-y-auto max-h-[500px] pr-1">
              {/* Summary Block */}
              <div className="bg-[#1f1f23] border border-zinc-800 rounded-xl p-4">
                <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">خلاصه تحلیل هوش مصنوعی</h4>
                <p className="text-zinc-300 text-sm leading-6">{reviewResult.summary}</p>
              </div>

              {/* Issues Block */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">مشکلات و باگ‌های یافت شده ({reviewResult.issues.length})</h4>
                
                {reviewResult.issues.length === 0 ? (
                  <div className="p-4 bg-emerald-950/20 border border-emerald-900/30 rounded-xl text-emerald-400 text-sm flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 flex-shrink-0" />
                    هیچ مشکل یا آسیب‌پذیری امنیتی بحرانی در کدهای بارگذاری شده یافت نشد!
                  </div>
                ) : (
                  reviewResult.issues.map((issue) => {
                    const isExpanded = expandedIssue === issue.id;
                    return (
                      <div 
                        key={issue.id} 
                        className={`border rounded-xl overflow-hidden transition-all duration-200 ${
                          isExpanded 
                            ? "bg-[#1c1c20] border-zinc-700" 
                            : "bg-[#141416] border-zinc-800 hover:border-zinc-700"
                        }`}
                      >
                        {/* Issue Header */}
                        <div 
                          onClick={() => setExpandedIssue(isExpanded ? null : issue.id)}
                          className="px-4 py-3 flex items-start justify-between gap-3 cursor-pointer select-none"
                        >
                          <div className="flex flex-col gap-1 items-start">
                            <div className="flex items-center gap-2 flex-wrap">
                              {getSeverityBadge(issue.severity)}
                              <span className="font-mono text-[10px] text-zinc-500 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">
                                {issue.fileName}
                              </span>
                            </div>
                            <span className="text-zinc-200 text-sm font-semibold mt-1 text-right">
                              {issue.title}
                            </span>
                          </div>
                          <span className="text-xs text-zinc-500 mt-1">
                            {isExpanded ? "بستن" : "مشاهده جزئیات"}
                          </span>
                        </div>

                        {/* Issue Expanded Details */}
                        {isExpanded && (
                          <div className="px-4 pb-4 pt-2 border-t border-zinc-800/60 text-zinc-300 text-sm leading-6 space-y-3">
                            <div>
                              <p className="text-zinc-400 text-xs font-semibold mb-1">توضیحات مشکل:</p>
                              <p>{issue.description}</p>
                            </div>

                            {issue.snippet && (
                              <div>
                                <p className="text-zinc-400 text-xs font-semibold mb-1">کد مشکل‌دار:</p>
                                <pre className="bg-zinc-950 p-3 rounded-lg text-xs font-mono text-red-300 overflow-x-auto text-left" style={{ direction: "ltr" }}>
                                  {issue.snippet}
                                </pre>
                              </div>
                            )}

                            {issue.fix && (
                              <div className="pt-2">
                                <div className="flex items-center justify-between mb-1">
                                  <p className="text-emerald-400 text-xs font-semibold">پیشنهاد اصلاحی هوش مصنوعی:</p>
                                  <button
                                    onClick={() => copyToClipboard(issue.fix || "")}
                                    className="p-1 text-zinc-500 hover:text-emerald-400 transition-all rounded hover:bg-zinc-800"
                                    title="کپی کردن کد پیشنهادی"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <pre className="bg-zinc-950 p-3 rounded-lg text-xs font-mono text-emerald-300 overflow-x-auto text-left" style={{ direction: "ltr" }}>
                                  {issue.fix}
                                </pre>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Recommendations Block */}
              {reviewResult.recommendations.length > 0 && (
                <div className="bg-[#1f1f23] border border-zinc-800 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">توصیه‌های تکمیلی جهت انتشار و بیلد</h4>
                  <ul className="list-disc list-inside space-y-1.5 text-zinc-300 text-sm leading-6 pr-2">
                    {reviewResult.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
