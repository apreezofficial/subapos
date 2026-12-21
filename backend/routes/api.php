<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\MfaController;
use App\Http\Controllers\Dashboard;
use App\Http\Controllers\Platform;
use App\Http\Controllers\Public;
use App\Http\Controllers\Sandbox;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok', 'service' => 'pastapos-api']));

// Auth
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:login');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('/mfa/verify', [MfaController::class, 'verify'])->middleware('throttle:login');
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/mfa/setup', [MfaController::class, 'setup'])->middleware('throttle:approvals');
        Route::post('/mfa/enable', [MfaController::class, 'enable'])->middleware('throttle:approvals');
        Route::post('/mfa/disable', [MfaController::class, 'disable'])->middleware('throttle:approvals');
    });
});

// Platform administration (Geeks Global Solutions): tenants, plans, subscriptions, billing, health
Route::prefix('platform')->middleware(['auth:sanctum', 'active', 'platform'])->group(function () {
    Route::get('/tenants', [Platform\PlatformController::class, 'tenants']);
    Route::get('/tenants/{business}', [Platform\PlatformController::class, 'tenant']);
    Route::put('/tenants/{business}/subscription', [Platform\PlatformController::class, 'updateSubscription']);
    Route::post('/tenants/{business}/suspend', [Platform\PlatformController::class, 'suspend']);
    Route::post('/tenants/{business}/reactivate', [Platform\PlatformController::class, 'reactivate']);
    Route::post('/tenants/{business}/invoices', [Platform\PlatformController::class, 'createInvoice']);
    Route::post('/invoices/{invoice}/paid', [Platform\PlatformController::class, 'payInvoice']);
    Route::post('/invoices/{invoice}/void', [Platform\PlatformController::class, 'voidInvoice']);
    Route::get('/plans', [Platform\PlatformController::class, 'plans']);
    Route::put('/plans/{plan}', [Platform\PlatformController::class, 'updatePlan']);
    Route::get('/health', [Platform\PlatformController::class, 'health']);
    Route::get('/audit', [Platform\PlatformController::class, 'auditLog']);
});

// Staff invitations: the link a new person opens
Route::get('/invitations/{token}', [Public\InvitationController::class, 'show'])->middleware('throttle:login');
Route::post('/invitations/{token}', [Public\InvitationController::class, 'accept'])->middleware('throttle:login');

// Public storefront (customers, QR menus, WhatsApp agent)
Route::prefix('stores/{slug}')->group(function () {
    Route::get('/', [Public\StoreController::class, 'show']);
    Route::get('/table-token/verify', [Public\StoreController::class, 'verifyTable']);
    Route::get('/now-serving', [Public\StoreController::class, 'nowServing']);
    Route::post('/spin', [Public\StoreController::class, 'spin'])->middleware('throttle:spin');
    Route::post('/reservations', [Public\ReservationController::class, 'request'])->middleware('throttle:checkout');
    Route::post('/discount-codes/check', [Public\StoreController::class, 'checkCode'])->middleware('throttle:codes');
    // Payment-first: customers create a checkout intent, never an order.
    Route::post('/checkouts', [Public\CheckoutController::class, 'store'])->middleware('throttle:checkout');
    Route::post('/orders', fn () => response()->json(['message' => 'Orders are created only after verified payment. Use /checkouts.'], 410));
});
Route::get('/reservations/{token}', [Public\ReservationController::class, 'show']);
Route::post('/reservations/{token}/cancel', [Public\ReservationController::class, 'cancel'])->middleware('throttle:checkout');
Route::post('/checkouts/{publicId}/payments', [Public\CheckoutController::class, 'pay'])->middleware('throttle:pay');
Route::get('/checkouts/{publicId}', [Public\CheckoutController::class, 'show']);
// The customer returned from the provider: verify now instead of waiting for the webhook.
Route::post('/checkouts/{publicId}/verify', [Public\CheckoutController::class, 'verify'])->middleware('throttle:verify');

