FROM node:20-alpine
WORKDIR /app
COPY index.html style.css server.js package.json ./
COPY src ./src
COPY images ./images
ARG COMMIT=""
ARG DEPLOYED_AT=""
RUN printf '{"commit":"%s","deployedAt":"%s"}\n' "$COMMIT" "$DEPLOYED_AT" > /app/version.json
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server.js"]
