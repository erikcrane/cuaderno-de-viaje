# bookworm (Debian 12): con trixie, algunas versiones antiguas de Docker fallan al compilar ("Cannot change mode … Bad address").
FROM php:8.4-apache-bookworm

# GD para las miniaturas de las fotos (api/photo.php).
RUN apt-get update \
    && apt-get install -y --no-install-recommends libjpeg62-turbo-dev libpng-dev libwebp-dev \
    && docker-php-ext-configure gd --with-jpeg --with-webp \
    && docker-php-ext-install gd \
    && rm -rf /var/lib/apt/lists/*

# rewrite: direcciones bonitas. headers: Cache-Control de web/.htaccess. remoteip: IP real detrás del proxy (docker/apache.conf).
RUN a2enmod rewrite headers remoteip
COPY docker/apache.conf /etc/apache2/conf-enabled/cuaderno.conf

# La web. Los datos (privado/) NO van en la imagen: se montan en /data (ver docker-compose.yml).
COPY web/ /var/www/html/

# Apache atiende con el usuario 1000 (sin privilegios), que debe poder escribir en /data.
RUN groupadd -g 1000 cuaderno && useradd -u 1000 -g 1000 -M -s /usr/sbin/nologin cuaderno
ENV APACHE_RUN_USER=cuaderno \
    APACHE_RUN_GROUP=cuaderno \
    TRIP_DATA_DIR=/data
# Lo que cree la web en /data (estado, rutas, sesiones…) sale solo para el usuario 1000: archivos 600, carpetas 700.
RUN echo 'umask 077' >> /etc/apache2/envvars
