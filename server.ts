import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

const app = express();
app.use(express.json({ limit: "25mb" }));

const PORT = 3000;

// Initialize Gemini Client
const apiKey = process.env.GEMINI_API_KEY;
let aiClient: GoogleGenAI | null = null;

if (apiKey) {
  aiClient = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Ensure Gemini Client is loaded and configured
function getAi() {
  if (!aiClient) {
    throw new Error("GEMINI_API_KEY environment variable is not configured. Please add it via Settings > Secrets.");
  }
  return aiClient;
}

// --- API Endpoints ---

// API to analyze VPN code
app.post("/api/analyze-code", async (req, res) => {
  try {
    const { files } = req.body;
    if (!files || !Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: "No files provided for analysis" });
    }

    const ai = getAi();

    // Prepare context of files for the prompt
    let filesContext = "";
    files.forEach((file: any, index: number) => {
      filesContext += `--- FILE ${index + 1}: ${file.name} ---\n${file.content}\n\n`;
    });

    const prompt = `
You are a highly experienced Android Developer, security engineer, and VPN protocol expert.
I have provided several code or configuration files from an Android VPN project. 
Please analyze these files with complete technical accuracy.
Your target is to perform a detailed audit of these files, focusing on:
1. Android VPN configuration and best practices (such as Android VpnService permissions, DNS leak prevention, ipv4/ipv6 split tunneling, mtulimit, reconnect routines).
2. Gradle configurations, dependency versions, obsolete plugins, or misconfigured packagingOptions.
3. NDK/CMake settings (for compiling native core binaries such as wireguard-go, libovpn, v2ray, shadowsocks).
4. Proguard and obfuscation rules (important so native JNI wrappers do not break).
5. GitHub Actions compatibility (such as hardcoded secrets, signing config, keystore location, build variables).

Here are the files provided:
${filesContext}

Return a structured JSON report identifying critical bugs, security vulnerabilities, performance bottlenecks, and configuration recommendations.
Use severity levels: "Critical", "Warning", "Optimization", "Info".
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { 
              type: Type.STRING, 
              description: "A professional and friendly high-level summary of the analysis findings and recommendations." 
            },
            issues: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  fileName: { type: Type.STRING, description: "Name of the file containing the issue, or 'Global' if it applies to multiple files or general project architecture." },
                  severity: { type: Type.STRING, description: "Must be one of: Critical, Warning, Optimization, Info" },
                  title: { type: Type.STRING, description: "Short, highly descriptive title of the issue." },
                  description: { type: Type.STRING, description: "Deep explanation of what is wrong and why it is a risk or problem." },
                  snippet: { type: Type.STRING, description: "The specific line or block of code with the issue." },
                  fix: { type: Type.STRING, description: "Precise corrected code snippet or step-by-step instructions to fix it." }
                },
                required: ["id", "fileName", "severity", "title", "description"]
              }
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Actionable bullets of general recommendations for publishing this VPN project to GitHub Actions and production."
            },
            isVpnProject: { 
              type: Type.BOOLEAN, 
              description: "Set to true if these files look like parts of an Android VPN project (VpnService, build.gradle, AndroidManifest, shadowsocks, wireguard, etc.)." 
            }
          },
          required: ["summary", "issues", "recommendations", "isVpnProject"]
        }
      }
    });

    const text = response.text || "{}";
    const result = JSON.parse(text);
    res.json(result);

  } catch (error: any) {
    console.error("Error analyzing code:", error);
    res.status(500).json({ error: error.message || "Failed to analyze code" });
  }
});

// API to generate workflow
app.post("/api/generate-workflow", async (req, res) => {
  try {
    const { options, files } = req.body;
    if (!options) {
      return res.status(400).json({ error: "Missing workflow options" });
    }

    const ai = getAi();

    let optionalContext = "";
    if (files && Array.isArray(files) && files.length > 0) {
      optionalContext = "Here are key parts of the project Gradle or Android Manifest for additional context on build steps:\n";
      files.forEach((file: any) => {
        optionalContext += `Filename: ${file.name}\n${file.content.substring(0, 2000)}\n\n`;
      });
    }

    const prompt = `
You are an expert DevOps engineer specializing in Android CI/CD pipelines with GitHub Actions.
Generate a complete, highly optimized, production-ready '.github/workflows/android.yml' file for an Android VPN project based on the following options:

- JDK Version: Java ${options.jdkVersion}
- NDK Version: ${options.ndkVersion !== "None" ? options.ndkVersion : "Not requested"}
- CMake Version: ${options.cmakeVersion !== "None" ? options.cmakeVersion : "Not requested"}
- Gradle Version: ${options.gradleVersion}
- Keystore Signing Enabled: ${options.signingEnabled ? "Yes (uses base64 decrypter in the actions runner)" : "No"}
- Split APKs: ${options.splitApks ? "Yes" : "No"}
- Build Type: ${options.buildType} (release/debug)
- Publish on Release (Create Draft/Asset upload): ${options.publishRelease ? "Yes" : "No"}
- Release Trigger: ${options.releaseTrigger}
- Compile Native VPN Binaries: ${options.compileVpnBinaries ? `Yes, of type: ${options.vpnBinaryType}` : "No"}
- Slack Notification: ${options.slackNotification ? "Yes" : "No"}
- Telegram Notification: ${options.telegramNotification ? "Yes" : "No"}

${optionalContext}

Please deliver:
1. A highly professional, modern '.github/workflows/android.yml' file with extensive inline comments in English explaining every block. Ensure that it correctly configures the JDK, setup-android-sdk, setup-ndk (if NDK requested), caches gradle dependencies to speed up the builds, handles native builds if requested, decrypts signing keys if signing is enabled, runs the Gradle task (e.g. ./gradlew assembleRelease or bundleRelease), creates releases, and fires notifications.
2. A detailed Persian (Farsi) explanation of how to configure this workflow in GitHub, how to set up the necessary Repository Secrets (e.g., Keystore Base64, passwords, Slack/Telegram tokens), and any important Android build considerations (like build.gradle adjustments).
3. A list of secrets required.

Return this output as a single structured JSON response.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            workflowYaml: { 
              type: Type.STRING, 
              description: "The complete valid YAML content for .github/workflows/android.yml. Make sure to use proper indentation and inline comments." 
            },
            explanation: { 
              type: Type.STRING, 
              description: "A detailed Persian (Farsi) guide explaining how to set up this workflow in GitHub, add secrets, and secure the Keystore." 
            },
            secretsNeeded: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING, description: "Name of the secret (e.g. SIGNING_KEY, ALIAS, etc.)" },
                  description: { type: Type.STRING, description: "Farsi description of what this secret holds and how to get/generate it." }
                },
                required: ["name", "description"]
              }
            }
          },
          required: ["workflowYaml", "explanation", "secretsNeeded"]
        }
      }
    });

    const text = response.text || "{}";
    const result = JSON.parse(text);
    res.json(result);

  } catch (error: any) {
    console.error("Error generating workflow:", error);
    res.status(500).json({ error: error.message || "Failed to generate workflow" });
  }
});

// --- Vite & Client Integration ---

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
