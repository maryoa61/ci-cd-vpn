import React, { useState } from "react";
import { CodeFile, GeneratedWorkflow, WorkflowOptions } from "../types";
import { 
  Settings, 
  Cpu, 
  GitBranch, 
  Lock, 
  FileCode, 
  Check, 
  Copy, 
  Loader2, 
  BookOpen, 
  Sparkles,
  Info,
  BellRing,
  HelpCircle
} from "lucide-react";

interface WorkflowGeneratorProps {
  files: CodeFile[];
  workflowResult: GeneratedWorkflow | null;
  setWorkflowResult: (result: GeneratedWorkflow | null) => void;
}

export const WorkflowGenerator: React.FC<WorkflowGeneratorProps> = ({
  files,
  workflowResult,
  setWorkflowResult,
}) => {
  const [options, setOptions] = useState<WorkflowOptions>({
    jdkVersion: "17",
    ndkVersion: "26.1.10909125",
    cmakeVersion: "3.22.1",
    gradleVersion: "8.14",
    signingEnabled: true,
    splitApks: false,
    buildType: "release",
    publishRelease: true,
    releaseTrigger: "tag",
    compileVpnBinaries: false,
    vpnBinaryType: "wireguard",
    slackNotification: false,
    telegramNotification: false,
  });

  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      // Pass the code files as context to assist in customizing step-by-step builds
      const response = await fetch("/api/generate-workflow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ options, files }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "خطا در تولید پایپلاین GitHub Actions");
      }

      const data = await response.json();
      setWorkflowResult(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "خطایی در برقراری ارتباط با سرور رخ داده است.");
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyCode = () => {
    if (!workflowResult) return;
    navigator.clipboard.writeText(workflowResult.workflowYaml);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" dir="rtl">
      {/* Right Column: CI/CD configuration dashboard */}
      <div className="lg:col-span-4 space-y-4">
        <div className="bg-[#18181c] border border-zinc-800 rounded-xl p-5 shadow-xl">
          <div className="flex items-center gap-2 pb-4 mb-4 border-b border-zinc-800">
            <Settings className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-zinc-100">تنظیمات بیلد اندروید</h3>
          </div>

          <div className="space-y-4 text-right">
            {/* JDK Version Selection */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">نسخه کیت توسعه جاوا (JDK)</label>
              <select
                value={options.jdkVersion}
                onChange={(e) => setOptions({ ...options, jdkVersion: e.target.value as "17" | "21" })}
                className="w-full bg-[#121214] border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-300 focus:outline-none focus:border-emerald-500 font-sans"
              >
                <option value="17">Java 17 (پیش‌فرض مدرن)</option>
                <option value="21">Java 21 (نسخه‌های نوین اندروید)</option>
              </select>
            </div>

            {/* Gradle Wrapper Version */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">نسخه Gradle</label>
              <input
                type="text"
                value={options.gradleVersion}
                onChange={(e) => setOptions({ ...options, gradleVersion: e.target.value })}
                className="w-full bg-[#121214] border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-300 focus:outline-none focus:border-emerald-500 font-mono text-left"
                placeholder="8.4"
                style={{ direction: "ltr" }}
              />
            </div>

            {/* NDK Compilation Options */}
            <div className="border-t border-zinc-800/60 pt-3">
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">تطبیق بیلد Native (NDK)</label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="block text-[10px] text-zinc-500 mb-1">نسخه NDK</span>
                  <select
                    value={options.ndkVersion}
                    onChange={(e) => setOptions({ ...options, ndkVersion: e.target.value })}
                    className="w-full bg-[#121214] border border-zinc-700 rounded-md px-2 py-1.5 text-xs text-zinc-300 focus:outline-none font-mono"
                  >
                    <option value="26.1.10909125">26.1.10909125</option>
                    <option value="25.2.9519653">25.2.9519653</option>
                    <option value="None">بدون نیاز (Pure Java)</option>
                  </select>
                </div>
                <div>
                  <span className="block text-[10px] text-zinc-500 mb-1">نسخه CMake</span>
                  <select
                    value={options.cmakeVersion}
                    onChange={(e) => setOptions({ ...options, cmakeVersion: e.target.value })}
                    className="w-full bg-[#121214] border border-zinc-700 rounded-md px-2 py-1.5 text-xs text-zinc-300 focus:outline-none font-mono"
                  >
                    <option value="3.22.1">3.22.1</option>
                    <option value="3.18.1">3.18.1</option>
                    <option value="None">غیر فعال</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Build Type Configuration */}
            <div className="border-t border-zinc-800/60 pt-3">
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5">نوع خروجی (Build Type)</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOptions({ ...options, buildType: "release" })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    options.buildType === "release"
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                      : "bg-[#121214] text-zinc-400 border-zinc-800 hover:text-zinc-200"
                  }`}
                >
                  نسخه انتشار (Release)
                </button>
                <button
                  type="button"
                  onClick={() => setOptions({ ...options, buildType: "debug" })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    options.buildType === "debug"
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                      : "bg-[#121214] text-zinc-400 border-zinc-800 hover:text-zinc-200"
                  }`}
                >
                  نسخه دیباگ (Debug)
                </button>
              </div>
            </div>

            {/* Advanced Flags Checkboxes */}
            <div className="border-t border-zinc-800/60 pt-3 space-y-2.5">
              <label className="block text-xs font-semibold text-zinc-400 mb-1">تنظیمات پیشرفته پایپلاین</label>
              
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={options.signingEnabled}
                  onChange={(e) => setOptions({ ...options, signingEnabled: e.target.checked })}
                  className="rounded bg-[#121214] border-zinc-700 text-emerald-500 focus:ring-0"
                />
                <span className="text-xs text-zinc-300">امضای خودکار فایل APK با Keystore</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={options.splitApks}
                  onChange={(e) => setOptions({ ...options, splitApks: e.target.checked })}
                  className="rounded bg-[#121214] border-zinc-700 text-emerald-500 focus:ring-0"
                />
                <span className="text-xs text-zinc-300">بیلد مجزای هر معماری (Split APKs)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={options.compileVpnBinaries}
                  onChange={(e) => setOptions({ ...options, compileVpnBinaries: e.target.checked })}
                  className="rounded bg-[#121214] border-zinc-700 text-emerald-500 focus:ring-0"
                />
                <span className="text-xs text-zinc-300">کامپایل خودکار باینری‌های هسته VPN</span>
              </label>

              {options.compileVpnBinaries && (
                <div className="pl-6 bg-zinc-900/50 p-2.5 rounded-lg border border-zinc-800 mt-1">
                  <span className="block text-[10px] text-zinc-400 mb-1">نوع پروتکل هسته:</span>
                  <select
                    value={options.vpnBinaryType}
                    onChange={(e) => setOptions({ ...options, vpnBinaryType: e.target.value as any })}
                    className="w-full bg-[#121214] border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-300 focus:outline-none font-sans"
                  >
                    <option value="wireguard">WireGuard (wireguard-go)</option>
                    <option value="openvpn">OpenVPN Core (libovpn)</option>
                    <option value="v2ray">V2Ray / Xray Native</option>
                    <option value="shadowsocks">Shadowsocks-libev</option>
                    <option value="generic">پروتکل عمومی و سفارشی</option>
                  </select>
                </div>
              )}
            </div>

            {/* Releases and Notification integrations */}
            <div className="border-t border-zinc-800/60 pt-3 space-y-2.5">
              <label className="block text-xs font-semibold text-zinc-400 mb-1">سیستم انتشار و اطلاعیه</label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={options.publishRelease}
                  onChange={(e) => setOptions({ ...options, publishRelease: e.target.checked })}
                  className="rounded bg-[#121214] border-zinc-700 text-emerald-500 focus:ring-0"
                />
                <span className="text-xs text-zinc-300">انتشار و آپلود خودکار در گیت‌هاب</span>
              </label>

              {options.publishRelease && (
                <div className="bg-zinc-900/50 p-2.5 rounded-lg border border-zinc-800 mt-1 space-y-1">
                  <span className="block text-[10px] text-zinc-400">رویداد ماشه (Release Trigger):</span>
                  <select
                    value={options.releaseTrigger}
                    onChange={(e) => setOptions({ ...options, releaseTrigger: e.target.value as any })}
                    className="w-full bg-[#121214] border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-300 focus:outline-none"
                  >
                    <option value="tag">ایجاد Tag جدید در گیت‌هاب (پیشنهادی)</option>
                    <option value="push">Push به شاخه اصلی (Main/Master)</option>
                    <option value="manual">فقط به صورت دستی (Workflow Dispatch)</option>
                  </select>
                </div>
              )}

              {/* Chat channel notification hooks */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={options.telegramNotification}
                    onChange={(e) => setOptions({ ...options, telegramNotification: e.target.checked })}
                    className="rounded bg-[#121214] border-zinc-700 text-emerald-500 focus:ring-0"
                  />
                  <span className="text-xs text-zinc-400">اطلاع‌رسانی تلگرام</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={options.slackNotification}
                    onChange={(e) => setOptions({ ...options, slackNotification: e.target.checked })}
                    className="rounded bg-[#121214] border-zinc-700 text-emerald-500 focus:ring-0"
                  />
                  <span className="text-xs text-zinc-400">اطلاع‌رسانی Slack</span>
                </label>
              </div>
            </div>

            {/* Trigger Button */}
            <button
              onClick={handleGenerate}
              disabled={generating}
              className="w-full mt-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-bold text-sm rounded-lg transition-all shadow-lg shadow-emerald-500/10 flex items-center justify-center gap-2 cursor-pointer"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-zinc-500" />
                  در حال کانفیگ و نگارش پایپلاین...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  ساخت فایل پایپلاین CI/CD
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-red-950/20 border border-red-900/50 rounded-xl text-red-400 text-xs flex items-start gap-2">
            <Info className="w-5 h-5 flex-shrink-0" />
            <div>
              <p className="font-semibold">بروز خطا در ساخت پایپلاین:</p>
              <p className="text-zinc-400 mt-1">{error}</p>
            </div>
          </div>
        )}
      </div>

      {/* Left Column: Output code block and interactive documentation */}
      <div className="lg:col-span-8 flex flex-col space-y-4">
        {!workflowResult && !generating && (
          <div className="bg-[#18181c] border border-zinc-800 rounded-xl p-6 shadow-xl flex-1 flex flex-col items-center justify-center text-center min-h-[500px]">
            <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4">
              <GitBranch className="w-8 h-8 text-zinc-600" />
            </div>
            <h4 className="text-zinc-300 font-semibold mb-2">هنوز فایلی تولید نشده است</h4>
            <p className="text-zinc-500 text-sm leading-6 max-w-sm">
              پارامترهای مورد نیاز بیلد اندروید را در فرم مجاور انتخاب نمایید و بر روی دکمه <strong className="text-emerald-400">ساخت فایل پایپلاین CI/CD</strong> کلیک کنید تا فایل کامل <code className="text-zinc-300">android.yml</code> تولید گردد.
            </p>
          </div>
        )}

        {generating && (
          <div className="bg-[#18181c] border border-zinc-800 rounded-xl p-6 shadow-xl flex-1 flex flex-col items-center justify-center text-center min-h-[500px]">
            <Loader2 className="w-12 h-12 animate-spin text-emerald-400 mb-4" />
            <h4 className="text-zinc-300 font-semibold mb-2">در حال تولید پایپلاین گیت‌هاب اکشنز...</h4>
            <p className="text-zinc-500 text-sm leading-6 max-w-sm animate-pulse">
              هوش مصنوعی در حال ادغام متغیرهای بیلد، تنظیم کش گریدل، پیاده‌سازی امضاکننده‌های باینری اندروید و گنجاندن کدهای تلگرام/Slack برای اطلاع‌رسانی است.
            </p>
          </div>
        )}

        {workflowResult && !generating && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 flex-1 min-h-[500px]">
            {/* YAML Code Output Container */}
            <div className="xl:col-span-7 bg-[#18181c] border border-zinc-800 rounded-xl overflow-hidden shadow-xl flex flex-col">
              <div className="bg-[#1f1f23] px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-mono text-zinc-300">.github/workflows/android.yml</span>
                </div>
                <button
                  onClick={handleCopyCode}
                  className="px-2.5 py-1 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded border border-zinc-700 transition-all flex items-center gap-1 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> کپی شد
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> کپی کردن کد
                    </>
                  )}
                </button>
              </div>
              <pre className="flex-1 bg-[#121214] p-4 font-mono text-xs text-emerald-300 leading-5 overflow-y-auto max-h-[520px] text-left" style={{ direction: "ltr" }}>
                {workflowResult.workflowYaml}
              </pre>
            </div>

            {/* Farsi Instructions & Secrets Guide */}
            <div className="xl:col-span-5 bg-[#18181c] border border-zinc-800 rounded-xl p-4 overflow-y-auto max-h-[570px] space-y-4">
              <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 mb-1">
                <BookOpen className="w-4.5 h-4.5 text-emerald-400" />
                <h4 className="font-bold text-sm text-zinc-100">راهنمای راه‌اندازی و کانفیگ مخزن</h4>
              </div>

              {/* Secrets Section */}
              <div className="space-y-2">
                <h5 className="text-xs font-bold text-zinc-400 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-500" /> متغیرهای مخزن (Repository Secrets)
                </h5>
                <p className="text-[11px] text-zinc-500 leading-5">
                  برای کارکرد صحیح پایپلاین به خصوص امضای امن فایل APK، متغیرهای امنیتی زیر را در تب <strong className="text-zinc-300">Settings &gt; Secrets and variables &gt; Actions &gt; New repository secret</strong> در گیت‌هاب ثبت کنید:
                </p>

                <div className="space-y-2 pt-1">
                  {workflowResult.secretsNeeded.map((sec, idx) => (
                    <div key={idx} className="bg-zinc-900/60 border border-zinc-800 p-2.5 rounded-lg text-right">
                      <code className="text-xs font-mono text-amber-400 bg-amber-950/20 px-1 py-0.5 rounded border border-amber-900/30 font-bold block mb-1 w-max" style={{ direction: "ltr" }}>
                        {sec.name}
                      </code>
                      <p className="text-xs text-zinc-300 leading-5">{sec.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Guide Content block */}
              <div className="space-y-2 border-t border-zinc-800 pt-3">
                <h5 className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-emerald-400" /> توضیحات و نحوه استفاده
                </h5>
                <div className="text-zinc-300 text-xs leading-6 space-y-3 whitespace-pre-line text-right">
                  {workflowResult.explanation}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
