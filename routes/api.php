<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\UserCollectionController;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - FlipPlay REST API (Modul 4 & Modul 5)
|--------------------------------------------------------------------------
| Terdiri dari:
| 1. Authentication Routes (/api/auth) - Public & Protected JWT
| 2. Public Routes - Katalog media dapat dilihat tanpa token
| 3. Protected Routes (auth:api) - User Collection, Profile, & Creator Studio
*/

// =========================================================================
// 1. AUTHENTICATION ROUTES (/api/auth)
// =========================================================================
Route::prefix('auth')->group(function () {
    // Public Auth Endpoints
    Route::post('register', [AuthController::class, 'register'])->name('auth.register');
    Route::post('login', [AuthController::class, 'login'])->name('auth.login');

    // Protected Auth Endpoints
    Route::middleware('auth:api')->group(function () {
        Route::get('me', [AuthController::class, 'me'])->name('auth.me');
        Route::post('logout', [AuthController::class, 'logout'])->name('auth.logout');
    });
});

// =========================================================================
// 2. PUBLIC ROUTES (Tanpa Autentikasi)
// =========================================================================
Route::apiResource('media', MediaController::class)
    ->only(['index', 'show'])
    ->parameters(['media' => 'media']);

// =========================================================================
// 3. PROTECTED ROUTES (Memerlukan JWT Token - auth:api)
// =========================================================================
Route::middleware('auth:api')->group(function () {
    // User Collection Custom Actions (Dapat diakses user & creator yang sudah login)
    Route::prefix('users/{user}/collection')->group(function () {
        Route::get('/', [UserCollectionController::class, 'index'])->name('users.collection.index');
        Route::post('/{media}', [UserCollectionController::class, 'store'])->name('users.collection.store');
        Route::delete('/{media}', [UserCollectionController::class, 'destroy'])->name('users.collection.destroy');
    });

    // Helper route untuk mendapatkan data users
    Route::get('users', function () {
        return UserResource::collection(User::with('media')->get());
    })->name('users.index');

    Route::get('users/{user}', function (User $user) {
        return new UserResource($user->load('media'));
    })->name('users.show');

    // =====================================================================
    // CREATOR ROUTES & CREATOR STUDIO (Hanya role:creator)
    // =====================================================================
    Route::middleware('role:creator')->group(function () {
        // Operasi write pada /api/media dari Modul 4 (kini khusus creator)
        Route::apiResource('media', MediaController::class)
            ->except(['index', 'show'])
            ->parameters(['media' => 'media']);

        // Area Creator Studio: CRUD penuh konten FlipPlay khusus role creator
        Route::prefix('creator-studio')->name('creator-studio.')->group(function () {
            Route::apiResource('media', MediaController::class)
                ->parameters(['media' => 'media']);
        });
    });
});
