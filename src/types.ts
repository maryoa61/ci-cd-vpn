export interface CodeFile {
  id: string;
  name: string;
  content: string;
}

export interface ReviewIssue {
  id: string;
  fileName: string;
  severity: "Critical" | "Warning" | "Optimization" | "Info";
  title: string;
  description: string;
  snippet?: string;
  fix?: string;
}

export interface CodeReviewResult {
  summary: string;
  issues: ReviewIssue[];
  recommendations: string[];
  isVpnProject: boolean;
}

export interface WorkflowOptions {
  jdkVersion: "17" | "21";
  ndkVersion: string;
  cmakeVersion: string;
  gradleVersion: string;
  signingEnabled: boolean;
  splitApks: boolean;
  buildType: "release" | "debug";
  publishRelease: boolean;
  releaseTrigger: "tag" | "push" | "manual";
  compileVpnBinaries: boolean;
  vpnBinaryType: "wireguard" | "openvpn" | "v2ray" | "shadowsocks" | "generic";
  slackNotification: boolean;
  telegramNotification: boolean;
}

export interface GeneratedWorkflow {
  workflowYaml: string;
  explanation: string;
  secretsNeeded: { name: string; description: string }[];
}
