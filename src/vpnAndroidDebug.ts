import { CodeFile } from "./types";

export const vpnAndroidDebug: CodeFile[] = [
  {
    id: "android-manifest-debug",
    name: "android/app/src/debug/AndroidManifest.xml",
    content: `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <!-- The INTERNET permission is required for development. Specifically,
         the Flutter tool needs it to communicate with the running application
         to allow setting breakpoints, to provide hot reload, etc.
    -->
    <uses-permission android:name="android.permission.INTERNET"/>
</manifest>
`
  }
];
