export type AdminEnvCheck = {
  key: string;
  label: string;
  present: boolean;
  requiredFor: "login" | "save" | "publish";
};

const envDefinitions: Array<Omit<AdminEnvCheck, "present">> = [
  { key: "ADMIN_GOOGLE_EMAIL", label: "店舗用Googleアカウント", requiredFor: "login" },
  { key: "ADMIN_GOOGLE_CLIENT_ID", label: "Googleログイン設定", requiredFor: "login" },
  { key: "ADMIN_GOOGLE_CLIENT_SECRET", label: "Googleログイン設定", requiredFor: "login" },
  { key: "ADMIN_GOOGLE_ORIGIN", label: "ログイン先の設定", requiredFor: "login" },
  { key: "ADMIN_SESSION_SECRET", label: "ログイン保持設定", requiredFor: "login" },
  { key: "MICROCMS_SERVICE_DOMAIN", label: "保存先サービス設定", requiredFor: "save" },
  { key: "MICROCMS_API_KEY", label: "保存先接続設定", requiredFor: "save" },
  { key: "GITHUB_DISPATCH_TOKEN", label: "公開反映設定", requiredFor: "publish" }
];

const placeholderValues = new Set(["", "example", "your-service-domain", "your-api-key", "changeme", "dummy"]);

function hasUsableEnvValue(key: string) {
  const value = process.env[key]?.trim() || "";

  if (!value) {
    return false;
  }

  if (placeholderValues.has(value.toLowerCase())) {
    return false;
  }

  return true;
}

export function getAdminEnvChecks(): AdminEnvCheck[] {
  return envDefinitions.map((definition) => ({
    ...definition,
    present: hasUsableEnvValue(definition.key)
  }));
}

export function getMissingAdminEnv() {
  return getAdminEnvChecks().filter((check) => !check.present);
}
