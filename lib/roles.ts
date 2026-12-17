/** Staff roles (PRD section 2). The names match the Laravel API (App\Support\Roles); Laravel enforces them on every request. */
export const ROLE_LABEL: Record<string, string> = {
  owner: "Owner", manager: "Manager", cashier: "Cashier", waiter: "Waiter", kitchen: "Kitchen staff",
  pickup: "Pickup and dispatch", stock: "Stock officer", accountant: "Accountant",
};
export const roleLabel = (role: string) => ROLE_LABEL[role] ?? role;
