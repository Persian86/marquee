# Caddy (a small secure web server) with the two Cloudflare add-ons it needs
FROM caddy:2-builder AS build
RUN xcaddy build --with github.com/caddy-dns/cloudflare --with github.com/mholt/caddy-dynamicdns
FROM caddy:2
COPY --from=build /usr/bin/caddy /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
# Check the settings file now, so a mistake shows up in GitHub's build rather than on the box
RUN DOMAIN=example.com CF_API_TOKEN=0123456789abcdefghijklmnopqrstuvwxyzABCD caddy validate --config /etc/caddy/Caddyfile
