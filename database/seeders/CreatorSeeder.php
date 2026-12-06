<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class CreatorSeeder extends Seeder
{
    /**
     * Membuat akun creator default untuk akses Creator Studio.
     */
    public function run(): void
    {
        $creator = User::firstOrNew([
            'email' => 'creator@flipplay.id',
        ]);

        $creator->name = 'FlipPlay Creator';
        $creator->password = 'password123';
        $creator->role = 'creator';
        $creator->save();
    }
}
