import * as path from 'path';
import { TenantSlugRegex } from '../packages/core/src/schemas';

export function assertValidTenantSlug(rawTenant: string): string {
  const tenant = String(rawTenant || '').trim();
  if (!TenantSlugRegex.test(tenant)) {
    throw new Error(
      `Invalid tenant identifier "${tenant}". Allowed format: lowercase letters, digits, and hyphens.`
    );
  }
  return tenant;
}

export function resolveSafeTenantPaths(rootDir: string, rawTenant: string): {
  tenant: string;
  tenantsRoot: string;
  tenantDir: string;
  configFile: string;
} {
  const tenant = assertValidTenantSlug(rawTenant);
  const tenantsRoot = path.resolve(rootDir, 'tenants');
  const tenantDir = path.resolve(tenantsRoot, tenant);
  if (!tenantDir.startsWith(tenantsRoot + path.sep)) {
    throw new Error(`Tenant path escapes repository tenants directory: ${tenant}`);
  }
  const configFile = path.resolve(tenantDir, 'tenant.config.ts');
  if (!configFile.startsWith(tenantDir + path.sep)) {
    throw new Error(`Config path escapes tenant directory: ${tenant}`);
  }
  return { tenant, tenantsRoot, tenantDir, configFile };
}

export function escapeXml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeGroovyString(value: string): string {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\$/g, '\\$')
    .replace(/[\r\n]/g, '');
}

export function escapeSqlLiteral(value: string): string {
  return String(value).replace(/'/g, "''");
}
