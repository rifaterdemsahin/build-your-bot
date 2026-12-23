FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html style.css /usr/share/nginx/html/
COPY src /usr/share/nginx/html/src
COPY images /usr/share/nginx/html/images
ARG COMMIT=""
ARG DEPLOYED_AT=""
RUN printf '{"commit":"%s","deployedAt":"%s"}\n' "$COMMIT" "$DEPLOYED_AT" > /usr/share/nginx/html/version.json