// Payment provider callbacks. Authenticated by signature, then verified against the provider's own record.
Route::post('/webhooks/payments/{provider}', [Public\WebhookController::class, 'handle']);
// Sandbox provider (only when PAYMENTS_PROVIDER=mock)
Route::post('/sandbox/gateway/{txn}', [Sandbox\GatewayController::class, 'act']);

// Dashboard (staff), scoped to the signed-in user's business
Route::prefix('dashboard')->middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('/stats/today', [Dashboard\StatsController::class, 'today']);
    Route::get('/storefront', [Dashboard\StorefrontController::class, 'show']);
    Route::put('/storefront', [Dashboard\StorefrontController::class, 'update']);
    Route::get('/storefront/theme', [Dashboard\StorefrontController::class, 'theme']);
    Route::put('/storefront/story', [Dashboard\StorefrontController::class, 'story']);
    Route::put('/storefront/draft', [Dashboard\StorefrontController::class, 'saveDraft']);
    Route::delete('/storefront/draft', [Dashboard\StorefrontController::class, 'discardDraft']);
    Route::post('/storefront/publish', [Dashboard\StorefrontController::class, 'publish']);
    Route::post('/storefront/restore/{revision}', [Dashboard\StorefrontController::class, 'restore']);
    Route::get('/ordering', [Dashboard\OrderingController::class, 'show']);
    Route::put('/ordering', [Dashboard\OrderingController::class, 'update']);
    Route::get('/products/barcode/{code}', [Dashboard\ProductController::class, 'byBarcode']);
    Route::apiResource('categories', Dashboard\CategoryController::class)->except('show');
    Route::post('/products/sample', [Dashboard\ProductController::class, 'sample']);
    Route::apiResource('products', Dashboard\ProductController::class);
    Route::apiResource('discount-codes', Dashboard\DiscountCodeController::class)->except('show')->parameters(['discount-codes' => 'discountCode']);
    Route::apiResource('orders', Dashboard\OrderController::class)->only(['index', 'show', 'store']);
    Route::patch('/orders/{order}/status', [Dashboard\OrderController::class, 'updateStatus']);
    Route::patch('/orders/{order}/tickets/{station}', [Dashboard\TicketController::class, 'advance']);
    Route::post('/orders/{order}/handover', [Dashboard\OrderController::class, 'handover'])->middleware('throttle:handover');
    Route::post('/orders/{order}/refund', [Dashboard\OrderController::class, 'refund']);

    Route::get('/floor-plan', [Dashboard\TableController::class, 'plan']);
    Route::put('/floor-plan', [Dashboard\TableController::class, 'savePlan']);
    Route::apiResource('tables', Dashboard\TableController::class)->except('show')->parameters(['tables' => 'table']);

    Route::post('/approvals', [Dashboard\ApprovalController::class, 'store'])->middleware('throttle:approvals');
    Route::put('/approvals/pin', [Dashboard\ApprovalController::class, 'setPin']);

    Route::get('/shift', [Dashboard\ShiftController::class, 'show']);
    Route::post('/shift/open', [Dashboard\ShiftController::class, 'open']);
    Route::post('/shift/movements', [Dashboard\ShiftController::class, 'movement']);
    Route::post('/shift/close', [Dashboard\ShiftController::class, 'close']);

    Route::get('/reports/x', [Dashboard\ReportController::class, 'x']);

    Route::get('/staff', [Dashboard\StaffController::class, 'index']);
    Route::post('/staff/invitations', [Dashboard\StaffController::class, 'invite'])->middleware('throttle:approvals');
    Route::delete('/staff/invitations/{invitation}', [Dashboard\StaffController::class, 'revokeInvitation']);
    Route::put('/staff/{user}', [Dashboard\StaffController::class, 'update']);
    Route::post('/staff/{user}/password', [Dashboard\StaffController::class, 'resetPassword'])->middleware('throttle:approvals');
    Route::apiResource('branches', Dashboard\BranchController::class)->only(['index', 'store', 'update']);

    Route::get('/reservations', [Dashboard\ReservationController::class, 'index']);
    Route::post('/reservations', [Dashboard\ReservationController::class, 'store']);
    Route::put('/reservations/{reservation}', [Dashboard\ReservationController::class, 'update']);
    Route::post('/reservations/{reservation}/{action}', [Dashboard\ReservationController::class, 'transition'])->where('action', 'confirm|arrive|complete|no_show|cancel');

    Route::get('/expense-categories', [Dashboard\ExpenseController::class, 'categories']);
    Route::post('/expense-categories', [Dashboard\ExpenseController::class, 'storeCategory']);
    Route::get('/expenses/summary', [Dashboard\ExpenseController::class, 'summary']);
    Route::get('/expenses/export', [Dashboard\ExpenseController::class, 'export']);
    Route::get('/expenses', [Dashboard\ExpenseController::class, 'index']);
    Route::post('/expenses', [Dashboard\ExpenseController::class, 'store']);
    Route::post('/expenses/{expense}/decision', [Dashboard\ExpenseController::class, 'decide']);
    Route::post('/expenses/{expense}/pay', [Dashboard\ExpenseController::class, 'pay']);
    Route::get('/disputes', [Dashboard\DisputeController::class, 'index']);
    Route::post('/disputes', [Dashboard\DisputeController::class, 'store']);
    Route::post('/disputes/{dispute}/evidence', [Dashboard\DisputeController::class, 'evidence']);
    Route::post('/disputes/{dispute}/resolve', [Dashboard\DisputeController::class, 'resolve']);

    Route::get('/tax-rules', [Dashboard\TaxController::class, 'index']);
    Route::post('/tax-rules', [Dashboard\TaxController::class, 'store']);
    Route::put('/tax-rules/{taxRule}', [Dashboard\TaxController::class, 'end']);

    // Inventory, recipes and purchasing
    Route::get('/inventory/ingredients', [Dashboard\InventoryController::class, 'index']);
    Route::post('/inventory/ingredients', [Dashboard\InventoryController::class, 'store']);
    Route::put('/inventory/ingredients/{ingredient}', [Dashboard\InventoryController::class, 'update']);
    Route::post('/inventory/ingredients/{ingredient}/movements', [Dashboard\InventoryController::class, 'move']);
    Route::get('/inventory/ingredients/{ingredient}/movements', [Dashboard\InventoryController::class, 'movements']);
    Route::get('/inventory/recipes/{product}', [Dashboard\InventoryController::class, 'recipe']);
    Route::put('/inventory/recipes/{product}', [Dashboard\InventoryController::class, 'saveRecipe']);
    Route::get('/suppliers', [Dashboard\PurchaseController::class, 'suppliers']);
    Route::post('/suppliers', [Dashboard\PurchaseController::class, 'storeSupplier']);
    Route::put('/suppliers/{supplier}', [Dashboard\PurchaseController::class, 'updateSupplier']);
    Route::get('/purchase-orders', [Dashboard\PurchaseController::class, 'index']);
    Route::post('/purchase-orders', [Dashboard\PurchaseController::class, 'store']);
    Route::post('/purchase-orders/{purchaseOrder}/order', [Dashboard\PurchaseController::class, 'order']);
    Route::post('/purchase-orders/{purchaseOrder}/receive', [Dashboard\PurchaseController::class, 'receive']);
    Route::post('/purchase-orders/{purchaseOrder}/cancel', [Dashboard\PurchaseController::class, 'cancel']);

    Route::get('/audit', [Dashboard\AuditController::class, 'index']);
    Route::get('/payments', [Dashboard\PaymentController::class, 'index']);
    Route::post('/payment-exceptions/{exception}/resolve', [Dashboard\PaymentController::class, 'resolve']);
    Route::get('/qr-tokens', [Dashboard\PaymentController::class, 'qrTokens']);
});
