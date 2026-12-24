FROM caddy:2-alpine
COPY public /srv
COPY Caddyfile /etc/caddy/Caddyfile
