#!/usr/bin/env bash
set -e

if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
fi

if [ -z "$APP_KEY" ] || [[ "$APP_KEY" != base64:* ]]; then
  export APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
fi

mkdir -p database
touch database/database.sqlite

php artisan migrate --force
php -r "require 'vendor/autoload.php'; \$app = require 'bootstrap/app.php'; \$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap(); if (\App\Models\AdminUser::count() === 0) { \Artisan::call('db:seed', ['--force' => true]); }" || true
php artisan storage:link || true

exec php -S 0.0.0.0:${PORT:-10000} -t public
