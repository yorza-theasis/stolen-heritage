# Static site served by unprivileged nginx (runs as non-root uid 101, port 8080)
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=101:101 index.html uk.html /usr/share/nginx/html/
COPY --chown=101:101 assets/ /usr/share/nginx/html/assets/
COPY --chown=101:101 pdf/ /usr/share/nginx/html/pdf/
EXPOSE 8080
