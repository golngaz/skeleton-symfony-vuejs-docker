FROM php:8.4-fpm

# Install system dependencies
RUN apt-get update && apt-get install -y \
    git curl zip unzip libpq-dev libonig-dev libxml2-dev libzip-dev \
    && docker-php-ext-install pdo pdo_mysql


RUN apt-get update && apt-get install -y \
        libicu-dev \
    && docker-php-ext-install intl

# Install Node.js (dernière version, depuis l'image officielle)
COPY --from=node:26-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:26-slim /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# Install Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Install Symfony CLI (optional but useful)
RUN curl -sS https://get.symfony.com/cli/installer | bash && \
    mv /root/.config/symfony-cli/bin/symfony /usr/local/bin/symfony

# Create app directory
WORKDIR /var/www/app

# Le code est monté en volume (docker-compose) : les dépendances PHP/JS
# sont installées au démarrage par l'entrypoint, pas au build de l'image.
COPY config/docker/entrypoint.sh /usr/local/bin/app-entrypoint
ENTRYPOINT ["app-entrypoint"]

# PHP-FPM écoute sur le port 9000 (servi par le conteneur nginx)
CMD ["php-fpm"]
