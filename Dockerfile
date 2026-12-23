FROM node:24-alpine
WORKDIR /app
ENV HOST=0.0.0.0 PORT=8080 SCORES_DB=/data/scores.db NODE_ENV=production
COPY package.json index.html style.css ./
COPY images images
COPY src src
COPY server server
ARG COMMIT=""
ARG DEPLOYED_AT=""
RUN printf '{"commit":"%s","deployedAt":"%s"}\n' "$COMMIT" "$DEPLOYED_AT" > version.json
CMD ["node", "server/server.js"]
