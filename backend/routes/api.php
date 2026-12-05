<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\Dashboard;
use App\Http\Controllers\Public;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok', 'service' => 'pastapos-api']));

// Auth
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
    });
});

// Public storefront (customers, QR menus, WhatsApp agent)
Route::prefix('stores/{slug}')->group(function () {
    Route::get('/', [Public\StoreController::class, 'show']);
    Route::post('/spin', [Public\StoreController::class, 'spin'])->middleware('throttle:20,1');
    Route::post('/discount-codes/check', [Public\StoreController::class, 'checkCode'])->middleware('throttle:30,1');
    Route::post('/orders', [Public\OrderController::class, 'store'])->middleware('throttle:20,1');
    Route::get('/orders/{code}', [Public\OrderController::class, 'show']);
});

// Dashboard (staff), scoped to the signed-in user's business
Route::prefix('dashboard')->middleware('auth:sanctum')->group(function () {
    Route::get('/stats/today', [Dashboard\StatsController::class, 'today']);
    Route::get('/storefront', [Dashboard\StorefrontController::class, 'show']);
    Route::put('/storefront', [Dashboard\StorefrontController::class, 'update']);
    Route::apiResource('categories', Dashboard\CategoryController::class)->except('show');
    Route::apiResource('products', Dashboard\ProductController::class);
    Route::apiResource('discount-codes', Dashboard\DiscountCodeController::class)->except('show')->parameters(['discount-codes' => 'discountCode']);
    Route::apiResource('orders', Dashboard\OrderController::class)->only(['index', 'show', 'store']);
    Route::patch('/orders/{order}/status', [Dashboard\OrderController::class, 'updateStatus']);
    Route::post('/orders/{order}/paid', [Dashboard\OrderController::class, 'markPaid']);
});
