# syntax=docker/dockerfile:1

FROM nginxinc/nginx-unprivileged:1.31.7-alpine-slim@sha256:a8cb0f33d51fa107c96fd2bd3a71aaf564ec131e9d2bdf8700944f0ed8b170d7

LABEL org.opencontainers.image.title="Navidrome Wrapped" \
      org.opencontainers.image.description="Client-side Spotify Wrapped-inspired statistics generator for Navidrome" \
      org.opencontainers.image.source="https://github.com/BenceGyurus/Navidrome-Wrapped" \
      org.opencontainers.image.licenses="MIT"

# Apply latest Alpine security patches to minimize OS CVEs, then drop back to unprivileged user
USER 0
RUN apk update \
    && apk upgrade --no-cache \
    && rm -rf /var/cache/apk/* /etc/nginx/conf.d/default.conf

COPY --chown=101:0 docker/default.conf /etc/nginx/conf.d/default.conf
COPY --chown=101:0 index.html manifest.json /usr/share/nginx/html/
COPY --chown=101:0 styles/ /usr/share/nginx/html/styles/
COPY --chown=101:0 scripts/ /usr/share/nginx/html/scripts/
COPY --chown=101:0 icons/ /usr/share/nginx/html/icons/
COPY --chown=101:0 screenshots/ /usr/share/nginx/html/screenshots/

RUN chmod -R a+rX,go-w /usr/share/nginx/html /etc/nginx/conf.d/default.conf

USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1
