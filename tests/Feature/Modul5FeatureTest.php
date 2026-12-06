<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Modul5FeatureTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    // =========================================================================
    // A. JWT AUTHENTICATION TESTS
    // =========================================================================

    public function test_register_creates_user_with_default_role_user_and_hashed_password(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Dewi Lestari',
            'email' => 'dewi@student.umm.ac.id',
            'password' => 'secret123',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('message', 'User registered successfully')
            ->assertJsonPath('user.email', 'dewi@student.umm.ac.id')
            ->assertJsonPath('user.role', 'user')
            ->assertJsonMissingPath('user.password');

        $user = User::where('email', 'dewi@student.umm.ac.id')->firstOrFail();
        $this->assertSame('user', $user->role);
        $this->assertNotSame('secret123', $user->password);
        $this->assertTrue(Hash::check('secret123', $user->password));
    }

    public function test_register_ignores_role_creator_attempt_from_request(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Hacker Wannabe',
            'email' => 'hacker@student.umm.ac.id',
            'password' => 'secret123',
            'role' => 'creator',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('user.role', 'user');

        $this->assertDatabaseHas('users', [
            'email' => 'hacker@student.umm.ac.id',
            'role' => 'user',
        ]);
    }

    public function test_register_validation_errors_and_duplicate_email(): void
    {
        $invalid = $this->postJson('/api/auth/register', [
            'name' => '',
            'email' => 'invalid-email',
            'password' => '123',
        ]);

        $invalid->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password']);

        $duplicate = $this->postJson('/api/auth/register', [
            'name' => 'Citra Duplikat',
            'email' => 'citra@student.umm.ac.id',
            'password' => 'password123',
        ]);

        $duplicate->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_login_returns_jwt_token_and_rejects_wrong_password(): void
    {
        $wrong = $this->postJson('/api/auth/login', [
            'email' => 'citra@student.umm.ac.id',
            'password' => 'wrong-password',
        ]);

        $wrong->assertStatus(401)
            ->assertJsonPath('message', 'Invalid email or password');

        $ok = $this->postJson('/api/auth/login', [
            'email' => 'citra@student.umm.ac.id',
            'password' => 'password123',
        ]);

        $ok->assertStatus(200)
            ->assertJsonPath('message', 'Login successfully')
            ->assertJsonPath('user.role', 'user')
            ->assertJsonPath('token_type', 'bearer')
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role']]);
    }

    public function test_me_and_logout_invalidate_token(): void
    {
        $login = $this->postJson('/api/auth/login', [
            'email' => 'citra@student.umm.ac.id',
            'password' => 'password123',
        ]);

        $token = $login->json('token');

        $me = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/auth/me');

        $me->assertStatus(200)
            ->assertJsonPath('user.email', 'citra@student.umm.ac.id');

        $logout = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/auth/logout');

        $logout->assertStatus(200)
            ->assertJsonPath('message', 'Successfully logged out');

        // Reset resolved auth guard user on the test kernel before reusing the blacklisted token
        auth('api')->forgetUser();

        $afterLogout = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/auth/me');

        $afterLogout->assertStatus(401);
    }

    public function test_expired_jwt_token_is_rejected(): void
    {
        $login = $this->postJson('/api/auth/login', [
            'email' => 'citra@student.umm.ac.id',
            'password' => 'password123',
        ]);

        $token = $login->json('token');

        $this->travel(65)->minutes();
        auth('api')->forgetUser();

        try {
            $expiredResponse = $this->withHeader('Authorization', "Bearer {$token}")
                ->getJson('/api/auth/me');

            $expiredResponse->assertStatus(401);
        } finally {
            $this->travelBack();
        }
    }

    // =========================================================================
    // B. MIDDLEWARE PROTECTION TESTS
    // =========================================================================

    public function test_public_and_protected_route_middleware_behavior(): void
    {
        // Public routes work without token
        $this->getJson('/api/media')->assertStatus(200);
        $this->getJson('/api/media/1')->assertStatus(200);

        // Protected routes reject missing token with 401 JSON
        $this->get('/api/auth/me')->assertStatus(401)->assertJsonStructure(['message']);
        $this->get('/api/users')->assertStatus(401)->assertJsonStructure(['message']);
        $this->get('/api/creator-studio/media')->assertStatus(401)->assertJsonStructure(['message']);

        // Protected routes reject invalid token with 401
        $this->withHeader('Authorization', 'Bearer invalid.token.value')
            ->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    // =========================================================================
    // C & D. RBAC & CREATOR STUDIO TESTS
    // =========================================================================

    public function test_creator_seeder_creates_creator_account(): void
    {
        $creator = User::where('email', 'creator@flipplay.id')->first();
        $this->assertNotNull($creator);
        $this->assertSame('creator', $creator->role);
    }

    public function test_user_cannot_access_creator_studio_or_media_write_endpoints(): void
    {
        $login = $this->postJson('/api/auth/login', [
            'email' => 'citra@student.umm.ac.id',
            'password' => 'password123',
        ]);
        $userToken = $login->json('token');

        $headers = ['Authorization' => "Bearer {$userToken}"];

        $this->withHeaders($headers)->getJson('/api/creator-studio/media')->assertStatus(403);
        $this->withHeaders($headers)->getJson('/api/creator-studio/media/1')->assertStatus(403);
        $this->withHeaders($headers)->postJson('/api/creator-studio/media', [
            'title' => 'Ditolak User',
            'type' => 'Anime',
            'genre' => 'Action',
        ])->assertStatus(403);
        $this->withHeaders($headers)->patchJson('/api/creator-studio/media/1', [
            'rating' => 9.9,
        ])->assertStatus(403);
        $this->withHeaders($headers)->deleteJson('/api/creator-studio/media/1')->assertStatus(403);

        // Modul 4 write endpoints on /api/media are also restricted to creator
        $this->withHeaders($headers)->postJson('/api/media', [
            'title' => 'Ditolak User 2',
            'type' => 'Anime',
            'genre' => 'Action',
        ])->assertStatus(403);
        $this->withHeaders($headers)->patchJson('/api/media/1', ['rating' => 9.9])->assertStatus(403);
        $this->withHeaders($headers)->deleteJson('/api/media/1')->assertStatus(403);
    }

    public function test_creator_can_perform_full_crud_in_creator_studio(): void
    {
        $login = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.id',
            'password' => 'password123',
        ]);
        $login->assertStatus(200)->assertJsonPath('user.role', 'creator');

        $creatorToken = $login->json('token');
        $headers = ['Authorization' => "Bearer {$creatorToken}"];

        // READ index
        $this->withHeaders($headers)->getJson('/api/creator-studio/media')->assertStatus(200);

        // CREATE
        $create = $this->withHeaders($headers)->postJson('/api/creator-studio/media', [
            'title' => 'Vinland Saga',
            'type' => 'Anime',
            'genre' => 'Historical Action',
            'rating' => 8.8,
            'release_year' => 2019,
            'episodes' => 24,
            'studio' => 'Wit Studio',
        ]);
        $create->assertStatus(201)->assertJsonPath('data.title', 'Vinland Saga');
        $mediaId = $create->json('data.id');

        // READ show
        $this->withHeaders($headers)->getJson("/api/creator-studio/media/{$mediaId}")
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'Vinland Saga');

        // UPDATE
        $this->withHeaders($headers)->patchJson("/api/creator-studio/media/{$mediaId}", [
            'rating' => 9.0,
        ])->assertStatus(200)->assertJsonPath('data.rating', 9);

        // DELETE
        $this->withHeaders($headers)->deleteJson("/api/creator-studio/media/{$mediaId}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('media', ['id' => $mediaId]);
    }

    // =========================================================================
    // E. FILE UPLOAD TESTS
    // =========================================================================

    public function test_creator_can_upload_replace_preserve_and_delete_cover_image(): void
    {
        Storage::fake('public');

        $login = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.id',
            'password' => 'password123',
        ]);
        $headers = ['Authorization' => 'Bearer ' . $login->json('token')];

        // 1. Upload valid image
        $cover1 = UploadedFile::fake()->image('cover1.jpg', 600, 800);
        $create = $this->withHeaders($headers)->post('/api/creator-studio/media', [
            'title' => 'Chainsaw Man',
            'type' => 'Anime',
            'genre' => 'Action',
            'cover' => $cover1,
        ], ['Accept' => 'application/json']);

        $create->assertStatus(201);
        $mediaId = $create->json('data.id');
        $path1 = $create->json('data.cover_path');
        $url1 = $create->json('data.cover_url');

        $this->assertNotNull($path1);
        $this->assertStringStartsWith('media/covers/', $path1);
        $this->assertStringContainsString('/storage/' . $path1, $url1);
        Storage::disk('public')->assertExists($path1);

        // 2. PATCH metadata without new file preserves existing cover
        $patchMeta = $this->withHeaders($headers)->patchJson("/api/creator-studio/media/{$mediaId}", [
            'rating' => 8.7,
        ]);
        $patchMeta->assertStatus(200)
            ->assertJsonPath('data.cover_path', $path1);
        Storage::disk('public')->assertExists($path1);

        // 3. PATCH via POST + _method=PATCH with new cover replaces and deletes old cover
        $cover2 = UploadedFile::fake()->image('cover2.png', 600, 800);
        $patchFile = $this->withHeaders($headers)->post("/api/creator-studio/media/{$mediaId}", [
            '_method' => 'PATCH',
            'rating' => 8.9,
            'cover' => $cover2,
        ], ['Accept' => 'application/json']);

        $patchFile->assertStatus(200);
        $path2 = $patchFile->json('data.cover_path');
        $this->assertNotSame($path1, $path2);
        Storage::disk('public')->assertMissing($path1);
        Storage::disk('public')->assertExists($path2);

        // 4. DELETE removes media and stored cover file
        $this->withHeaders($headers)->deleteJson("/api/creator-studio/media/{$mediaId}")
            ->assertStatus(200);
        Storage::disk('public')->assertMissing($path2);
    }

    public function test_file_upload_validates_mime_type_and_max_size_and_allows_nullable(): void
    {
        Storage::fake('public');

        $login = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.id',
            'password' => 'password123',
        ]);
        $headers = ['Authorization' => 'Bearer ' . $login->json('token')];

        // Invalid format (pdf)
        $pdf = UploadedFile::fake()->create('document.pdf', 100, 'application/pdf');
        $this->withHeaders($headers)->post('/api/creator-studio/media', [
            'title' => 'Invalid PDF Cover',
            'type' => 'Anime',
            'genre' => 'Action',
            'cover' => $pdf,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['cover']);

        // Exceeds 10240 KB (11000 KB)
        $oversize = UploadedFile::fake()->image('huge.jpg')->size(11000);
        $this->withHeaders($headers)->post('/api/creator-studio/media', [
            'title' => 'Oversize Cover',
            'type' => 'Anime',
            'genre' => 'Action',
            'cover' => $oversize,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['cover']);

        // Nullable (no file)
        $this->withHeaders($headers)->postJson('/api/creator-studio/media', [
            'title' => 'Blue Lock',
            'type' => 'Anime',
            'genre' => 'Sports',
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.cover_path', null)
            ->assertJsonPath('data.cover_url', null);
    }
}
