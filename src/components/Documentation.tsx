import React from "react";
import { 
  Terminal, 
  ShieldCheck, 
  Cpu, 
  HelpCircle, 
  Key, 
  AlertTriangle,
  Github
} from "lucide-react";

export const Documentation: React.FC = () => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-right" dir="rtl">
      {/* Keystore guide card */}
      <div className="lg:col-span-6 space-y-4">
        <div className="bg-[#18181c] border border-zinc-800 rounded-xl p-5 shadow-xl">
          <div className="flex items-center gap-2 pb-4 mb-4 border-b border-zinc-800">
            <Key className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-zinc-100">آموزش گام‌به‌گام ساخت و رمزگذاری Keystore</h3>
          </div>
          
          <p className="text-sm text-zinc-300 leading-6 mb-4">
            یکی از رایج‌ترین اشتباهات برنامه‌نویسان اندروید، قرار دادن فایل فیزیکی <code className="text-emerald-400">.jks</code> یا <code className="text-emerald-400">.keystore</code> مستقیما در مخزن گیت‌هاب است که خطرات امنیتی جدی به دنبال دارد.
            روش صحیح و استاندارد، تبدیل فایل کلید به فرمت <strong className="text-white">Base64</strong> و ذخیره آن در بخش Secrets گیت‌هاب است:
          </p>

          <div className="space-y-4">
            {/* Step 1 */}
            <div>
              <span className="inline-block bg-zinc-800 text-zinc-300 text-xs px-2.5 py-1 rounded font-bold mb-2">مرحله اول: تولید کلید جدید</span>
              <p className="text-xs text-zinc-400 leading-5 mb-2">
                اگر هنوز کلید امضا نساخته‌اید، دستور زیر را در ترمینال سیستم خود اجرا کنید:
              </p>
              <pre className="bg-zinc-950 p-3 rounded-lg text-xs font-mono text-emerald-400 overflow-x-auto text-left" style={{ direction: "ltr" }}>
                keytool -genkey -v -keystore my-release-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias my-key-alias
              </pre>
            </div>

            {/* Step 2 */}
            <div>
              <span className="inline-block bg-zinc-800 text-zinc-300 text-xs px-2.5 py-1 rounded font-bold mb-2">مرحله دوم: تبدیل کلید به متن Base64</span>
              <p className="text-xs text-zinc-400 leading-5 mb-2">
                اکنون با اجرای دستور زیر در ترمینال (لینوکس، مک‌اواس یا Git Bash)، محتوای فایل کلید خود را به رشته متنی Base64 تبدیل کنید:
              </p>
              <pre className="bg-zinc-950 p-3 rounded-lg text-xs font-mono text-emerald-400 overflow-x-auto text-left" style={{ direction: "ltr" }}>
                openssl base64 -in my-release-key.jks -out keystore_base64.txt
              </pre>
            </div>

            {/* Step 3 */}
            <div>
              <span className="inline-block bg-zinc-800 text-zinc-300 text-xs px-2.5 py-1 rounded font-bold mb-2">مرحله سوم: ذخیره در گیت‌هاب</span>
              <p className="text-xs text-zinc-400 leading-5">
                فایل <code className="text-emerald-400">keystore_base64.txt</code> را باز کنید، کل محتوای متنی آن را کپی کنید و در گیت‌هاب تحت عنوان راز <code className="text-amber-400">SIGNING_KEY</code> قرار دهید. پایپلاین ما به صورت پویا این متن را در طول بیلد رمزگشایی کرده و فایل کلید اصلی را بازیابی می‌کند.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#18181c] border border-zinc-800 rounded-xl p-5 shadow-xl">
          <div className="flex items-center gap-2 pb-4 mb-4 border-b border-zinc-800">
            <Github className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-zinc-100">نحوه اجرای فایل پایپلاین در مخزن</h3>
          </div>
          <ol className="list-decimal list-inside space-y-2 text-xs text-zinc-300 leading-6">
            <li>در ریشه پروژه خود یک پوشه به نام <code className="text-zinc-200">.github</code> و درون آن پوشه‌ای با عنوان <code className="text-zinc-200">workflows</code> بسازید.</li>
            <li>یک فایل متنی جدید به نام <code className="text-zinc-200">android.yml</code> ایجاد کنید.</li>
            <li>کد یاملی که در تب <strong className="text-emerald-400">پیکربندی گیت‌هاب اکشنز</strong> تولید شده را کپی کرده و درون این فایل پیست کنید.</li>
            <li>تغییرات را ذخیره کرده، commit کنید و به گیت‌هاب push نمایید.</li>
            <li>با زدن اولین تگ یا رویداد انتخابی شما، پایپلاین شروع به بیلد و تولید ریلیز می‌کند!</li>
          </ol>
        </div>
      </div>

      {/* JNI & Proguard optimization guide */}
      <div className="lg:col-span-6 space-y-4">
        <div className="bg-[#18181c] border border-zinc-800 rounded-xl p-5 shadow-xl">
          <div className="flex items-center gap-2 pb-4 mb-4 border-b border-zinc-800">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-zinc-100">قوانین مهم Proguard برای اپلیکیشن‌های VPN</h3>
          </div>
          
          <p className="text-xs text-zinc-300 leading-6 mb-3">
            از آنجایی که اکثر اپ‌های VPN از کتابخانه‌های بومی C/C++ یا Go (مثلا WireGuard / ShadowSocks / V2Ray / OpenVPN) از طریق JNI استفاده می‌کنند، مبهم‌سازی نامناسب می‌تواند منجر به کرش شدن برنامه به محض راه‌اندازی سرویس تونلینگ شود. قوانین زیر را به فایل <code className="text-emerald-400">proguard-rules.pro</code> خود اضافه کنید:
          </p>

          <pre className="bg-zinc-950 p-4 rounded-lg text-[11px] font-mono text-emerald-400 overflow-x-auto text-left leading-5" style={{ direction: "ltr" }}>
{`# عدم تغییر متدها و کلاس‌های JNI
-keepclasseswithmembernames class * {
    native <methods>;
}

# عدم مبهم‌سازی پکیج‌های اختصاصی VpnService
-keep class * extends android.net.VpnService { *; }

# در صورت استفاده از کتابخانه اصلی وایردگارد
-keep class com.wireguard.android.backend.** { *; }
-keep class com.wireguard.crypto.** { *; }

# برای جلوگیری از خطای OkHttp در ران‌تایم
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class okhttp3.** { *; }`}
          </pre>
        </div>

        <div className="bg-[#18181c] border border-zinc-800 rounded-xl p-5 shadow-xl">
          <div className="flex items-center gap-2 pb-4 mb-4 border-b border-zinc-800">
            <Cpu className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-zinc-100">بهینه‌سازی NDK و خروجی بیلد</h3>
          </div>
          <p className="text-xs text-zinc-300 leading-6">
            اپ‌های VPN به شدت به معماری پردازنده وابسته هستند. اگر کدهای بومی C++ یا Go دارید، قرار دادن متغیر زیر در فایل <code className="text-emerald-400">app/build.gradle</code> بیلد شما را به شدت بهینه‌تر کرده و حجم خروجی نهایی را کاهش می‌دهد:
          </p>
          <pre className="bg-zinc-950 p-3 rounded-lg text-xs font-mono text-emerald-400 overflow-x-auto text-left mt-2" style={{ direction: "ltr" }}>
{`android {
    splits {
        abi {
            enable true
            reset()
            include "armeabi-v7a", "arm64-v8a", "x86", "x86_64"
            universalApk true // تولید یک نسخه جامع علاوه بر نسخه‌های تفکیکی
        }
    }
}`}
          </pre>
        </div>
      </div>
    </div>
  );
};
