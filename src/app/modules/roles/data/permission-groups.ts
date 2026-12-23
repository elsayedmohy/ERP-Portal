import { PermissionGroup } from './models';

const VERBS: Record<string, string> = { read: 'View', write: 'Edit' };

/** 'orders' reads "Orders", 'purchase-orders' reads "Purchase orders". */
const humanize = (text: string): string => {
  const words = text.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** 'orders.read' reads "View", 'products.adjust-stock' "Adjust stock", 'payments.webhooks.read' "View webhooks". */
export function permissionLabel(code: string): string {
  const [action, ...subject] = code.split('.').slice(1).reverse();
  return [VERBS[action] ?? humanize(action), ...subject].join(' ');
}

/** One group per module, with viewing and editing before the special permissions. */
export function groupPermissions(codes: readonly string[]): PermissionGroup[] {
  const rank = (code: string) => (code.endsWith('.read') ? 0 : code.endsWith('.write') ? 1 : 2);
  const modules = new Map<string, string[]>();
  for (const code of codes) {
    const module = code.split('.')[0];
    modules.set(module, [...(modules.get(module) ?? []), code]);
  }
  return [...modules].map(([module, group]) => ({
    module,
    label: humanize(module),
    codes: group.sort((a, b) => rank(a) - rank(b)),
  }));
}
