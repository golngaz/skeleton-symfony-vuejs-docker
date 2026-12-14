#!/bin/sh
# Prépare le code monté en volume puis lance la commande du conteneur.
#  - php-fpm : installe les dépendances PHP si besoin
#  - autre (ex. npm run watch) : installe les dépendances JS si besoin
set -e

APP_DIR=/var/www/app
cd "$APP_DIR"

# Aligne www-data sur le propriétaire du dossier monté : les fichiers créés
# (vendor/, var/, node_modules/, public/build/) appartiennent à l'utilisateur hôte.
uid=$(stat -c %u "$APP_DIR")
gid=$(stat -c %g "$APP_DIR")
if [ "$uid" != "0" ]; then
    [ "$(id -g www-data)" = "$gid" ] || groupmod -o -g "$gid" www-data
    [ "$(id -u www-data)" = "$uid" ] || usermod -o -u "$uid" www-data
fi

export HOME=/tmp/www-data
mkdir -p "$HOME" && chown www-data:www-data "$HOME"

as_app() {
    setpriv --reuid=www-data --regid=www-data --init-groups "$@"
}

# Vrai si $1 est absent ou plus ancien que $2.
outdated() {
    [ ! -e "$1" ] || [ "$2" -nt "$1" ]
}

if [ "$1" = "php-fpm" ]; then
    if outdated vendor/composer/installed.json composer.lock; then
        echo "Installation des dépendances PHP…"
        as_app composer install --no-interaction --no-progress
        as_app touch vendor/composer/installed.json
    fi
    exec "$@"
fi

if outdated node_modules/.package-lock.json package-lock.json; then
    echo "Installation des dépendances JS…"
    as_app npm ci --no-audit --no-fund
fi
exec setpriv --reuid=www-data --regid=www-data --init-groups "$@"
